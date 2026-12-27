import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  ADMIN_PRESENCE_COOKIE,
  ADMIN_SESSION_COOKIE,
  getFirebaseClientConfig,
} from "@/lib/firebase/config";
import {
  SESSION_ABSOLUTE_TTL_MS,
  SESSION_ABSOLUTE_TTL_SECONDS,
  SESSION_IDLE_TIMEOUT_SECONDS,
  createSignedSessionToken,
  encryptAdminPassword,
  verifyPassword,
} from "@/lib/auth/session";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  getClientIp,
  maskIp,
  recordFailedLoginAttempt,
} from "@/lib/auth/rate-limit";
import type { AdminProfile } from "@/types/database";

function rateLimitLockedResponse(
  retryAfterSeconds: number,
  maxAttempts: number,
  lockedUntil: number | null
) {
  const mins = Math.ceil(retryAfterSeconds / 60);
  return NextResponse.json(
    {
      ok: false,
      locked: true,
      retryAfterSeconds,
      remainingAttempts: 0,
      maxAttempts,
      lockedUntil,
      error: `নিরাপত্তার জন্য লগইন সাময়িকভাবে ব্লক করা হয়েছে। ${mins} মিনিট (${retryAfterSeconds} সেকেন্ড) পর আবার চেষ্টা করুন।`,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function POST(request: Request) {
  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(
      { error: "Firebase Firestore কনফিগার করা হয়নি।" },
      { status: 503 }
    );
  }

  let body: { identifier?: string; password?: string } = {};
  try {
    body = (await request.json()) as { identifier?: string; password?: string };
  } catch {
    return NextResponse.json({ error: "অবৈধ অনুরোধ।" }, { status: 400 });
  }

  const identifier = (body.identifier ?? "").trim();
  const password = body.password ?? "";
  const clientIp = getClientIp(request);

  if (!identifier || !password) {
    return NextResponse.json(
      { error: "ইউজারনেম এবং পাসওয়ার্ড উভয়ই প্রদান করুন।" },
      { status: 400 }
    );
  }

  try {
    // 1. Check persistent rate limits (both IP & target identifier) BEFORE auth check
    const preCheck = await checkLoginRateLimit(db, clientIp, identifier);
    if (!preCheck.allowed || preCheck.locked) {
      return rateLimitLockedResponse(
        preCheck.retryAfterSeconds,
        preCheck.maxAttempts,
        preCheck.lockedUntil
      );
    }

    const isEmail = identifier.includes("@");
    const profilesCol = db.collection("admin_profiles");

    const snap = isEmail
      ? await profilesCol
          .where("email", "==", identifier.toLowerCase())
          .limit(5)
          .get()
      : await profilesCol.where("username", "==", identifier).limit(5).get();

    // Enforce strict exact case-sensitive match for username
    const matchedDoc = snap.docs.find((doc) => {
      const data = doc.data() as AdminProfile & { password_hash?: string };
      if (isEmail) {
        return (data.email ?? "").toLowerCase() === identifier.toLowerCase();
      }
      return data.username === identifier;
    });

    if (!matchedDoc) {
      const failDecision = await recordFailedLoginAttempt(
        db,
        clientIp,
        identifier
      );
      if (failDecision.locked) {
        return rateLimitLockedResponse(
          failDecision.retryAfterSeconds,
          failDecision.maxAttempts,
          failDecision.lockedUntil
        );
      }
      return NextResponse.json(
        {
          ok: false,
          locked: false,
          remainingAttempts: failDecision.remainingAttempts,
          maxAttempts: failDecision.maxAttempts,
          error: `ইউজারনেম অথবা পাসওয়ার্ড সঠিক নয় (বড়/ছোট অক্ষর মিলিয়ে লিখুন)। বাকি সুযোগ: ${failDecision.remainingAttempts} বার।`,
        },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const profileData = matchedDoc.data() as Omit<AdminProfile, "id"> & {
      password_hash?: string;
      password_encrypted?: string;
      session_version?: number;
    };

    if (!profileData.is_active) {
      const failDecision = await recordFailedLoginAttempt(
        db,
        clientIp,
        identifier
      );
      if (failDecision.locked) {
        return rateLimitLockedResponse(
          failDecision.retryAfterSeconds,
          failDecision.maxAttempts,
          failDecision.lockedUntil
        );
      }
      return NextResponse.json(
        {
          ok: false,
          locked: false,
          remainingAttempts: failDecision.remainingAttempts,
          maxAttempts: failDecision.maxAttempts,
          error: "আপনার এডমিন অ্যাকাউন্টটি সাময়িকভাবে নিষ্ক্রিয় করা হয়েছে।",
        },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    let authenticated = false;

    // Verify against scrypt password_hash stored in Firestore
    if (profileData.password_hash) {
      authenticated = verifyPassword(password, profileData.password_hash);
    }

    // Legacy Firebase Auth fallback when password_hash is absent
    if (!authenticated && !profileData.password_hash && profileData.email) {
      const apiKey = getFirebaseClientConfig().apiKey;
      if (apiKey) {
        const res = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: profileData.email,
              password,
              returnSecureToken: true,
            }),
          }
        );
        if (res.ok) {
          authenticated = true;
        }
      }
    }

    if (!authenticated) {
      const failDecision = await recordFailedLoginAttempt(
        db,
        clientIp,
        identifier
      );
      if (failDecision.locked) {
        return rateLimitLockedResponse(
          failDecision.retryAfterSeconds,
          failDecision.maxAttempts,
          failDecision.lockedUntil
        );
      }
      return NextResponse.json(
        {
          ok: false,
          locked: false,
          remainingAttempts: failDecision.remainingAttempts,
          maxAttempts: failDecision.maxAttempts,
          error: `ইউজারনেম অথবা পাসওয়ার্ড সঠিক নয়। বাকি সুযোগ: ${failDecision.remainingAttempts} বার।`,
        },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Successful authentication: clear rate-limit counters & stamp fresh activity
    await clearLoginRateLimit(db, clientIp, identifier);
    if (profileData.username && profileData.username !== identifier) {
      await clearLoginRateLimit(db, clientIp, profileData.username);
    }
    if (profileData.email && profileData.email !== identifier) {
      await clearLoginRateLimit(db, clientIp, profileData.email);
    }

    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const profileUpdate: Record<string, unknown> = {
      last_active_at: now,
      last_login_at: nowIso,
      last_login_ip: maskIp(clientIp),
    };
    if (!profileData.password_encrypted) {
      const encrypted = encryptAdminPassword(password);
      if (encrypted) profileUpdate.password_encrypted = encrypted;
    }
    await matchedDoc.ref.update(profileUpdate).catch(() => {});

    const sessionVersion = Number(profileData.session_version ?? 1);
    const token = createSignedSessionToken(
      matchedDoc.id,
      profileData.role,
      SESSION_ABSOLUTE_TTL_MS,
      sessionVersion
    );
    if (!token) {
      return NextResponse.json(
        { error: "সেশন টোকেন তৈরি করা যায়নি।" },
        { status: 500 }
      );
    }

    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");

    // Deliberately omit maxAge so browser closes clear cookies (prevents persistent stay-logged-in)
    const cookieStore = await cookies();
    cookieStore.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
    });
    cookieStore.set(ADMIN_PRESENCE_COOKIE, "1", {
      httpOnly: false,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
    });

    return NextResponse.json(
      {
        ok: true,
        idleTimeoutSeconds: SESSION_IDLE_TIMEOUT_SECONDS,
        maxSessionSeconds: SESSION_ABSOLUTE_TTL_SECONDS,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "লগইন যাচাইকরণ ব্যর্থ হয়েছে।";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
