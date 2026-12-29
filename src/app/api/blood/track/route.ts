import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import { BLOOD_REQUEST_STATUS_META } from "@/lib/blood/constants";
import {
  consumeRateLimit,
  getClientIpFromRequest,
} from "@/lib/membership/security";
import { normalizeBangladeshMobile } from "@/lib/membership/validation";
import type { BloodRequestStatus } from "@/types/database";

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

  let body: { id?: unknown; trackingId?: unknown; mobile?: unknown };
  try {
    body = (await req.json()) as {
      id?: unknown;
      trackingId?: unknown;
      mobile?: unknown;
    };
  } catch {
    return NextResponse.json(
      { success: false, message: "অবৈধ অনুরোধ।" },
      { status: 400 }
    );
  }

  const clientIp = getClientIpFromRequest(req);
  const rl = await consumeRateLimit(db, "blood_track", clientIp, 20, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, message: "অতিরিক্ত যাচাই অনুরোধ — কিছুক্ষণ পর চেষ্টা করুন।" },
      { status: 429 }
    );
  }

  const rawId =
    typeof body.id === "string"
      ? body.id
      : typeof body.trackingId === "string"
        ? body.trackingId
        : "";
  const trackingId = rawId.trim().toUpperCase();
  const mobile = normalizeBangladeshMobile(
    typeof body.mobile === "string" ? body.mobile.trim() : ""
  );

  if (!/^BKL-BL-[A-Z0-9]{6}$/.test(trackingId) || !mobile) {
    return NextResponse.json(
      {
        success: false,
        message: "সঠিক ট্র্যাকিং আইডি (BKL-BL-XXXXXX) ও ১১ সংখ্যার মোবাইল নম্বর দিন।",
      },
      { status: 400 }
    );
  }

  try {
    const snap = await db
      .collection("blood_requests")
      .where("tracking_id", "==", trackingId)
      .limit(1)
      .get();

    if (snap.empty) {
      return NextResponse.json(
        { success: false, message: "এই ট্র্যাকিং আইডিতে কোনো আবেদন পাওয়া যায়নি।" },
        { status: 404 }
      );
    }

    const row = snap.docs[0]!.data() as Record<string, unknown>;
    if (row.contact_mobile_normalized !== mobile) {
      return NextResponse.json(
        { success: false, message: "ট্র্যাকিং আইডি বা মোবাইল নম্বর মেলেনি।" },
        { status: 404 }
      );
    }

    const status = (typeof row.status === "string"
      ? row.status
      : "open") as BloodRequestStatus;
    const meta = BLOOD_REQUEST_STATUS_META[status] ?? BLOOD_REQUEST_STATUS_META.open;

    return NextResponse.json({
      success: true,
      request: {
        tracking_id: String(row.tracking_id ?? trackingId),
        blood_group: String(row.blood_group ?? ""),
        bags_needed: Number(row.bags_needed ?? 1),
        hospital_name: String(row.hospital_name ?? ""),
        status,
        status_label_bn: meta.labelBn,
        status_description_bn: meta.descriptionBn,
        coordinator_note:
          typeof row.coordinator_note === "string" ? row.coordinator_note : null,
        updated_at: String(row.updated_at ?? row.created_at ?? ""),
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "তথ্য যাচাই করা যায়নি। পরে চেষ্টা করুন।" },
      { status: 500 }
    );
  }
}
