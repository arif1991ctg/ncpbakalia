import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import {
  consumeRateLimit,
  getClientIpFromRequest,
} from "@/lib/membership/security";
import {
  normalizeApplicationId,
  normalizeBangladeshMobile,
} from "@/lib/membership/validation";
import type { MembershipStatus } from "@/types/database";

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

  let body: { applicationId?: unknown; mobile?: unknown };
  try {
    body = (await req.json()) as { applicationId?: unknown; mobile?: unknown };
  } catch {
    return NextResponse.json(
      { success: false, message: "অবৈধ অনুরোধ।" },
      { status: 400 }
    );
  }

  const clientIp = getClientIpFromRequest(req);
  const rl = await consumeRateLimit(db, "track", clientIp, 15, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: "অতিরিক্ত অনুসন্ধানের কারণে কিছুক্ষণ পর আবার চেষ্টা করুন।",
      },
      { status: 429 }
    );
  }

  const appId = normalizeApplicationId(
    typeof body.applicationId === "string" ? body.applicationId : ""
  );
  const mobile = normalizeBangladeshMobile(
    typeof body.mobile === "string" ? body.mobile : ""
  );

  if (!appId || !/^(?:NCP-\d{2}[A-Z0-9]{4,6}|NCP-BKL-\d{4}-[A-Z0-9]{4,10})$/.test(appId)) {
    return NextResponse.json(
      {
        success: false,
        message: "সঠিক আবেদন আইডি লিখুন (যেমন: NCP-264K9M)।",
      },
      { status: 400 }
    );
  }

  if (!mobile) {
    return NextResponse.json(
      {
        success: false,
        message: "আবেদনে ব্যবহৃত ১১ সংখ্যার সঠিক মোবাইল নম্বর লিখুন।",
      },
      { status: 400 }
    );
  }

  try {
    // Verify via normalized mobile lock doc + exact Application ID match
    const lockSnap = await db.collection("membership_phones").doc(mobile).get();
    if (!lockSnap.exists) {
      return NextResponse.json(
        {
          success: false,
          message: "প্রদত্ত আবেদন আইডি ও মোবাইল নম্বরের সাথে কোনো আবেদন মেলেনি।",
        },
        { status: 404 }
      );
    }

    const lockData = lockSnap.data() as {
      application_doc_id?: string;
      application_id?: string;
    };
    if (
      !lockData.application_doc_id ||
      normalizeApplicationId(lockData.application_id ?? "") !== appId
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "প্রদত্ত আবেদন আইডি ও মোবাইল নম্বরের সাথে কোনো আবেদন মেলেনি।",
        },
        { status: 404 }
      );
    }

    const appSnap = await db
      .collection("membership_applications")
      .doc(lockData.application_doc_id)
      .get();
    if (!appSnap.exists) {
      return NextResponse.json(
        {
          success: false,
          message: "আবেদনের তথ্য খুঁজে পাওয়া যায়নি।",
        },
        { status: 404 }
      );
    }

    const row = appSnap.data() as {
      application_id: string;
      full_name: string;
      ward: string;
      interested_in: string;
      photo_url?: string | null;
      status: MembershipStatus;
      created_at: string;
      updated_at: string;
      reviewed_at: string | null;
    };

    // Intentionally return ONLY non-sensitive public tracking summary fields;
    // photo_url is exposed ONLY for approved members so they can download their digital card.
    return NextResponse.json({
      success: true,
      application: {
        application_id: row.application_id,
        full_name: row.full_name,
        ward: row.ward,
        interested_in: row.interested_in,
        photo_url: row.status === "approved" ? (row.photo_url ?? null) : null,
        status: row.status,
        created_at: row.created_at,
        updated_at: row.updated_at,
        reviewed_at: row.reviewed_at ?? null,
      },
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "আবেদনের অবস্থা যাচাই করতে সমস্যা হয়েছে। পরে আবার চেষ্টা করুন।",
      },
      { status: 500 }
    );
  }
}
