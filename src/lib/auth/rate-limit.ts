import type { Firestore } from "firebase-admin/firestore";
import { hmacSha256Hex } from "@/lib/auth/session";

export const LOGIN_MAX_ACCOUNT_ATTEMPTS = 3;
export const LOGIN_MAX_IP_ATTEMPTS = 9;
export const LOGIN_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const LOGIN_BASE_LOCKOUT_MS = 10 * 60 * 1000; // 10 minutes

export const RESET_OTP_MAX_ATTEMPTS = 5;
export const FORGOT_IP_MAX_ATTEMPTS = 10;
export const FORGOT_ID_MAX_ATTEMPTS = 1;
export const FORGOT_RESEND_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes

const RATE_LIMIT_COL = "auth_rate_limits";
const SECURITY_EVENTS_COL = "auth_security_events";

interface RateBucketDoc {
  bucket_type?: string;
  attempts?: number;
  strikes?: number;
  window_started_at?: number;
  locked_until?: number;
  last_attempt_at?: number;
  updated_at?: string;
}

export interface RateLimitDecision {
  allowed: boolean;
  locked: boolean;
  retryAfterSeconds: number;
  remainingAttempts: number;
  maxAttempts: number;
  lockedUntil: number | null;
}

export interface AuthSecurityEventRecord {
  id: string;
  type:
    | "login_lockout"
    | "password_reset_request"
    | "password_reset_success"
    | "email_verified"
    | "sessions_revoked";
  identifier_hint: string;
  ip_masked: string;
  attempts?: number;
  locked_until_iso?: string | null;
  created_at: string;
}

export function getClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const trueClient = request.headers.get("true-client-ip")?.trim();
  if (trueClient) return trueClient;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown-ip";
}

