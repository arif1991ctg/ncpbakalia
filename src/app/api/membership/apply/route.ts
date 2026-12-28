import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import {
  consumeRateLimit,
  encryptApplicantIdentity,
  generateApplicationId,
  getClientIpFromRequest,
  hashWithServerSecret,
  maskIdentityDigits,
} from "@/lib/membership/security";
import {
  validateMembershipApplicationInput,
  type RawMembershipFormInput,
} from "@/lib/membership/validation";

export async function POST(req: NextRequest) {
  if (!getFirebaseAdminConfig().isConfigured) {
    return NextResponse.json(
      {
        success: false,
        message: "সার্ভার ডাটাবেস কনফিগার করা হয়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।",
      },
      { status: 503 }
    );
  }

  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(
      {
        success: false,
        message: "ডাটাবেস সংযোগ পাওয়া যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।",
      },
      { status: 503 }
    );
  }

  let body: RawMembershipFormInput;
  try {
    body = (await req.json()) as RawMembershipFormInput;
  } catch {
    return NextResponse.json(
      { success: false, message: "অবৈধ অনুরোধ ফরম্যাট।" },
      { status: 400 }
    );
  }

  // Honeypot anti-spam trap (hidden field should remain empty for human users)
  if (typeof body.website_url === "string" && body.website_url.trim().length > 0) {
    return NextResponse.json(
      {
        success: false,
        message: "আপনার আবেদনটি গ্রহণ করা সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
      },
      { status: 400 }
    );
  }

  const clientIp = getClientIpFromRequest(req);
  const rl = await consumeRateLimit(db, "apply", clientIp, 6, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: `অতিরিক্ত চেষ্টার কারণে সাময়িকভাবে বিরতি দেওয়া হয়েছে। অনুগ্রহ করে ${Math.ceil(rl.retryAfterSec / 60)} মিনিট পর আবার চেষ্টা করুন।`,
      },
      { status: 429 }
    );
  }

  const validated = validateMembershipApplicationInput(body);
  if (!validated.valid) {
    return NextResponse.json(
      {
        success: false,
        message: validated.message,
        fieldErrors: validated.fieldErrors,
      },
      { status: validated.statusCode }
    );
  }

  const data = validated.data;
  const nowIso = new Date().toISOString();

  // Protect sensitive NID/BRC value with AES-256-GCM encryption + masked suffix only
  let encryptedIdentity: string | null = null;
  let identityMasked: string | null = null;
  let identityHash: string | null = null;

  if (data.identity_digits) {
    encryptedIdentity = encryptApplicantIdentity(data.identity_digits);
    if (!encryptedIdentity) {
      return NextResponse.json(
        {
          success: false,
          message:
            "সংবেদনশীল তথ্য এনক্রিপ্ট করতে সমস্যা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।",
        },
        { status: 500 }
      );
    }
    identityMasked = maskIdentityDigits(data.identity_digits);
    identityHash = hashWithServerSecret(
      `${data.identity_type}:${data.identity_digits}`,
      "id-integrity"
    );
  }

  try {
    const applicationId = generateApplicationId();
    const appDocRef = db.collection("membership_applications").doc();
    const phoneLockRef = db
      .collection("membership_phones")
      .doc(data.mobile_normalized);
    const auditRef = db.collection("membership_audit_logs").doc();

    await db.runTransaction(async (tx) => {
      const existingPhone = await tx.get(phoneLockRef);
      if (existingPhone.exists) {
        throw new Error("DUPLICATE_MOBILE");
      }

      tx.set(appDocRef, {
        application_id: applicationId,
        full_name: data.full_name,
        father_name: data.father_name,
        mother_name: data.mother_name,
        date_of_birth: data.date_of_birth,
        age_at_submission: data.age_at_submission,
        identity_type: data.identity_type,
        identity_masked: identityMasked,
        has_identity_number: Boolean(encryptedIdentity),
        identity_number_encrypted: encryptedIdentity,
        identity_hash: identityHash,
        photo_url: data.photo_url,
        mobile: data.mobile_raw,
        mobile_normalized: data.mobile_normalized,
        is_mobile_whatsapp: data.is_mobile_whatsapp,
        whatsapp_number: data.whatsapp_number,
        email: data.email,
        present_address: data.present_address,
        area_name: data.area_name,
        ward: data.ward,
        profession: data.profession,
        interested_in: data.interested_in,
        blood_group: data.blood_group,
        wants_to_donate_blood: data.wants_to_donate_blood,
        last_blood_donation_date: null,
        previous_involvement: data.previous_involvement,
        motivation: data.motivation,
        consent_accepted: true,
        consent_at: nowIso,
        status: "pending",
        admin_notes: null,
        reviewed_by_id: null,
        reviewed_by_name: null,
        reviewed_by_role: null,
        reviewed_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      });

      tx.set(phoneLockRef, {
        application_doc_id: appDocRef.id,
        application_id: applicationId,
        created_at: nowIso,
      });

      tx.set(auditRef, {
        application_doc_id: appDocRef.id,
        application_id: applicationId,
        action: "submitted",
        from_status: null,
        to_status: "pending",
        details: `অনলাইনে নতুন সদস্য আবেদন জমা হয়েছে (${data.ward})`,
        actor_id: "public_applicant",
        actor_name: data.full_name,
        actor_role: "applicant",
        created_at: nowIso,
      });
    });

    return NextResponse.json(
      {
        success: true,
        applicationId,
        fullName: data.full_name,
        ward: data.ward,
        submittedAt: nowIso,
        message:
          "আপনার আবেদনটি সফলভাবে জমা হয়েছে। যাচাই-বাছাই শেষে আপনাকে জানানো হবে।",
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error && err.message === "DUPLICATE_MOBILE") {
      return NextResponse.json(
        {
          success: false,
          message:
            "এই মোবাইল নম্বর দিয়ে ইতিপূর্বে একটি আবেদন জমা দেওয়া হয়েছে। আবেদনের বর্তমান অবস্থা জানতে 'আবেদন ট্র্যাক করুন' পাতা ব্যবহার করুন।",
          fieldErrors: {
            mobile: "এই মোবাইল নম্বর দিয়ে পূর্বে আবেদন করা হয়েছে।",
          },
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "আবেদন জমা দিতে সার্ভার ত্রুটি হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।",
      },
      { status: 500 }
    );
  }
}
