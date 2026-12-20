import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import type { Firestore } from "firebase-admin/firestore";
import {
  decryptSensitiveText,
  encryptSensitiveText,
  getSessionSecret,
} from "@/lib/auth/session";

const IDENTITY_CIPHER_DOMAIN = "ncp-bakalia-membership-id-v1";

export function encryptApplicantIdentity(digits: string): string | null {
  return encryptSensitiveText(digits, IDENTITY_CIPHER_DOMAIN);
}

export function decryptApplicantIdentity(ciphertext: string): string | null {
  return decryptSensitiveText(ciphertext, IDENTITY_CIPHER_DOMAIN);
}

export function maskIdentityDigits(digits: string): string {
  const clean = digits.trim();
  if (clean.length <= 4) return "*".repeat(clean.length || 4);
  return `${"*".repeat(clean.length - 4)}${clean.slice(-4)}`;
}

export function hashWithServerSecret(value: string, purpose: string): string {
  const secret = getSessionSecret() || "ncp-bakalia-fallback-hash-key";
  return crypto
    .createHmac("sha256", secret)
    .update(`${purpose}:${value}`)
    .digest("hex");
}

export function generateApplicationId(): string {
  const yy = String(new Date().getUTCFullYear()).slice(-2);
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(4);
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[bytes[i]! % alphabet.length];
  }
  return `NCP-${yy}${suffix}`;
}

export function getClientIpFromRequest(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function consumeRateLimit(
  db: Firestore,
  bucket: string,
  clientIp: string,
  maxHits: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const ipHash = hashWithServerSecret(clientIp, `rl:${bucket}`).slice(0, 32);
  const docRef = db.collection("membership_rate_limits").doc(`${bucket}_${ipHash}`);
  const now = Date.now();

  try {
    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      const data = snap.data() as
        | { count?: number; window_start?: number }
        | undefined;

      if (!snap.exists || !data?.window_start || now - data.window_start >= windowMs) {
        tx.set(docRef, {
          count: 1,
          window_start: now,
          updated_at: new Date(now).toISOString(),
        });
        return { allowed: true, retryAfterSec: 0 };
      }

      const currentCount = Number(data.count ?? 0);
      if (currentCount >= maxHits) {
        const remainingMs = Math.max(1000, windowMs - (now - data.window_start));
        return { allowed: false, retryAfterSec: Math.ceil(remainingMs / 1000) };
      }

      tx.update(docRef, {
        count: currentCount + 1,
        updated_at: new Date(now).toISOString(),
      });
      return { allowed: true, retryAfterSec: 0 };
    });
  } catch {
    // Do not block legitimate users if rate-limit transaction encounters transient error
    return { allowed: true, retryAfterSec: 0 };
  }
}
