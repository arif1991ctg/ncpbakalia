import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getAdminSession } from "@/lib/data/admin-auth";
import { hmacSha256Hex, timingSafeEqualHex } from "@/lib/auth/session";
import {
  LOGIN_WINDOW_MS,
  consumeEndpointRateLimit,
  getClientIp,
  logAuthSecurityEvent,
  maskIp,
} from "@/lib/auth/rate-limit";

const VERIFY_TOKENS_COL = "email_verification_tokens";

interface VerifyTokenDoc {
  user_id: string;
  pending_email: string;
  otp_hash: string;
  token_hash: string;
  expires_at: number;
  attempts?: number;
  max_attempts?: number;
  used: boolean;
}

export async function POST(request: Request) {
  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "Firebase Firestore কনফিগার করা হয়নি।" },
      { status: 503 }
    );
  }

  let body: { otp?: string; uid?: string; token?: string } = {};
  try {
    body = (await request.json()) as { otp?: string; uid?: string; token?: string };
  } catch {
    return NextResponse.json(
      { ok: false, error: "অবৈধ অনুরোধ।" },
      { status: 400 }
    );
  }

  const clientIp = getClientIp(request);
  const ipGate = await consumeEndpointRateLimit(
    db,
    "verify_ip",
    clientIp,
    10,
    LOGIN_WINDOW_MS
  );
  if (!ipGate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        retryAfterSeconds: ipGate.retryAfterSeconds,
        error: `অনেকবার চেষ্টা করা হয়েছে। ${ipGate.retryAfterSeconds} সেকেন্ড পর আবার চেষ্টা করুন।`,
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

  const uidParam = (body.uid ?? "").trim();
  const tokenParam = (body.token ?? "").trim();
  const otpParam = (body.otp ?? "").trim();

  let targetUserId = "";
  let verificationMode: "link" | "otp" = "otp";

  if (uidParam && tokenParam) {
    targetUserId = uidParam;
    verificationMode = "link";
  } else if (otpParam) {
    const auth = await getAdminSession();
    if (!auth.session) {
      return NextResponse.json(
        { ok: false, error: "কোড যাচাইয়ের জন্য এডমিন লগইন সেশন প্রয়োজন।" },
        { status: 401 }
      );
    }
    targetUserId = auth.session.userId;
    verificationMode = "otp";
  } else {
    return NextResponse.json(
      {
        ok: false,
        error: "৬-অঙ্কের ভেরিফিকেশন কোড অথবা ভেরিফিকেশন লিংক টোকেন প্রদান করুন।",
      },
      { status: 400 }
    );
  }

  try {
    const userRef = db.collection("admin_profiles").doc(targetUserId);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      return NextResponse.json(
        { ok: false, error: "ভেরিফিকেশন লিংক বা অ্যাকাউন্ট পাওয়া যায়নি।" },
        { status: 404 }
      );
    }
    const userData = userSnap.data() as {
      is_active?: boolean;
      username?: string | null;
      email?: string;
    };
    if (!userData.is_active) {
      return NextResponse.json(
        { ok: false, error: "এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।" },
        { status: 403 }
      );
    }

    const tokensSnap = await db
      .collection(VERIFY_TOKENS_COL)
      .where("user_id", "==", targetUserId)
      .where("used", "==", false)
      .get();

    const now = Date.now();
    const activeTokenDoc = tokensSnap.docs
      .filter((d) => Number(d.data().expires_at ?? 0) > now)
      .sort(
        (a, b) =>
          Number(b.data().expires_at ?? 0) - Number(a.data().expires_at ?? 0)
      )[0];

    if (!activeTokenDoc) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "ভেরিফিকেশন কোড বা লিংকের মেয়াদ শেষ হয়ে গেছে। নতুন করে কোড পাঠান।",
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const tokenData = activeTokenDoc.data() as VerifyTokenDoc;
    const maxAttempts = Number(tokenData.max_attempts ?? 5);
    const attempts = Number(tokenData.attempts ?? 0);

    if (attempts >= maxAttempts) {
      await activeTokenDoc.ref.update({ used: true });
      return NextResponse.json(
        {
          ok: false,
          error: "অনেকবার ভুল কোড দেওয়া হয়েছে। নতুন ভেরিফিকেশন ইমেইল পাঠান।",
        },
        { status: 429 }
      );
    }

    const matched =
      verificationMode === "link"
        ? timingSafeEqualHex(
            hmacSha256Hex(tokenParam, "ncp-verify-email-link"),
            tokenData.token_hash
          )
        : timingSafeEqualHex(
            hmacSha256Hex(otpParam, "ncp-verify-email-otp"),
            tokenData.otp_hash
          );

    if (!matched) {
      const nextAttempts = attempts + 1;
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
            ? "ভুল কোডের সীমা শেষ হয়েছে। নতুন ভেরিফিকেশন কোড পাঠান।"
            : `ভেরিফিকেশন কোড সঠিক নয়। বাকি সুযোগ: ${maxAttempts - nextAttempts} বার।`,
        },
        { status: exhausted ? 429 : 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const pendingEmail = tokenData.pending_email.trim().toLowerCase();
    const dupSnap = await db
      .collection("admin_profiles")
      .where("email", "==", pendingEmail)
      .limit(5)
      .get();

    if (dupSnap.docs.some((d) => d.id !== targetUserId)) {
      await activeTokenDoc.ref.update({ used: true });
      return NextResponse.json(
        {
          ok: false,
          error: "এই ইমেইলটি ইতিমধ্যেই অন্য অ্যাকাউন্টের সাথে যুক্ত হয়ে গেছে।",
        },
        { status: 409 }
      );
    }

    const nowIso = new Date(now).toISOString();
    const batch = db.batch();
    batch.update(activeTokenDoc.ref, { used: true, used_at: nowIso });
    batch.update(userRef, {
      email: pendingEmail,
      email_verified: true,
      email_verified_at: nowIso,
      updated_at: nowIso,
    });
    await batch.commit();

    await logAuthSecurityEvent(db, {
      type: "email_verified",
      identifier_hint: userData.username || pendingEmail,
      ip_masked: maskIp(clientIp),
    });

    return NextResponse.json(
      {
        ok: true,
        email: pendingEmail,
        message: "ইমেইল সফলভাবে ভেরিফাই হয়েছে!",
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
            : "ইমেইল ভেরিফিকেশন সম্পন্ন করা যায়নি।",
      },
      { status: 500 }
    );
  }
}
