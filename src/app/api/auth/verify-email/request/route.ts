import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getAdminSession } from "@/lib/data/admin-auth";
import { hmacSha256Hex } from "@/lib/auth/session";
import {
  getEmailDeliveryStatus,
  sendEmailVerificationEmail,
} from "@/lib/auth/mailer";
import {
  LOGIN_WINDOW_MS,
  consumeEndpointRateLimit,
  getClientIp,
} from "@/lib/auth/rate-limit";
import { getSiteUrl } from "@/lib/seo/site";

const VERIFY_TOKENS_COL = "email_verification_tokens";
const VERIFY_TTL_MINUTES = 15;
const VERIFY_COOLDOWN_MS = 45 * 1000;

function resolveSafeVerifyBaseOrigin(request: Request): string {
  try {
    const parsed = new URL(request.url);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      return parsed.origin;
    }
  } catch {}
  return getSiteUrl();
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const prefix = local.length <= 2 ? local[0] ?? "*" : local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export async function POST(request: Request) {
  const auth = await getAdminSession();
  const db = getAdminFirestore();

  if (!auth.session || !db) {
    return NextResponse.json(
      { ok: false, error: "অনুমোদিত সেশন পাওয়া যায়নি। পুনরায় লগইন করুন।" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: { email?: string } = {};
  try {
    body = (await request.json()) as { email?: string };
  } catch {
    return NextResponse.json(
      { ok: false, error: "অবৈধ অনুরোধ।" },
      { status: 400 }
    );
  }

  const candidateEmail = (body.email ?? "").trim().toLowerCase();
  if (
    !candidateEmail ||
    candidateEmail.length > 160 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidateEmail)
  ) {
    return NextResponse.json(
      { ok: false, error: "সঠিক ও বৈধ ইমেইল ঠিকানা লিখুন।" },
      { status: 400 }
    );
  }

  const clientIp = getClientIp(request);
  const [ipGate, userGate] = await Promise.all([
    consumeEndpointRateLimit(db, "verify_ip", clientIp, 8, LOGIN_WINDOW_MS),
    consumeEndpointRateLimit(
      db,
      "verify_user",
      auth.session.userId,
      5,
      LOGIN_WINDOW_MS,
      VERIFY_COOLDOWN_MS
    ),
  ]);

  if (!ipGate.allowed || !userGate.allowed) {
    const retryAfterSeconds = Math.max(
      ipGate.retryAfterSeconds,
      userGate.retryAfterSeconds
    );
    return NextResponse.json(
      {
        ok: false,
        retryAfterSeconds,
        error: `অনুগ্রহ করে ${retryAfterSeconds} সেকেন্ড অপেক্ষা করে আবার ভেরিফিকেশন ইমেইল পাঠান।`,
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

  const emailStatus = await getEmailDeliveryStatus(db);
  if (!emailStatus.configured) {
    return NextResponse.json(
      {
        ok: false,
        unconfigured: true,
        error:
          "ইমেইল সার্ভিস (Resend / SMTP) এখনো কনফিগার করা হয়নি।",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    // Ensure candidate email is not claimed by a different admin user
    const existingSnap = await db
      .collection("admin_profiles")
      .where("email", "==", candidateEmail)
      .limit(5)
      .get();
    if (existingSnap.docs.some((d) => d.id !== auth.session!.userId)) {
      return NextResponse.json(
        {
          ok: false,
          error: "এই ইমেইলটি ইতিমধ্যেই অন্য এডমিন অ্যাকাউন্টে ব্যবহৃত হচ্ছে।",
        },
        { status: 409 }
      );
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const verifyToken = crypto.randomBytes(32).toString("hex");
    const now = Date.now();
    const expiresAt = now + VERIFY_TTL_MINUTES * 60 * 1000;

    // Supersede any older unused email verification tokens for this admin
    const prevSnap = await db
      .collection(VERIFY_TOKENS_COL)
      .where("user_id", "==", auth.session.userId)
      .where("used", "==", false)
      .get();

    const batch = db.batch();
    prevSnap.docs.forEach((doc) => {
      batch.update(doc.ref, { used: true, superseded_at: now });
    });

    const newRef = db.collection(VERIFY_TOKENS_COL).doc();
    batch.set(newRef, {
      user_id: auth.session.userId,
      pending_email: candidateEmail,
      otp_hash: hmacSha256Hex(otp, "ncp-verify-email-otp"),
      token_hash: hmacSha256Hex(verifyToken, "ncp-verify-email-link"),
      expires_at: expiresAt,
      attempts: 0,
      max_attempts: 5,
      used: false,
      created_at: new Date(now).toISOString(),
    });
    await batch.commit();

    const baseOrigin = resolveSafeVerifyBaseOrigin(request);
    const verifyUrl = `${baseOrigin}/verify-email?token=${encodeURIComponent(
      verifyToken
    )}&uid=${encodeURIComponent(auth.session.userId)}`;

    const sent = await sendEmailVerificationEmail(db, {
      to: candidateEmail,
      fullName: auth.session.profile.full_name,
      username: auth.session.profile.username,
      otp,
      verifyUrl,
      expiresMinutes: VERIFY_TTL_MINUTES,
    });

    if (!sent.ok) {
      await newRef.update({ used: true, dispatch_failed: true }).catch(() => {});
      return NextResponse.json(
        {
          ok: false,
          error: `ভেরিফিকেশন ইমেইল পাঠানো যায়নি: ${sent.error || "Email error"}`,
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        cooldownSeconds: Math.ceil(VERIFY_COOLDOWN_MS / 1000),
        expiresMinutes: VERIFY_TTL_MINUTES,
        maskedEmail: maskEmail(candidateEmail),
        message: `${candidateEmail} ঠিকানায় ৬-অঙ্কের ভেরিফিকেশন কোড ও সরাসরি ভেরিফাই লিংক পাঠানো হয়েছে।`,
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
            : "ভেরিফিকেশন অনুরোধ প্রক্রিয়া করা যায়নি।",
      },
      { status: 500 }
    );
  }
}
