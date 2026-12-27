import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getEmailDeliveryStatus } from "@/lib/auth/mailer";
import {
  LOGIN_MAX_ACCOUNT_ATTEMPTS,
  checkLoginRateLimit,
  getClientIp,
} from "@/lib/auth/rate-limit";

export async function GET(request: Request) {
  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(
      {
        locked: false,
        retryAfterSeconds: 0,
        remainingAttempts: LOGIN_MAX_ACCOUNT_ATTEMPTS,
        maxAttempts: LOGIN_MAX_ACCOUNT_ATTEMPTS,
        lockedUntil: null,
        emailResetConfigured: false,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const clientIp = getClientIp(request);
  const [rateState, emailStatus] = await Promise.all([
    checkLoginRateLimit(db, clientIp),
    getEmailDeliveryStatus(db),
  ]);

  return NextResponse.json(
    {
      locked: rateState.locked,
      retryAfterSeconds: rateState.retryAfterSeconds,
      remainingAttempts: rateState.remainingAttempts,
      maxAttempts: rateState.maxAttempts,
      lockedUntil: rateState.lockedUntil,
      emailResetConfigured: emailStatus.configured,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
