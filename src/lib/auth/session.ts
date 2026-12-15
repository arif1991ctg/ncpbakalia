import crypto from "node:crypto";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import type { AdminRole } from "@/types/database";

export const FIVE_DAYS_SECONDS = 5 * 24 * 60 * 60;
const FIVE_DAYS_MS = FIVE_DAYS_SECONDS * 1000;

export function getSessionSecret(): string {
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

function deriveCipherKey(domain = "ncp-bakalia-cred-vault"): Buffer | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  return crypto
    .createHash("sha256")
    .update(`${domain}:${secret}`)
    .digest();
}

export function encryptSensitiveText(
  plain: string,
  domain = "ncp-bakalia-cred-vault"
): string | null {
  const key = deriveCipherKey(domain);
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
  const key = deriveCipherKey(domain);
  if (!key || !ciphertext || !ciphertext.startsWith("gcm1.")) return null;
  const parts = ciphertext.split(".");
  if (parts.length !== 4) return null;
  const [, ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) return null;

  try {
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const data = Buffer.from(dataB64, "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function encryptAdminPassword(plain: string): string | null {
  return encryptSensitiveText(plain, "ncp-bakalia-cred-vault");
}

export function decryptAdminPassword(ciphertext: string): string | null {
  return decryptSensitiveText(ciphertext, "ncp-bakalia-cred-vault");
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
  sv?: number;
}

export function createSignedSessionToken(
  uid: string,
  role: AdminRole,
  ttlMs = FIVE_DAYS_MS,
  sessionVersion = 1
): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;

  const payload: SignedSessionPayload = {
    uid,
    role,
    exp: Date.now() + ttlMs,
    sv: sessionVersion,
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
