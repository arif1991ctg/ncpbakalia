import crypto from "node:crypto";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import type { AdminRole } from "@/types/database";

const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;

function getSessionSecret(): string {
  const custom = process.env.ADMIN_SESSION_SECRET?.trim();
  if (custom) return custom;
  const fb = getFirebaseAdminConfig();
  if (fb.privateKey) {
    return crypto
      .createHash("sha256")
      .update(`ncp-bakalia-session:${fb.projectId}:${fb.privateKey}`)
      .digest("hex");
  }
  return "";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export interface SignedSessionPayload {
  uid: string;
  role: AdminRole;
  exp: number;
}

export function createSignedSessionToken(
  uid: string,
  role: AdminRole,
  ttlMs = FIVE_DAYS_MS
): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;

  const payload: SignedSessionPayload = {
    uid,
    role,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");

  return `v1.${encoded}.${sig}`;
}

export function verifySignedSessionToken(
  token: string
): SignedSessionPayload | null {
  const secret = getSessionSecret();
  if (!secret || !token.startsWith("v1.")) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [, encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  try {
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(encoded)
      .digest("base64url");

    const a = Buffer.from(providedSig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SignedSessionPayload;

    if (!parsed.uid || !parsed.role || typeof parsed.exp !== "number") {
      return null;
    }
    if (Date.now() >= parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
