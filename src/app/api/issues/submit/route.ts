import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import {
  CITIZEN_ISSUE_CATEGORIES,
  ISSUE_WARD_OPTIONS,
} from "@/lib/issues/constants";
import {
  consumeRateLimit,
  getClientIpFromRequest,
} from "@/lib/membership/security";
import { normalizeBangladeshMobile } from "@/lib/membership/validation";

const VALID_WARDS = new Set<string>(ISSUE_WARD_OPTIONS.map((w) => w.value));
const VALID_CATEGORIES = new Set<string>(CITIZEN_ISSUE_CATEGORIES);

function generateTrackingId(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i]! % chars.length];
  }
  return `BKL-IS-${code}`;
}

export async function POST(req: NextRequest) {
  if (!getFirebaseAdminConfig().isConfigured) {
    return NextResponse.json(
      { success: false, message: "ডাটাবেস সংযোগ কনফিগার করা হয়নি।" },
      { status: 503 }
    );
  }
  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(
      { success: false, message: "সার্ভার সংযোগ পাওয়া যায়নি।" },
      { status: 503 }
    );
  }

  const clientIp = getClientIpFromRequest(req);
  const rl = await consumeRateLimit(db, "issue_submit", clientIp, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: "অতিরিক্ত অভিযোগ জমার কারণে কিছুক্ষণ পর আবার চেষ্টা করুন।",
      },
      { status: 429 }
    );
  }

  let body: {
    ward?: unknown;
    category?: unknown;
    title?: unknown;
    area_name?: unknown;
    description?: unknown;
    before_photo_url?: unknown;
    reporter_name?: unknown;
    reporter_phone?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { success: false, message: "অবৈধ অনুরোধ ফরম্যাট।" },
      { status: 400 }
    );
  }

  const ward = typeof body.ward === "string" ? body.ward.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 140) : "";
  const areaName =
    typeof body.area_name === "string" ? body.area_name.trim().slice(0, 120) : "";
  const description =
    typeof body.description === "string" ? body.description.trim().slice(0, 2000) : "";
  const reporterName =
    typeof body.reporter_name === "string"
      ? body.reporter_name.trim().slice(0, 100) || null
      : null;
  const rawPhone =
    typeof body.reporter_phone === "string" ? body.reporter_phone.trim() : "";
  const reporterPhone = rawPhone ? normalizeBangladeshMobile(rawPhone) : null;

  const rawPhoto =
    typeof body.before_photo_url === "string" ? body.before_photo_url.trim() : "";
  const beforePhotoUrl =
    rawPhoto && rawPhoto.startsWith("https://res.cloudinary.com/")
      ? rawPhoto.slice(0, 500)
      : null;

  if (!VALID_WARDS.has(ward)) {
    return NextResponse.json(
      { success: false, message: "অনুগ্রহ করে সঠিক ওয়ার্ড (১৭, ১৮, ১৯ বা ৩৫) নির্বাচন করুন।" },
      { status: 400 }
    );
  }
  if (!VALID_CATEGORIES.has(category)) {
    return NextResponse.json(
      { success: false, message: "অনুগ্রহ করে সমস্যার ধরন নির্বাচন করুন।" },
      { status: 400 }
    );
  }
  if (title.length < 5) {
    return NextResponse.json(
      { success: false, message: "সমস্যার সংক্ষিপ্ত শিরোনাম লিখুন (কমপক্ষে ৫ অক্ষর)।" },
      { status: 400 }
    );
  }
  if (areaName.length < 2) {
    return NextResponse.json(
      { success: false, message: "এলাকা বা সড়কের নাম লিখুন।" },
      { status: 400 }
    );
  }
  if (description.length < 10) {
    return NextResponse.json(
      { success: false, message: "সমস্যার বিস্তারিত বিবরণ লিখুন (কমপক্ষে ১০ অক্ষর)।" },
      { status: 400 }
    );
  }
  if (rawPhone && !reporterPhone) {
    return NextResponse.json(
      { success: false, message: "সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (অথবা খালি রাখুন)।" },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const trackingId = generateTrackingId();

  try {
    await db.collection("citizen_issues").add({
      tracking_id: trackingId,
      ward,
      category,
      title,
      area_name: areaName,
      description,
      before_photo_url: beforePhotoUrl,
      after_photo_url: null,
      status: "received",
      is_public: false, // Always moderated before public display
      resolution_note: null,
      admin_note: null,
      reporter_name: reporterName,
      reporter_phone: reporterPhone,
      created_at: now,
      updated_at: now,
      resolved_at: null,
    });

    return NextResponse.json({
      success: true,
      tracking_id: trackingId,
      message:
        "আপনার নাগরিক অভিযোগটি গৃহীত হয়েছে। যাচাই-বাছাই শেষে সমাধান উদ্যোগ সহ পাবলিক বোর্ডে প্রকাশ করা হবে।",
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "অভিযোগ জমা দেওয়া যায়নি। পরে আবার চেষ্টা করুন।" },
      { status: 500 }
    );
  }
}