export function maskIp(ip: string): string {
  if (!ip || ip === "unknown-ip") return "unknown";
  if (ip.includes(".")) {
    const parts = ip.split(".");
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.*`;
    }
  }
  if (ip.includes(":")) {
    const parts = ip.split(":");
    return `${parts.slice(0, 3).join(":")}:*`;
  }
  return `${ip.slice(0, 4)}*`;
}

function maskIdentifierHint(identifier: string): string {
  const clean = identifier.trim();
  if (!clean) return "unknown";
  if (clean.includes("@")) {
    const [local, domain] = clean.split("@");
    const maskedLocal =
      local.length <= 2 ? `${local[0] ?? "*"}*` : `${local.slice(0, 2)}***`;
    return `${maskedLocal}@${domain}`;
  }
  return clean.length <= 2 ? `${clean[0] ?? "*"}*` : `${clean.slice(0, 2)}***`;
}

function ipDocId(scope: string, ip: string): string {
  return `${scope}_ip_${hmacSha256Hex(ip, "ncp-rate-ip").slice(0, 32)}`;
}

function idDocId(scope: string, identifier: string): string {
  return `${scope}_id_${hmacSha256Hex(
    identifier.trim().toLowerCase(),
    "ncp-rate-id"
  ).slice(0, 32)}`;
}

function computeLockoutDuration(strikes: number): number {
  void strikes;
  return LOGIN_BASE_LOCKOUT_MS;
}

function evaluateBucket(
  data: RateBucketDoc | undefined,
  now: number,
  maxAttempts: number,
  windowMs: number
): {
  locked: boolean;
  lockedUntil: number | null;
  retryAfterSeconds: number;
  attemptsInWindow: number;
  remainingAttempts: number;
} {
  if (!data) {
    return {
      locked: false,
      lockedUntil: null,
      retryAfterSeconds: 0,
      attemptsInWindow: 0,
      remainingAttempts: maxAttempts,
    };
  }

  const lockedUntil = Number(data.locked_until ?? 0);
  if (lockedUntil > now) {
    return {
      locked: true,
      lockedUntil,
      retryAfterSeconds: Math.max(1, Math.ceil((lockedUntil - now) / 1000)),
      attemptsInWindow: maxAttempts,
      remainingAttempts: 0,
    };
  }

  // Once the 10-minute lock expires, reset attempt counter cleanly for the next 3-try cycle
  if (lockedUntil > 0 && lockedUntil <= now) {
    return {
      locked: false,
      lockedUntil: null,
      retryAfterSeconds: 0,
      attemptsInWindow: 0,
      remainingAttempts: maxAttempts,
    };
  }

  const windowStarted = Number(data.window_started_at ?? 0);
  const attempts =
    windowStarted > 0 && now - windowStarted <= windowMs
      ? Number(data.attempts ?? 0)
      : 0;

  return {
    locked: false,
    lockedUntil: null,
    retryAfterSeconds: 0,
    attemptsInWindow: attempts,
    remainingAttempts: Math.max(0, maxAttempts - attempts),
  };
}

export async function logAuthSecurityEvent(
  db: Firestore,
  event: Omit<AuthSecurityEventRecord, "id" | "created_at">
): Promise<void> {
  try {
    await db.collection(SECURITY_EVENTS_COL).add({
      ...event,
      created_at: new Date().toISOString(),
    });
  } catch {
    // Non-blocking audit log
  }
}

export async function checkLoginRateLimit(
  db: Firestore,
  ip: string,
  identifier?: string
): Promise<RateLimitDecision> {
  const now = Date.now();
  const ipRef = db.collection(RATE_LIMIT_COL).doc(ipDocId("login", ip));
  const idRef = identifier?.trim()
    ? db.collection(RATE_LIMIT_COL).doc(idDocId("login", identifier))
    : null;

  try {
    const [ipSnap, idSnap] = await Promise.all([
      ipRef.get(),
      idRef ? idRef.get() : Promise.resolve(null),
    ]);

    const ipState = evaluateBucket(
      ipSnap.exists ? (ipSnap.data() as RateBucketDoc) : undefined,
      now,
      LOGIN_MAX_IP_ATTEMPTS,
      LOGIN_WINDOW_MS
    );

    const idState = idSnap?.exists
      ? evaluateBucket(
          idSnap.data() as RateBucketDoc,
          now,
          LOGIN_MAX_ACCOUNT_ATTEMPTS,
          LOGIN_WINDOW_MS
        )
      : evaluateBucket(
          undefined,
          now,
          LOGIN_MAX_ACCOUNT_ATTEMPTS,
          LOGIN_WINDOW_MS
        );

    if (idState.locked || ipState.locked) {
      const retryAfterSeconds = Math.max(
        idState.retryAfterSeconds,
        ipState.retryAfterSeconds
      );
      const lockedUntil = Math.max(
        idState.lockedUntil ?? 0,
        ipState.lockedUntil ?? 0
      );
      return {
        allowed: false,
        locked: true,
        retryAfterSeconds,
        remainingAttempts: 0,
        maxAttempts: LOGIN_MAX_ACCOUNT_ATTEMPTS,
        lockedUntil: lockedUntil > 0 ? lockedUntil : null,
      };
    }

    return {
      allowed: true,
      locked: false,
      retryAfterSeconds: 0,
      remainingAttempts: Math.min(
        idState.remainingAttempts,
        ipState.remainingAttempts
      ),
      maxAttempts: LOGIN_MAX_ACCOUNT_ATTEMPTS,
      lockedUntil: null,
    };
  } catch {
    return {
      allowed: true,
      locked: false,
      retryAfterSeconds: 0,
      remainingAttempts: LOGIN_MAX_ACCOUNT_ATTEMPTS,
      maxAttempts: LOGIN_MAX_ACCOUNT_ATTEMPTS,
      lockedUntil: null,
    };
  }
}

async function incrementBucketInTx(
  db: Firestore,
  docId: string,
  bucketType: string,
  now: number,
  maxAttempts: number,
  windowMs: number
): Promise<{
  locked: boolean;
  lockedUntil: number | null;
  retryAfterSeconds: number;
  remainingAttempts: number;
  attempts: number;
  justLocked: boolean;
}> {
  const ref = db.collection(RATE_LIMIT_COL).doc(docId);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? (snap.data() as RateBucketDoc) : undefined;

    const currentLockedUntil = Number(data?.locked_until ?? 0);
    if (currentLockedUntil > now) {
      return {
        locked: true,
        lockedUntil: currentLockedUntil,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((currentLockedUntil - now) / 1000)
        ),
        remainingAttempts: 0,
        attempts: maxAttempts,
        justLocked: false,
      };
    }

    // After a completed lockout expires, start fresh at attempt 1 on next wrong try
    const lockExpired = currentLockedUntil > 0 && currentLockedUntil <= now;
    const prevWindowStart = lockExpired ? 0 : Number(data?.window_started_at ?? 0);
    const withinWindow =
      !lockExpired &&
      prevWindowStart > 0 &&
      now - prevWindowStart <= windowMs;

    const prevStrikes =
      withinWindow ||
      (Number(data?.last_attempt_at ?? 0) > 0 &&
        now - Number(data?.last_attempt_at ?? 0) <= 2 * 60 * 60 * 1000)
        ? Number(data?.strikes ?? 0)
        : 0;

    const nextAttempts = withinWindow ? Number(data?.attempts ?? 0) + 1 : 1;
    const nextWindowStart = withinWindow ? prevWindowStart : now;

    if (nextAttempts >= maxAttempts) {
      const nextStrikes = prevStrikes + 1;
      const lockMs = computeLockoutDuration(nextStrikes);
      const lockedUntil = now + lockMs;

      tx.set(
        ref,
        {
          bucket_type: bucketType,
          attempts: nextAttempts,
          strikes: nextStrikes,
          window_started_at: nextWindowStart,
          locked_until: lockedUntil,
          last_attempt_at: now,
          updated_at: new Date(now).toISOString(),
        },
        { merge: true }
      );

      return {
        locked: true,
        lockedUntil,
        retryAfterSeconds: Math.ceil(lockMs / 1000),
        remainingAttempts: 0,
        attempts: nextAttempts,
        justLocked: true,
      };
    }

    tx.set(
      ref,
      {
        bucket_type: bucketType,
        attempts: nextAttempts,
        strikes: prevStrikes,
        window_started_at: nextWindowStart,
        locked_until: 0,
        last_attempt_at: now,
        updated_at: new Date(now).toISOString(),
      },
      { merge: true }
    );

    return {
      locked: false,
      lockedUntil: null,
      retryAfterSeconds: 0,
      remainingAttempts: Math.max(0, maxAttempts - nextAttempts),
      attempts: nextAttempts,
      justLocked: false,
    };
  });
}

export async function recordFailedLoginAttempt(
  db: Firestore,
  ip: string,
  identifier: string
): Promise<RateLimitDecision> {
  const now = Date.now();
  try {
    const [ipRes, idRes] = await Promise.all([
      incrementBucketInTx(
        db,
        ipDocId("login", ip),
        "login_ip",
        now,
        LOGIN_MAX_IP_ATTEMPTS,
        LOGIN_WINDOW_MS
      ),
      incrementBucketInTx(
        db,
        idDocId("login", identifier),
        "login_id",
        now,
        LOGIN_MAX_ACCOUNT_ATTEMPTS,
        LOGIN_WINDOW_MS
      ),
    ]);

    if (idRes.justLocked || ipRes.justLocked) {
      const lockedUntil = Math.max(
        idRes.lockedUntil ?? 0,
        ipRes.lockedUntil ?? 0
      );
      await logAuthSecurityEvent(db, {
        type: "login_lockout",
        identifier_hint: maskIdentifierHint(identifier),
        ip_masked: maskIp(ip),
        attempts: idRes.justLocked ? idRes.attempts : ipRes.attempts,
        locked_until_iso:
          lockedUntil > 0 ? new Date(lockedUntil).toISOString() : null,
      });
    }

    if (idRes.locked || ipRes.locked) {
      const retryAfterSeconds = Math.max(
        idRes.retryAfterSeconds,
        ipRes.retryAfterSeconds
      );
      const lockedUntil = Math.max(
        idRes.lockedUntil ?? 0,
        ipRes.lockedUntil ?? 0
      );
      return {
        allowed: false,
        locked: true,
        retryAfterSeconds,
        remainingAttempts: 0,
        maxAttempts: LOGIN_MAX_ACCOUNT_ATTEMPTS,
        lockedUntil: lockedUntil > 0 ? lockedUntil : null,
      };
    }

    return {
      allowed: true,
      locked: false,
      retryAfterSeconds: 0,
      remainingAttempts: Math.min(
        idRes.remainingAttempts,
        ipRes.remainingAttempts
      ),
      maxAttempts: LOGIN_MAX_ACCOUNT_ATTEMPTS,
      lockedUntil: null,
    };
  } catch {
    return {
      allowed: true,
      locked: false,
      retryAfterSeconds: 0,
      remainingAttempts: LOGIN_MAX_ACCOUNT_ATTEMPTS,
      maxAttempts: LOGIN_MAX_ACCOUNT_ATTEMPTS,
      lockedUntil: null,
    };
  }
}

export async function clearLoginRateLimit(
  db: Firestore,
  ip: string,
  identifier?: string
): Promise<void> {
  try {
    const deletes: Promise<unknown>[] = [
      db.collection(RATE_LIMIT_COL).doc(ipDocId("login", ip)).delete(),
    ];
    if (identifier?.trim()) {
      deletes.push(
        db.collection(RATE_LIMIT_COL).doc(idDocId("login", identifier)).delete()
      );
    }
    await Promise.all(deletes);
  } catch {
    // Non-blocking reset
  }
}

export async function consumeEndpointRateLimit(
  db: Firestore,
  scope:
    | "forgot_ip"
    | "forgot_id"
    | "forgot_user"
    | "reset_ip"
    | "session_ip"
    | "verify_ip"
    | "verify_user",
  key: string,
  maxAttempts: number,
  windowMs: number,
  cooldownMs = 0
): Promise<RateLimitDecision> {
  const now = Date.now();
  const docId = `${scope}_${hmacSha256Hex(key.trim().toLowerCase(), "ncp-rate-ep").slice(0, 32)}`;
  const ref = db.collection(RATE_LIMIT_COL).doc(docId);

  try {
    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.exists ? (snap.data() as RateBucketDoc) : undefined;

      const lockedUntil = Number(data?.locked_until ?? 0);
      if (lockedUntil > now) {
        return {
          allowed: false,
          locked: true,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((lockedUntil - now) / 1000)
          ),
          remainingAttempts: 0,
          maxAttempts,
          lockedUntil,
        };
      }

      const lastAttempt = Number(data?.last_attempt_at ?? 0);
      if (cooldownMs > 0 && lastAttempt > 0 && now - lastAttempt < cooldownMs) {
        const retrySec = Math.max(
          1,
          Math.ceil((lastAttempt + cooldownMs - now) / 1000)
        );
        return {
          allowed: false,
          locked: false,
          retryAfterSeconds: retrySec,
          remainingAttempts: Math.max(
            0,
            maxAttempts - Number(data?.attempts ?? 0)
          ),
          maxAttempts,
          lockedUntil: lastAttempt + cooldownMs,
        };
      }

      const windowStart = Number(data?.window_started_at ?? 0);
      const withinWindow = windowStart > 0 && now - windowStart <= windowMs;
      const nextAttempts = withinWindow ? Number(data?.attempts ?? 0) + 1 : 1;
      const nextWindowStart = withinWindow ? windowStart : now;

      if (nextAttempts > maxAttempts) {
        const nextLock = now + windowMs;
        tx.set(
          ref,
          {
            bucket_type: scope,
            attempts: nextAttempts,
            window_started_at: nextWindowStart,
            locked_until: nextLock,
            last_attempt_at: now,
            updated_at: new Date(now).toISOString(),
          },
          { merge: true }
        );
        return {
          allowed: false,
          locked: true,
          retryAfterSeconds: Math.ceil(windowMs / 1000),
          remainingAttempts: 0,
          maxAttempts,
          lockedUntil: nextLock,
        };
      }

      tx.set(
        ref,
        {
          bucket_type: scope,
          attempts: nextAttempts,
          window_started_at: nextWindowStart,
          locked_until: 0,
          last_attempt_at: now,
          updated_at: new Date(now).toISOString(),
        },
        { merge: true }
      );

      return {
        allowed: true,
        locked: false,
        retryAfterSeconds: 0,
        remainingAttempts: Math.max(0, maxAttempts - nextAttempts),
        maxAttempts,
        lockedUntil: null,
      };
    });
  } catch {
    return {
      allowed: true,
      locked: false,
      retryAfterSeconds: 0,
      remainingAttempts: maxAttempts,
      maxAttempts,
      lockedUntil: null,
    };
  }
}

export async function clearEndpointRateLimit(
  db: Firestore,
  scope:
    | "forgot_ip"
    | "forgot_id"
    | "forgot_user"
    | "reset_ip"
    | "session_ip"
    | "verify_ip"
    | "verify_user",
  key: string
): Promise<void> {
  try {
    const docId = `${scope}_${hmacSha256Hex(key.trim().toLowerCase(), "ncp-rate-ep").slice(0, 32)}`;
    await db.collection(RATE_LIMIT_COL).doc(docId).delete();
  } catch {
    // Non-blocking reset
  }
}

export async function getRecentSecurityEvents(
  db: Firestore,
  limit = 15
): Promise<AuthSecurityEventRecord[]> {
  try {
    const snap = await db
      .collection(SECURITY_EVENTS_COL)
      .orderBy("created_at", "desc")
      .limit(limit)
      .get();
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AuthSecurityEventRecord, "id">),
    }));
  } catch {
    return [];
  }
}
