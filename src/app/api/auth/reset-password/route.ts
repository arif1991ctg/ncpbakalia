import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  encryptAdminPassword,
  hashPassword,
  hmacSha256Hex,
  timingSafeEqualHex,
} from "@/lib/auth/session";
import { sendPasswordChangedNoticeEmail } from "@/lib/auth/mailer";
import {
  LOGIN_WINDOW_MS,
  RESET_OTP_MAX_ATTEMPTS,
  clearLoginRateLimit,
  consumeEndpointRateLimit,
  getClientIp,
  logAuthSecurityEvent,
  maskIp,
} from "@/lib/auth/rate-limit";
import type { AdminProfile } from "@/types/database";

const RESET_TOKENS_COL = "password_reset_tokens";

interface ResetTokenDoc {
  user_id: string;
  otp_hash: string;
  token_hash: string;
  expires_at: number;
  attempts?: number;
  max_attempts?: number;
  used: boolean;
  created_at?: string;
}

function validateNewPasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return "নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।";
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "নিরাপত্তার জন্য পাসওয়ার্ডে অন্তত একটি ইংরেজি অক্ষর এবং একটি সংখ্যা থাকতে হবে।";
  }
  return null;
}

export async function POST(request: Request) {
  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "Firebase Firestore কনফিগার করা হয়নি।" },
      { status: 503 }
    );
  }

  let body: {
    identifier?: string;
    otp?: string;
    uid?: string;
    token?: string;
    newPassword?: string;
    confirmPassword?: string;
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "অবৈধ অনুরোধ।" },
      { status: 400 }
    );
  }

  const clientIp = getClientIp(request);
  const ipGate = await consumeEndpointRateLimit(
    db,
    "reset_ip",
    clientIp,
    8,
    LOGIN_WINDOW_MS
  );
  if (!ipGate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        locked: true,
        retryAfterSeconds: ipGate.retryAfterSeconds,
        error: `অনেকবার ভুল রিসেট চেষ্টার কারণে সাময়িকভাবে ব্লক করা হয়েছে। ${ipGate.retryAfterSeconds} সেকেন্ড পর চেষ্টা করুন।`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(ipGate.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const newPassword = body.newPassword ?? "";
  const confirmPassword = body.confirmPassword ?? "";
  if (newPassword !== confirmPassword) {
    return NextResponse.json(
      { ok: false, error: "নতুন পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মেলেনি।" },
      { status: 400 }
    );
  }

  const strengthError = validateNewPasswordStrength(newPassword);
  if (strengthError) {
    return NextResponse.json(
      { ok: false, error: strengthError },
      { status: 400 }
    );
  }

  const uidParam = (body.uid ?? "").trim();
  const tokenParam = (body.token ?? "").trim();
  const identifierParam = (body.identifier ?? "").trim();
  const otpParam = (body.otp ?? "").trim();

  if (!(uidParam && tokenParam) && !(identifierParam && otpParam)) {
    return NextResponse.json(
      {
        ok: false,
        error: "ইউজারনেম/ইমেইল এবং ৬-অঙ্কের রিসেট কোড অথবা রিসেট লিংক প্রদান করুন।",
      },
      { status: 400 }
    );
  }

  try {
    let targetUserDoc:
      | FirebaseFirestore.DocumentSnapshot<FirebaseFirestore.DocumentData>
      | undefined;

    if (uidParam) {
      const snap = await db.collection("admin_profiles").doc(uidParam).get();
      if (snap.exists) targetUserDoc = snap;
    } else if (identifierParam) {
      const isEmail = identifierParam.includes("@");
      const profilesCol = db.collection("admin_profiles");
      if (isEmail) {
        const emailSnap = await profilesCol
          .where("email", "==", identifierParam.toLowerCase())
          .limit(5)
          .get();
        targetUserDoc = emailSnap.docs[0];
      } else {
        const userSnap = await profilesCol
          .where("username", "==", identifierParam)
          .limit(5)
          .get();
        targetUserDoc = userSnap.docs[0];
        if (!targetUserDoc) {
          const allSnap = await profilesCol.get();
          targetUserDoc = allSnap.docs.find((d) => {
            const data = d.data() as AdminProfile;
            return (
              (data.username ?? "").trim().toLowerCase() ===
              identifierParam.toLowerCase()
            );
          });
        }
      }
    }

    if (!targetUserDoc || !targetUserDoc.exists) {
      return NextResponse.json(
        { ok: false, error: "রিসেট কোড বা লিংকটি সঠিক নয় অথবা মেয়াদ শেষ হয়েছে।" },
        { status: 400 }
      );
    }

    const profile = targetUserDoc.data() as AdminProfile & {
      session_version?: number;
    };
    if (!profile.is_active) {
      return NextResponse.json(
        { ok: false, error: "এই এডমিন অ্যাকাউন্টটি নিষ্ক্রিয় অবস্থায় রয়েছে।" },
        { status: 403 }
      );
    }

    const tokensSnap = await db
      .collection(RESET_TOKENS_COL)
      .where("user_id", "==", targetUserDoc.id)
      .where("used", "==", false)
      .get();

    const now = Date.now();
    const activeTokenDoc = tokensSnap.docs
      .filter((doc) => Number(doc.data().expires_at ?? 0) > now)
      .sort(
        (a, b) =>
          Number(b.data().expires_at ?? 0) - Number(a.data().expires_at ?? 0)
      )[0];

    if (!activeTokenDoc) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "রিসেট কোড বা লিংকের মেয়াদ শেষ হয়ে গেছে। অনুগ্রহ করে নতুন কোড অনুরোধ করুন।",
        },
        { status: 400 }
      );
    }

    const tokenData = activeTokenDoc.data() as ResetTokenDoc;
    const maxAttempts = Number(tokenData.max_attempts ?? RESET_OTP_MAX_ATTEMPTS);
    const currentAttempts = Number(tokenData.attempts ?? 0);

    if (currentAttempts >= maxAttempts) {
      await activeTokenDoc.ref.update({ used: true });
      return NextResponse.json(
        {
          ok: false,
          error:
            "ভুল কোড দেওয়ার সীমা শেষ হয়েছে। নিরাপত্তার জন্য নতুন কোড অনুরোধ করুন।",
        },
        { status: 429 }
      );
    }

    let matched = false;
    if (tokenParam) {
      const candidateHash = hmacSha256Hex(tokenParam, "ncp-reset-link");
      matched = timingSafeEqualHex(candidateHash, tokenData.token_hash);
    } else if (otpParam) {
      const candidateHash = hmacSha256Hex(otpParam, "ncp-reset-otp");
      matched = timingSafeEqualHex(candidateHash, tokenData.otp_hash);
    }

    if (!matched) {
      const nextAttempts = currentAttempts + 1;
      const exhausted = nextAttempts >= maxAttempts;
      await activeTokenDoc.ref.update({
        attempts: nextAttempts,
        ...(exhausted ? { used: true } : {}),
      });
      return NextResponse.json(
        {
          ok: false,
          remainingAttempts: Math.max(0, maxAttempts - nextAttempts),
          error: exhausted
            ? "অনেকবার ভুল কোড দেওয়া হয়েছে। অনুগ্রহ করে নতুন রিসেট কোড পাঠান।"
            : `ভেরিফিকেশন কোডটি সঠিক নয়। বাকি সুযোগ: ${
                maxAttempts - nextAttempts
              } বার।`,
        },
        { status: exhausted ? 429 : 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Verified: atomically consume token, update credentials, and revoke all existing sessions
    const nowIso = new Date(now).toISOString();
    const nextSessionVersion = Number(profile.session_version ?? 1) + 1;
    const encryptedPass = encryptAdminPassword(newPassword);

    const batch = db.batch();
    batch.update(activeTokenDoc.ref, { used: true, used_at: nowIso });
    batch.update(targetUserDoc.ref, {
      password_hash: hashPassword(newPassword),
      ...(encryptedPass ? { password_encrypted: encryptedPass } : {}),
      session_version: nextSessionVersion,
      email_verified: true,
      email_verified_at: profile.email_verified_at || nowIso,
      last_active_at: 0,
      password_reset_at: nowIso,
      updated_at: nowIso,
    });
    await batch.commit();

    // Clear login rate-limit buckets for this user so legitimate reset user can log in immediately
    await clearLoginRateLimit(db, clientIp, identifierParam);
    if (profile.username) {
      await clearLoginRateLimit(db, clientIp, profile.username);
    }
    if (profile.email) {
      await clearLoginRateLimit(db, clientIp, profile.email);
    }

    await logAuthSecurityEvent(db, {
      type: "password_reset_success",
      identifier_hint: profile.username || profile.email,
      ip_masked: maskIp(clientIp),
    });

    if (profile.email) {
      await sendPasswordChangedNoticeEmail(db, {
        to: profile.email,
        fullName: profile.full_name || profile.username || "Admin User",
        username: profile.username,
        maskedIp: maskIp(clientIp),
        timestamp: nowIso,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        message:
          "পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে এবং পূর্বের সকল সেশন লগআউট করা হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।",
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
            : "পাসওয়ার্ড রিসেট সম্পন্ন করা যায়নি।",
      },
      { status: 500 }
    );
  }
}
