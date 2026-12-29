"use server";

import { revalidatePath, updateTag } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { requireAdmin } from "@/lib/data/admin-auth";
import { canManageBloodNetwork } from "@/lib/data/blood-queries";
import type {
  BloodDonorSource,
  BloodDonorStatus,
  BloodRequestStatus,
} from "@/types/database";

export interface BloodActionResult {
  success: boolean;
  message: string;
}

function getDhakaTodayIso(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function revalidateBloodRoutes() {
  updateTag("public-blood");
  updateTag("admin-badges");
  revalidatePath("/blood");
  revalidatePath("/admin/blood");
  revalidatePath("/admin", "layout");
  revalidatePath("/admin");
}

export async function markDonorDonatedAction(input: {
  source: BloodDonorSource;
  docId: string;
  donatedDate?: string;
}): Promise<BloodActionResult> {
  const session = await requireAdmin();
  if (!canManageBloodNetwork(session.profile)) {
    return { success: false, message: "রক্তদাতা তথ্য হালনাগাদের অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "ডাটাবেস সংযোগ পাওয়া যায়নি।" };

  const cleanDate =
    input.donatedDate && /^\d{4}-\d{2}-\d{2}$/.test(input.donatedDate.trim())
      ? input.donatedDate.trim()
      : getDhakaTodayIso();
  const nowIso = new Date().toISOString();

  try {
    if (input.source === "volunteer") {
      await db
        .collection("blood_donors")
        .doc(input.docId)
        .update({
          last_donation_date: cleanDate,
          total_donations_recorded: FieldValue.increment(1),
          updated_at: nowIso,
        });
    } else {
      await db
        .collection("membership_applications")
        .doc(input.docId)
        .update({
          last_blood_donation_date: cleanDate,
          updated_at: nowIso,
        });
    }

    revalidateBloodRoutes();
    return {
      success: true,
      message: `রক্তদানের তারিখ (${cleanDate}) সংরক্ষিত — ডোনার ৯০ দিনের বিশ্রামে যুক্ত হয়েছেন।`,
    };
  } catch {
    return {
      success: false,
      message: "রক্তদানের তথ্য সংরক্ষণ করা যায়নি।",
    };
  }
}

export async function toggleBloodDonorStatusAction(input: {
  docId: string;
  status: BloodDonorStatus;
}): Promise<BloodActionResult> {
  const session = await requireAdmin();
  if (!canManageBloodNetwork(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "ডাটাবেস সংযোগ পাওয়া যায়নি।" };

  const nextStatus: BloodDonorStatus =
    input.status === "paused" ? "paused" : "active";

  try {
    await db
      .collection("blood_donors")
      .doc(input.docId)
      .update({
        status: nextStatus,
        updated_at: new Date().toISOString(),
      });

    revalidateBloodRoutes();
    return {
      success: true,
      message:
        nextStatus === "paused"
          ? "রক্তদাতা সাময়িকভাবে বিরতিতে রাখা হয়েছে।"
          : "রক্তদাতা পুনরায় সক্রিয় করা হয়েছে।",
    };
  } catch {
    return { success: false, message: "স্ট্যাটাস পরিবর্তন করা যায়নি।" };
  }
}

export async function updateBloodRequestAction(input: {
  id: string;
  status: BloodRequestStatus;
  coordinatorNote: string;
}): Promise<BloodActionResult> {
  const session = await requireAdmin();
  if (!canManageBloodNetwork(session.profile)) {
    return { success: false, message: "রক্তের আবেদন ব্যবস্থাপনার অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "ডাটাবেস সংযোগ পাওয়া যায়নি।" };

  const validStatus: BloodRequestStatus =
    input.status === "open" ||
    input.status === "coordinating" ||
    input.status === "fulfilled" ||
    input.status === "closed"
      ? input.status
      : "open";

  const nowIso = new Date().toISOString();

  try {
    await db
      .collection("blood_requests")
      .doc(input.id)
      .update({
        status: validStatus,
        coordinator_note:
          input.coordinatorNote.trim().slice(0, 600) || null,
        handled_by_name: session.profile.full_name,
        updated_at: nowIso,
        fulfilled_at: validStatus === "fulfilled" ? nowIso : null,
      });

    revalidateBloodRoutes();
    return {
      success: true,
      message: "জরুরি রক্তের আবেদনের অবস্থা হালনাগাদ হয়েছে।",
    };
  } catch {
    return { success: false, message: "আবেদন হালনাগাদ করা যায়নি।" };
  }
}
