"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { requireAdmin, canAccessMessages, isSuperAdmin } from "@/lib/data/admin-auth";
import type { CitizenIssueStatus } from "@/lib/issues/constants";

export interface IssueActionResult {
  success: boolean;
  message: string;
}

export async function updateCitizenIssueAction(payload: {
  id: string;
  status: CitizenIssueStatus;
  is_public: boolean;
  resolution_note: string;
  after_photo_url: string;
  admin_note: string;
}): Promise<IssueActionResult> {
  const session = await requireAdmin();
  if (!canAccessMessages(session.profile) && !isSuperAdmin(session.profile)) {
    return { success: false, message: "নাগরিক সমস্যা ব্যবস্থাপনার অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const validStatus: CitizenIssueStatus =
    payload.status === "received" ||
    payload.status === "in_progress" ||
    payload.status === "resolved"
      ? payload.status
      : "received";

  const now = new Date().toISOString();
  const afterUrl = payload.after_photo_url.trim();

  try {
    await db
      .collection("citizen_issues")
      .doc(payload.id)
      .update({
        status: validStatus,
        is_public: Boolean(payload.is_public),
        resolution_note: payload.resolution_note.trim().slice(0, 1500) || null,
        after_photo_url: afterUrl.startsWith("https://") ? afterUrl.slice(0, 500) : null,
        admin_note: payload.admin_note.trim().slice(0, 1000) || null,
        updated_at: now,
        resolved_at: validStatus === "resolved" ? now : null,
      });

    updateTag("public-issues");
    revalidatePath("/");
    revalidatePath("/issues");
    revalidatePath("/admin/issues");
    revalidatePath("/sitemap.xml");
    return { success: true, message: "সমস্যার তথ্য সফলভাবে হালনাগাদ হয়েছে।" };
  } catch {
    return { success: false, message: "তথ্য হালনাগাদ করা যায়নি।" };
  }
}

export async function deleteCitizenIssueAction(id: string): Promise<IssueActionResult> {
  const session = await requireAdmin();
  if (!isSuperAdmin(session.profile)) {
    return {
      success: false,
      message: "শুধুমাত্র সুপার এডমিন অভিযোগ মুছে ফেলতে পারবেন।",
    };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    await db.collection("citizen_issues").doc(id).delete();
    updateTag("public-issues");
    revalidatePath("/");
    revalidatePath("/issues");
    revalidatePath("/admin/issues");
    return { success: true, message: "অভিযোগটি মুছে ফেলা হয়েছে।" };
  } catch {
    return { success: false, message: "মুছে ফেলা যায়নি।" };
  }
}
