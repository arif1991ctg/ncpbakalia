import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import {
  isBloodDonorEligible,
  validateBloodGroup,
  validateBloodWard,
} from "@/lib/blood/constants";
import {
  consumeRateLimit,
  getClientIpFromRequest,
} from "@/lib/membership/security";
import { normalizeBangladeshMobile } from "@/lib/membership/validation";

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
    "blood_donor_register",
    clientIp,
    6,
    15 * 60 * 1000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: "অতিরিক্ত আবেদনের কারণে কিছুক্ষণ পর আবার চেষ্টা করুন।",
      },
      { status: 429 }
    );
  }

  let body: {
    full_name?: unknown;
    blood_group?: unknown;
    mobile?: unknown;
    ward?: unknown;
    area_name?: unknown;
    last_donation_date?: unknown;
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

  // Honeypot field
  if (typeof body.website_url === "string" && body.website_url.trim().length > 0) {
    return NextResponse.json({
      success: true,
      message: "রক্তদাতা হিসেবে নিবন্ধন সম্পন্ন হয়েছে।",
    });
  }

  const fullName =
    typeof body.full_name === "string" ? body.full_name.trim().slice(0, 120) : "";
  const bloodGroup = validateBloodGroup(body.blood_group);
  const rawMobile = typeof body.mobile === "string" ? body.mobile.trim() : "";
  const normalizedMobile = normalizeBangladeshMobile(rawMobile);
  const ward = validateBloodWard(body.ward);
  const areaName =
    typeof body.area_name === "string" ? body.area_name.trim().slice(0, 120) : "";
  const rawLastDate =
    typeof body.last_donation_date === "string"
      ? body.last_donation_date.trim().slice(0, 20)
      : "";

  if (fullName.length < 2) {
    return NextResponse.json(
      { success: false, message: "আপনার পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।" },
      { status: 400 }
    );
  }
  if (!bloodGroup) {
    return NextResponse.json(
      { success: false, message: "সঠিক রক্তের গ্রুপ নির্বাচন করুন।" },
      { status: 400 }
    );
  }
  if (!normalizedMobile) {
    return NextResponse.json(
      {
        success: false,
        message: "সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন।",
      },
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
      { success: false, message: "এলাকার নাম লিখুন।" },
      { status: 400 }
    );
  }

  let validatedLastDate: string | null = null;
  if (rawLastDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawLastDate)) {
      return NextResponse.json(
        { success: false, message: "সর্বশেষ রক্তদানের তারিখ সঠিক নয়।" },
        { status: 400 }
      );
    }
    const parsed = new Date(`${rawLastDate}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.getTime() > Date.now() + 86_400_000) {
      return NextResponse.json(
        {
          success: false,
          message: "সর্বশেষ রক্তদানের তারিখ ভবিষ্যতের হতে পারবে না।",
        },
        { status: 400 }
      );
    }
    validatedLastDate = rawLastDate;
  }

  const nowIso = new Date().toISOString();
  const docId = `donor_${normalizedMobile}`;
  const docRef = db.collection("blood_donors").doc(docId);

  try {
    const existing = await docRef.get();
    const existingCount = existing.exists
      ? Number(existing.data()?.total_donations_recorded ?? 0)
      : 0;

    await docRef.set(
      {
        full_name: fullName,
        blood_group: bloodGroup,
        mobile: normalizedMobile,
        mobile_normalized: normalizedMobile,
        ward,
        area_name: areaName,
        last_donation_date: validatedLastDate,
        total_donations_recorded: existingCount,
        status: "active",
        source_note: "public_blood_portal",
        updated_at: nowIso,
        created_at: existing.exists
          ? String(existing.data()?.created_at ?? nowIso)
          : nowIso,
      },
      { merge: true }
    );

    revalidateTag("public-blood", { expire: 0 });
    revalidatePath("/blood");
    revalidatePath("/admin/blood");

    const elig = isBloodDonorEligible(validatedLastDate);
    return NextResponse.json(
      {
        success: true,
        donorId: docId,
        eligibleNow: elig.eligible,
        daysRemaining: elig.daysRemaining,
        message: existing.exists
          ? "রক্তদাতার তথ্য সফলভাবে হালনাগাদ হয়েছে।"
          : "অভিনন্দন! আপনি এনসিপি বাকলিয়া জরুরি রক্তদান নেটওয়ার্কে যুক্ত হয়েছেন।",
      },
      { status: existing.exists ? 200 : 201 }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "নিবন্ধন সংরক্ষণ করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।",
      },
      { status: 500 }
    );
  }
}
