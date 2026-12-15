import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  ADMIN_PRESENCE_COOKIE,
  ADMIN_SESSION_COOKIE,
  getFirebaseClientConfig,
} from "@/lib/firebase/config";
import {
  FIVE_DAYS_SECONDS,
  createSignedSessionToken,
  encryptAdminPassword,
  verifyPassword,
} from "@/lib/auth/session";
import type { AdminProfile } from "@/types/database";

export async function POST(request: Request) {
  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(
      { error: "Firebase Firestore কনফিগার করা হয়নি।" },
      { status: 503 }
    );
  }

  let body: { identifier?: string; password?: string } = {};
  try {
    body = (await request.json()) as { identifier?: string; password?: string };
  } catch {
    return NextResponse.json({ error: "অবৈধ অনুরোধ।" }, { status: 400 });
  }

  const identifier = (body.identifier ?? "").trim();
  const password = body.password ?? "";

  if (!identifier || !password) {
    return NextResponse.json(
      { error: "ইউজারনেম এবং পাসওয়ার্ড উভয়ই প্রদান করুন।" },
      { status: 400 }
    );
  }

  try {
    const isEmail = identifier.includes("@");
    const profilesCol = db.collection("admin_profiles");

    const snap = isEmail
      ? await profilesCol
          .where("email", "==", identifier.toLowerCase())
          .limit(5)
          .get()
      : await profilesCol.where("username", "==", identifier).limit(5).get();

    // Enforce strict exact case-sensitive match for username
    const matchedDoc = snap.docs.find((doc) => {
      const data = doc.data() as AdminProfile & { password_hash?: string };
      if (isEmail) {
        return (data.email ?? "").toLowerCase() === identifier.toLowerCase();
      }
      return data.username === identifier;
    });

    if (!matchedDoc) {
      return NextResponse.json(
        { error: "ইউজারনেম অথবা পাসওয়ার্ড সঠিক নয় (বড়/ছোট অক্ষর মিলিয়ে লিখুন)।" },
        { status: 401 }
      );
    }

    const profileData = matchedDoc.data() as Omit<AdminProfile, "id"> & {
      password_hash?: string;
      password_encrypted?: string;
      session_version?: number;
    };

    if (!profileData.is_active) {
      return NextResponse.json(
        { error: "আপনার এডমিন অ্যাকাউন্টটি সাময়িকভাবে নিষ্ক্রিয় করা হয়েছে।" },
        { status: 403 }
      );
    }

    let authenticated = false;

    // 1. Verify against scrypt password_hash stored in Firestore
    if (profileData.password_hash) {
      authenticated = verifyPassword(password, profileData.password_hash);
    }

    // 2. Fallback: if no password_hash on record, verify via Firebase Auth REST API
    if (!authenticated && !profileData.password_hash && profileData.email) {
      const apiKey = getFirebaseClientConfig().apiKey;
      if (apiKey) {
        const res = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: profileData.email,
              password,
              returnSecureToken: true,
            }),
          }
        );
        if (res.ok) {
          authenticated = true;
        }
      }
    }

    if (!authenticated) {
      return NextResponse.json(
        { error: "ইউজারনেম অথবা পাসওয়ার্ড সঠিক নয়।" },
        { status: 401 }
      );
    }

    // Backfill AES-256-GCM encrypted copy for legacy accounts cleanly on verified login
    if (!profileData.password_encrypted) {
      const encrypted = encryptAdminPassword(password);
      if (encrypted) {
        await matchedDoc.ref
          .update({ password_encrypted: encrypted })
          .catch(() => {});
      }
    }

    const sessionVersion = Number(profileData.session_version ?? 1);
    const token = createSignedSessionToken(
      matchedDoc.id,
      profileData.role,
      FIVE_DAYS_SECONDS * 1000,
      sessionVersion
    );
    if (!token) {
      return NextResponse.json(
        { error: "সেশন টোকেন তৈরি করা যায়নি।" },
        { status: 500 }
      );
    }

    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");

    const cookieStore = await cookies();
    cookieStore.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: FIVE_DAYS_SECONDS,
    });
    cookieStore.set(ADMIN_PRESENCE_COOKIE, "1", {
      httpOnly: false,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: FIVE_DAYS_SECONDS,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "লগইন যাচাইকরণ ব্যর্থ হয়েছে।";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
