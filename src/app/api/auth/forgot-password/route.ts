import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { hmacSha256Hex } from "@/lib/auth/session";
import {
  getEmailDeliveryStatus,
  sendPasswordResetEmail,
} from "@/lib/auth/mailer";
import {
  FORGOT_ID_MAX_ATTEMPTS,
  FORGOT_IP_MAX_ATTEMPTS,
  FORGOT_RESEND_COOLDOWN_MS,
  LOGIN_WINDOW_MS,
  consumeEndpointRateLimit,
  getClientIp,
  logAuthSecurityEvent,
  maskIp,
} from "@/lib/auth/rate-limit";
import { getSiteUrl } from "@/lib/seo/site";
import type { AdminProfile } from "@/types/database";

const RESET_TOKENS_COL = "password_reset_tokens";
const RESET_TTL_MINUTES = 15;

function resolveSafeResetBaseOrigin(request: Request): string {
  try {
    const parsed = new URL(request.url);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      return parsed.origin;
    }
  } catch {
    // Fall back to canonical production origin
  }
  return getSiteUrl();
}

export async function POST(request: Request) {
  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "Firebase Firestore কনফিগার করা হয়নি।" },
      { status: 503 }
    );
  }

  let body: { identifier?: string } = {};
  try {
    body = (await request.json()) as { identifier?: string };
  } catch {
    return NextResponse.json(
      { ok: false, error: "অবৈধ অনুরোধ।" },
      { status: 400 }
    );
  }

  const identifier = (body.identifier ?? "").trim();
  if (!identifier) {
    return NextResponse.json(
      {
        ok: false,
        error: "আপনার নিবন্ধিত ইউজারনেম অথবা ইমেইল লিখুন।",
      },
      { status: 400 }
    );
  }

  const clientIp = getClientIp(request);

  // Rate-limit per IP AND per identifier with resend cooldown
  const [ipLimit, idLimit] = await Promise.all([
    consumeEndpointRateLimit(
      db,
      "forgot_ip",
      clientIp,
      FORGOT_IP_MAX_ATTEMPTS,
      LOGIN_WINDOW_MS
    ),
    consumeEndpointRateLimit(
      db,
      "forgot_id",
      identifier,
      FORGOT_ID_MAX_ATTEMPTS,
      LOGIN_WINDOW_MS,
      FORGOT_RESEND_COOLDOWN_MS
    ),
  ]);

  if (!ipLimit.allowed || !idLimit.allowed) {
    const retryAfterSeconds = Math.max(
      ipLimit.retryAfterSeconds,
      idLimit.retryAfterSeconds
    );
    return NextResponse.json(
      {
        ok: false,
        locked: true,
        retryAfterSeconds,
        error: `অনুগ্রহ করে ${retryAfterSeconds} সেকেন্ড অপেক্ষা করে আবার রিসেট কোড পাঠান।`,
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

  const mailerStatus = await getEmailDeliveryStatus(db);
  if (!mailerStatus.configured) {
    return NextResponse.json(
      {
        ok: false,
        unconfigured: true,
        error:
          "ইমেইল সার্ভিস (SMTP / Gmail App Password / Resend) এখনো কনফিগার করা হয়নি। সুপার এডমিন Settings / Account Security থেকে ইমেইল সেটআপ সম্পন্ন করুন।",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const profilesCol = db.collection("admin_profiles");
    const isEmail = identifier.includes("@");

    let matchedDoc:
      | FirebaseFirestore.QueryDocumentSnapshot<FirebaseFirestore.DocumentData>
      | undefined;

    if (isEmail) {
      const emailSnap = await profilesCol
        .where("email", "==", identifier.toLowerCase())
        .limit(5)
        .get();
      matchedDoc = emailSnap.docs.find((d) => {
        const data = d.data() as AdminProfile;
        return (data.email ?? "").toLowerCase() === identifier.toLowerCase();
      });
    } else {
      const userSnap = await profilesCol
        .where("username", "==", identifier)
        .limit(5)
        .get();
      matchedDoc = userSnap.docs.find((d) => {
        const data = d.data() as AdminProfile;
        return data.username === identifier;
      });

      if (!matchedDoc) {
        const allSnap = await profilesCol.get();
        matchedDoc = allSnap.docs.find((d) => {
          const data = d.data() as AdminProfile;
          return (
            (data.username ?? "").trim().toLowerCase() ===
            identifier.toLowerCase()
          );
        });
      }
    }

    if (matchedDoc) {
      const profile = matchedDoc.data() as AdminProfile;
      const targetEmail = (profile.email ?? "").trim().toLowerCase();

      if (
        profile.is_active &&
        targetEmail &&
        targetEmail.includes("@") &&
        !targetEmail.endsWith("@pending.local")
      ) {
        const otp = crypto.randomInt(100000, 1000000).toString();
        const resetToken = crypto.randomBytes(32).toString("hex");
        const now = Date.now();
        const expiresAt = now + RESET_TTL_MINUTES * 60 * 1000;

        // Invalidate previous active reset tokens for this user
        const prevSnap = await db
          .collection(RESET_TOKENS_COL)
          .where("user_id", "==", matchedDoc.id)
          .where("used", "==", false)
          .get();

        const batch = db.batch();
        prevSnap.docs.forEach((doc) => {
          batch.update(doc.ref, { used: true, superseded_at: now });
        });

        const newTokenRef = db.collection(RESET_TOKENS_COL).doc();
        batch.set(newTokenRef, {
          user_id: matchedDoc.id,
          otp_hash: hmacSha256Hex(otp, "ncp-reset-otp"),
          token_hash: hmacSha256Hex(resetToken, "ncp-reset-link"),
          expires_at: expiresAt,
          attempts: 0,
          max_attempts: 5,
          used: false,
          created_at: new Date(now).toISOString(),
          request_ip_hash: hmacSha256Hex(clientIp, "ncp-rate-ip"),
        });

        await batch.commit();

        const baseOrigin = resolveSafeResetBaseOrigin(request);
        const resetUrl = `${baseOrigin}/admin/login?mode=reset&token=${encodeURIComponent(
          resetToken
        )}&uid=${encodeURIComponent(matchedDoc.id)}`;

        const sent = await sendPasswordResetEmail(db, {
          to: targetEmail,
          fullName: profile.full_name || profile.username || "Admin User",
          username: profile.username,
          otp,
          resetUrl,
          expiresMinutes: RESET_TTL_MINUTES,
        });

        if (!sent.ok) {
          await newTokenRef.update({ used: true, dispatch_failed: true }).catch(() => {});
          return NextResponse.json(
            {
              ok: false,
              error: `ইমেইল পাঠানো যায়নি: ${sent.error || "SMTP ত্রুটি"}।`,
            },
            { status: 502, headers: { "Cache-Control": "no-store" } }
          );
        }

        await logAuthSecurityEvent(db, {
          type: "password_reset_request",
          identifier_hint: profile.username || targetEmail,
          ip_masked: maskIp(clientIp),
        });
      }
    }

    // Generic anti-enumeration confirmation response
    return NextResponse.json(
      {
        ok: true,
        cooldownSeconds: Math.ceil(FORGOT_RESEND_COOLDOWN_MS / 1000),
        expiresMinutes: RESET_TTL_MINUTES,
        message:
          "প্রদত্ত ইউজারনেম বা ইমেইলের সাথে সক্রিয় অ্যাকাউন্ট যুক্ত থাকলে ৬-অঙ্কের রিসেট কোড ও সরাসরি লিংক ইমেইলে পাঠানো হয়েছে।",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "পাসওয়ার্ড রিসেট অনুরোধ প্রক্রিয়া করা যায়নি।",
      },
      { status: 500 }
    );
  }
}
