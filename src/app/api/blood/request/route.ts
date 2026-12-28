import crypto from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import {
  validateBloodGroup,
  validateBloodWard,
} from "@/lib/blood/constants";
import { countMatchingEligibleDonors } from "@/lib/data/blood-queries";
import {
  consumeRateLimit,
  getClientIpFromRequest,
} from "@/lib/membership/security";
import { normalizeBangladeshMobile } from "@/lib/membership/validation";
import type { BloodRequestUrgency } from "@/types/database";

function generateBloodTrackingId(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i]! % chars.length];
  }
  return `BKL-BL-${code}`;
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
  const rl = await consumeRateLimit(
    db,
    "blood_request_submit",
    clientIp,
    5,
    15 * 60 * 1000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: "অতিরিক্ত অনুরোধের কারণে কিছুক্ষণ পর আবার চেষ্টা করুন।",
      },
      { status: 429 }
    );
  }

  let body: {
    blood_group?: unknown;
    bags_needed?: unknown;
    urgency?: unknown;
    patient_issue?: unknown;
    hospital_name?: unknown;
    ward?: unknown;
    area_name?: unknown;
    contact_name?: unknown;
    contact_mobile?: unknown;
    website_url?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { success: false, message: "অবৈধ অনুরোধ ফরম্যাট।" },
      { status: 400 }
    );
  }

  if (typeof body.website_url === "string" && body.website_url.trim().length > 0) {
    return NextResponse.json({
      success: true,
      tracking_id: "BKL-BL-000000",
      message: "আবেদন গৃহীত হয়েছে।",
    });
  }

  const bloodGroup = validateBloodGroup(body.blood_group);
  const bagsRaw = Number(body.bags_needed ?? 1);
  const bagsNeeded = Number.isFinite(bagsRaw)
    ? Math.min(10, Math.max(1, Math.round(bagsRaw)))
    : 1;
  const urgencyRaw = typeof body.urgency === "string" ? body.urgency.trim() : "";
  const urgency: BloodRequestUrgency =
    urgencyRaw === "critical" || urgencyRaw === "scheduled"
      ? urgencyRaw
      : "urgent";

  const patientIssue =
    typeof body.patient_issue === "string"
      ? body.patient_issue.trim().slice(0, 300)
      : "";
  const hospitalName =
    typeof body.hospital_name === "string"
      ? body.hospital_name.trim().slice(0, 160)
      : "";
  const ward = validateBloodWard(body.ward);
  const areaName =
    typeof body.area_name === "string" ? body.area_name.trim().slice(0, 120) : "";
  const contactName =
    typeof body.contact_name === "string"
      ? body.contact_name.trim().slice(0, 120)
      : "";
  const contactMobileNorm =
    typeof body.contact_mobile === "string"
      ? normalizeBangladeshMobile(body.contact_mobile.trim())
      : null;

  if (!bloodGroup) {
    return NextResponse.json(
      { success: false, message: "প্রয়োজনীয় রক্তের গ্রুপ নির্বাচন করুন।" },
      { status: 400 }
    );
  }
  if (hospitalName.length < 2) {
    return NextResponse.json(
      { success: false, message: "হাসপাতালের নাম বা স্থান লিখুন।" },
      { status: 400 }
    );
  }
  if (!ward) {
    return NextResponse.json(
      { success: false, message: "ওয়ার্ড ১৭, ১৮, ১৯ অথবা ৩৫ নির্বাচন করুন।" },
      { status: 400 }
    );
  }
  if (areaName.length < 2) {
    return NextResponse.json(
      { success: false, message: "রোগীর অবস্থান / এলাকা লিখুন।" },
      { status: 400 }
    );
  }
  if (patientIssue.length < 3) {
    return NextResponse.json(
      { success: false, message: "রোগীর সমস্যা বা প্রয়োজনের কারণ সংক্ষেপে লিখুন।" },
      { status: 400 }
    );
  }
  if (contactName.length < 2) {
    return NextResponse.json(
      { success: false, message: "যোগাযোগকারীর নাম লিখুন।" },
      { status: 400 }
    );
  }
  if (!contactMobileNorm) {
    return NextResponse.json(
      {
        success: false,
        message: "সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন।",
      },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  const trackingId = generateBloodTrackingId();

  try {
    await db.collection("blood_requests").add({
      tracking_id: trackingId,
      blood_group: bloodGroup,
      bags_needed: bagsNeeded,
      urgency,
      patient_issue: patientIssue,
      hospital_name: hospitalName,
      ward,
      area_name: areaName,
      contact_name: contactName,
      contact_mobile: contactMobileNorm,
      contact_mobile_normalized: contactMobileNorm,
      status: "open",
      coordinator_note: null,
      handled_by_name: null,
      created_at: nowIso,
      updated_at: nowIso,
      fulfilled_at: null,
    });

    revalidateTag("public-blood", { expire: 0 });
    revalidatePath("/blood");
    revalidatePath("/admin/blood");
    revalidatePath("/admin", "layout");

    const matchingEligibleCount = await countMatchingEligibleDonors(
      db,
      bloodGroup
    );

    return NextResponse.json(
      {
        success: true,
        tracking_id: trackingId,
        blood_group: bloodGroup,
        matchingEligibleCount,
        message:
          "জরুরি রক্তের আবেদন গৃহীত হয়েছে। আমাদের সমন্বয়ক দ্রুত ডোনারদের সাথে যোগাযোগ করবেন।",
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "আবেদন জমা দেওয়া যায়নি। পরে আবার চেষ্টা করুন।",
      },
      { status: 500 }
    );
  }
}
