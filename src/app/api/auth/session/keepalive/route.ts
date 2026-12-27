import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getAdminSession } from "@/lib/data/admin-auth";
import {
  ADMIN_PRESENCE_COOKIE,
  ADMIN_SESSION_COOKIE,
} from "@/lib/firebase/config";
import { SESSION_IDLE_TIMEOUT_SECONDS } from "@/lib/auth/session";

export async function POST() {
  const auth = await getAdminSession();
  const db = getAdminFirestore();

  if (!auth.session || !db) {
    const cookieStore = await cookies();
    cookieStore.delete(ADMIN_SESSION_COOKIE);
    cookieStore.delete(ADMIN_PRESENCE_COOKIE);
    return NextResponse.json(
      { ok: false, reason: auth.reason },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const now = Date.now();
  await db
    .collection("admin_profiles")
    .doc(auth.session.userId)
    .update({ last_active_at: now })
    .catch(() => {});

  return NextResponse.json(
    {
      ok: true,
      lastActiveAt: now,
      idleTimeoutSeconds: SESSION_IDLE_TIMEOUT_SECONDS,
      remainingSessionSeconds: Math.max(
        0,
        Math.floor((auth.session.expiresAt - now) / 1000)
      ),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
