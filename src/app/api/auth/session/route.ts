import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminAuth, getAdminFirestore } from "@/lib/firebase/admin";
import { getAdminSession, getRoleLabelBn } from "@/lib/data/admin-auth";
import {
  ADMIN_PRESENCE_COOKIE,
  ADMIN_SESSION_COOKIE,
} from "@/lib/firebase/config";

const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;

export async function GET() {
  const auth = await getAdminSession();
  if (!auth.session) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  const { profile } = auth.session;
  return NextResponse.json(
    {
      authenticated: true,
      user: {
        fullName: profile.full_name,
        designation: profile.designation || getRoleLabelBn(profile.role),
        photoUrl: profile.photo_url ?? null,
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

    if (!profileSnap.exists) {
      // Optional first-time bootstrap when admin_profiles is empty and ADMIN_BOOTSTRAP_EMAIL matches
      const bootstrapEmail = (process.env.ADMIN_BOOTSTRAP_EMAIL ?? "")
        .trim()
        .toLowerCase();
      const existingSnap = await db.collection("admin_profiles").limit(1).get();

      if (existingSnap.empty && bootstrapEmail && email === bootstrapEmail) {
        const now = new Date().toISOString();
        await profileRef.set({
          full_name: decoded.name || "সুপার এডমিন",
          email,
          role: "super_admin",
          designation: "সুপার এডমিন",
          is_active: true,
          created_at: now,
          updated_at: now,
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
    }

    const sessionCookie = await adminAuth.createSessionCookie(idToken, {
      expiresIn: FIVE_DAYS_MS,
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
      maxAge: Math.floor(FIVE_DAYS_MS / 1000),
    });
    cookieStore.set(ADMIN_PRESENCE_COOKIE, "1", {
      httpOnly: false,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: Math.floor(FIVE_DAYS_MS / 1000),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "সেশন যাচাইকরণ ব্যর্থ হয়েছে।";
    return NextResponse.json({ error: msg }, { status: 401 });
  }
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
  cookieStore.delete(ADMIN_PRESENCE_COOKIE);
  return NextResponse.json({ ok: true });
}
