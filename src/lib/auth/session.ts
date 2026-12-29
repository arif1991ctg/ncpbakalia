import crypto from "node:crypto";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import type { AdminRole } from "@/types/database";

export const SESSION_ABSOLUTE_TTL_SECONDS = 8 * 60 * 60; // 8 hours hard cap
export const SESSION_ABSOLUTE_TTL_MS = SESSION_ABSOLUTE_TTL_SECONDS * 1000;
export const SESSION_IDLE_TIMEOUT_SECONDS = 30 * 60; // 30 minutes inactivity timeout
export const SESSION_IDLE_TIMEOUT_MS = SESSION_IDLE_TIMEOUT_SECONDS * 1000;

export function getLegacyFirebaseSessionSecret(): string {
  const fb = getFirebaseAdminConfig();
  if (fb.privateKey) {
    return crypto
      .createHash("sha256")
      .update(`ncp-bakalia-session:${fb.projectId}:${fb.privateKey}`)
      .digest("hex");
  }
  return "";
}

export function getSessionSecret(): string {
  const custom = process.env.ADMIN_SESSION_SECRET?.trim();
  if (custom) return custom;
  return getLegacyFirebaseSessionSecret();
}

export function hmacSha256Hex(
  value: string,
  domain = "ncp-bakalia-auth-hmac"
): string {
  const secret = getSessionSecret() || "fallback-ephemeral-hmac-key";
  return crypto
    .createHmac("sha256", `${domain}:${secret}`)
    .update(value)
    .digest("hex");
}

export function timingSafeEqualHex(aHex: string, bHex: string): boolean {
  try {
    const a = Buffer.from(aHex, "hex");
    const b = Buffer.from(bHex, "hex");
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function deriveCipherKeyForSecret(
  secret: string,
  domain = "ncp-bakalia-cred-vault"
): Buffer | null {
  if (!secret) return null;
  return crypto
    .createHash("sha256")
    .update(`${domain}:${secret}`)
    .digest();
}

function decryptWithSecret(
  iv: Buffer,
  tag: Buffer,
  data: Buffer,
  secret: string,
  domain: string
): string | null {
  const key = deriveCipherKeyForSecret(secret, domain);
  if (!key) return null;
  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function encryptSensitiveText(
  plain: string,
  domain = "ncp-bakalia-cred-vault"
): string | null {
  const key = deriveCipherKeyForSecret(getSessionSecret(), domain);
  if (!key || !plain) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `gcm1.${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptSensitiveText(
  ciphertext: string,
  domain = "ncp-bakalia-cred-vault"
): string | null {
  const primarySecret = getSessionSecret();
  if (!primarySecret || !ciphertext || !ciphertext.startsWith("gcm1.")) {
    return null;
  }
  const parts = ciphertext.split(".");
  if (parts.length !== 4) return null;
  const [, ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) return null;

  let iv: Buffer;
  let tag: Buffer;
  let data: Buffer;
  try {
    iv = Buffer.from(ivB64, "base64url");
    tag = Buffer.from(tagB64, "base64url");
    data = Buffer.from(dataB64, "base64url");
  } catch {
    return null;
  }

  const decrypted = decryptWithSecret(iv, tag, data, primarySecret, domain);
  if (decrypted !== null) return decrypted;

  // Safe migration fallback: allow reading legacy records encrypted with the Firebase-derived key
  const legacySecret = getLegacyFirebaseSessionSecret();
  if (legacySecret && legacySecret !== primarySecret) {
    return decryptWithSecret(iv, tag, data, legacySecret, domain);
  }

  return null;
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
  iat: number;
  exp: number;
  sv?: number;
  sid?: string;
}

export function createSignedSessionToken(
  uid: string,
  role: AdminRole,
  ttlMs = SESSION_ABSOLUTE_TTL_MS,
  sessionVersion = 1,
  sessionId?: string
): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;

  const now = Date.now();
  const payload: SignedSessionPayload = {
    uid,
    role,
    iat: now,
    exp: now + ttlMs,
    sv: sessionVersion,
    sid: sessionId || crypto.randomBytes(8).toString("hex"),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`v2.${encoded}`)
    .digest("base64url");

  return `v2.${encoded}.${sig}`;
}

export function verifySignedSessionToken(
  token: string
): SignedSessionPayload | null {
  const secret = getSessionSecret();
  // Strictly require v2. tokens so lingering persistent v1. cookies are invalidated immediately
  if (!secret || !token.startsWith("v2.")) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [, encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  try {
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(`v2.${encoded}`)
      .digest("base64url");

    const a = Buffer.from(providedSig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SignedSessionPayload;

    if (
      !parsed.uid ||
      !parsed.role ||
      typeof parsed.exp !== "number" ||
      typeof parsed.iat !== "number"
    ) {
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
