import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminAuth, getAdminFirestore } from "@/lib/firebase/admin";
import { getAdminSession, getRoleLabelBn } from "@/lib/data/admin-auth";
import {
  ADMIN_PRESENCE_COOKIE,
  ADMIN_SESSION_COOKIE,
} from "@/lib/firebase/config";
import {
  SESSION_ABSOLUTE_TTL_MS,
  SESSION_IDLE_TIMEOUT_SECONDS,
} from "@/lib/auth/session";
import {
  LOGIN_MAX_IP_ATTEMPTS,
  LOGIN_WINDOW_MS,
  consumeEndpointRateLimit,
  getClientIp,
  logAuthSecurityEvent,
  maskIp,
} from "@/lib/auth/rate-limit";

export async function GET() {
  const auth = await getAdminSession();
  if (!auth.session) {
    const cookieStore = await cookies();
    if (cookieStore.get(ADMIN_SESSION_COOKIE)?.value) {
      cookieStore.delete(ADMIN_SESSION_COOKIE);
    }
    if (cookieStore.get(ADMIN_PRESENCE_COOKIE)?.value) {
      cookieStore.delete(ADMIN_PRESENCE_COOKIE);
    }
    return NextResponse.json(
      { authenticated: false, reason: auth.reason, user: null },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  const { profile, lastActiveAt, expiresAt } = auth.session;
  return NextResponse.json(
    {
      authenticated: true,
      lastActiveAt,
      expiresAt,
      idleTimeoutSeconds: SESSION_IDLE_TIMEOUT_SECONDS,
      user: {
        fullName: profile.full_name,
        designation: profile.designation || getRoleLabelBn(profile.role),
        photoUrl: profile.photo_url ?? null,
        email: profile.email,
        emailVerified: Boolean(profile.email_verified),
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const adminAuth = await getAdminAuth();
  const db = getAdminFirestore();

  if (!adminAuth || !db) {
    return NextResponse.json(
      { error: "Firebase Admin SDK কনফিগার করা হয়নি।" },
      { status: 503 }
    );
  }

  const clientIp = getClientIp(request);
  const ipGate = await consumeEndpointRateLimit(
    db,
    "session_ip",
    clientIp,
    LOGIN_MAX_IP_ATTEMPTS,
    LOGIN_WINDOW_MS
  );
  if (!ipGate.allowed) {
    return NextResponse.json(
      {
        error: `অনেকবার অনুরোধ করা হয়েছে। ${ipGate.retryAfterSeconds} সেকেন্ড পর চেষ্টা করুন।`,
        retryAfterSeconds: ipGate.retryAfterSeconds,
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

  let body: { idToken?: string } = {};
  try {
    body = (await request.json()) as { idToken?: string };
  } catch {
    return NextResponse.json({ error: "অবৈধ অনুরোধ।" }, { status: 400 });
  }

  const idToken = body.idToken?.trim();
  if (!idToken) {
    return NextResponse.json({ error: "টোকেন পাওয়া যায়নি।" }, { status: 400 });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken, true);
    const uid = decoded.uid;
    const email = (decoded.email ?? "").toLowerCase();

    const profileRef = db.collection("admin_profiles").doc(uid);
    const profileSnap = await profileRef.get();
    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    if (!profileSnap.exists) {
      const bootstrapEmail = (process.env.ADMIN_BOOTSTRAP_EMAIL ?? "")
        .trim()
        .toLowerCase();
      const existingSnap = await db.collection("admin_profiles").limit(1).get();

      if (existingSnap.empty && bootstrapEmail && email === bootstrapEmail) {
        await profileRef.set({
          full_name: decoded.name || "সুপার এডমিন",
          email,
          role: "super_admin",
          designation: "সুপার এডমিন",
          session_version: 1,
          last_active_at: now,
          last_login_at: nowIso,
          last_login_ip: maskIp(clientIp),
          is_active: true,
          created_at: nowIso,
          updated_at: nowIso,
        });
      } else {
        return NextResponse.json(
          {
            error:
              "এই অ্যাকাউন্টটি অনুমোদিত এডমিন তালিকায় (admin_profiles) যুক্ত নেই।",
          },
          { status: 403 }
        );
      }
    } else {
      const data = profileSnap.data();
      if (!data?.is_active) {
        return NextResponse.json(
          { error: "আপনার এডমিন অ্যাকাউন্টটি সাময়িকভাবে নিষ্ক্রিয় করা হয়েছে।" },
          { status: 403 }
        );
      }
      await profileRef
        .update({
          last_active_at: now,
          last_login_at: nowIso,
          last_login_ip: maskIp(clientIp),
        })
        .catch(() => {});
    }

    const sessionCookie = await adminAuth.createSessionCookie(idToken, {
      expiresIn: SESSION_ABSOLUTE_TTL_MS,
    });

    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");

    const cookieStore = await cookies();
    cookieStore.set(ADMIN_SESSION_COOKIE, sessionCookie, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
    });
    cookieStore.set(ADMIN_PRESENCE_COOKIE, "1", {
      httpOnly: false,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "সেশন যাচাইকরণ ব্যর্থ হয়েছে।";
    return NextResponse.json({ error: msg }, { status: 401 });
  }
}

export async function DELETE(request: Request) {
  const auth = await getAdminSession();
  const db = getAdminFirestore();

  if (auth.session && db) {
    const nextSv = Number(auth.session.profile.session_version ?? 1) + 1;
    await db
      .collection("admin_profiles")
      .doc(auth.session.userId)
      .update({
        session_version: nextSv,
        last_active_at: 0,
        updated_at: new Date().toISOString(),
      })
      .catch(() => {});

    await logAuthSecurityEvent(db, {
      type: "sessions_revoked",
      identifier_hint:
        auth.session.profile.username || auth.session.profile.email,
      ip_masked: maskIp(getClientIp(request)),
    });
  }

  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
  cookieStore.delete(ADMIN_PRESENCE_COOKIE);
  return NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  );
}
