"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  canManageMembership,
  canViewSensitiveMembershipIdentity,
  isSuperAdmin,
  requireAdmin,
} from "@/lib/data/admin-auth";
import {
  resolvePendingRequestsForTarget,
  submitAuthorizationRequest,
} from "@/lib/data/authorization-requests";
import { decryptApplicantIdentity } from "@/lib/membership/security";
import {
  calculateAgeFromDob,
  MEMBERSHIP_STATUS_META,
} from "@/lib/membership/validation";
import {
  ecDobToIsoDate,
  ecOccupationToMembershipProfession,
  ecWardToMembershipWard,
  normalizeEcAreaName,
} from "@/lib/membership/voter-match";
import {
  getVoterSupabaseClient,
  getVoterSupabaseConfig,
  normalizeVoterNoInput,
  type VoterRecordRow,
} from "@/lib/supabase/voters";
import type {
  MembershipApplication,
  MembershipEcSyncBackup,
  MembershipStatus,
} from "@/types/database";

export interface MembershipActionResult {
  success: boolean;
  message: string;
  pendingAuthorization?: boolean;
}

const ALLOWED_STATUSES: ReadonlyArray<MembershipStatus> = [
  "pending",
  "under_review",
  "approved",
  "rejected",
];

function getErrorText(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export async function updateMembershipApplicationAction(input: {
  docId: string;
  status: MembershipStatus;
  adminNotes: string;
}): Promise<MembershipActionResult> {
  const session = await requireAdmin();
  if (!isSuperAdmin(session.profile)) {
    return {
      success: false,
      message:
        "সদস্যপদ আবেদন সম্পাদনা ও সিদ্ধান্ত গ্রহণের ক্ষমতা শুধুমাত্র সুপার এডমিনের।",
    };
  }

  if (!input.docId || !ALLOWED_STATUSES.includes(input.status)) {
    return { success: false, message: "অবৈধ আবেদন বা স্ট্যাটাস মান।" };
  }

  const db = getAdminFirestore();
  if (!db) {
    return { success: false, message: "ডাটাবেস সংযোগ পাওয়া যায়নি।" };
  }

  const cleanNotes = input.adminNotes.trim().slice(0, 1500) || null;
  const nowIso = new Date().toISOString();

  try {
    const docRef = db.collection("membership_applications").doc(input.docId);
    const snap = await docRef.get();
    if (!snap.exists) {
      return { success: false, message: "আবেদনটি খুঁজে পাওয়া যায়নি।" };
    }

    const prev = snap.data() as {
      application_id: string;
      status: MembershipStatus;
      admin_notes: string | null;
    };

    const statusChanged = prev.status !== input.status;
    const notesChanged = (prev.admin_notes ?? null) !== cleanNotes;

    if (!statusChanged && !notesChanged) {
      return { success: true, message: "কোনো পরিবর্তন সনাক্ত হয়নি।" };
    }

    await docRef.update({
      status: input.status,
      admin_notes: cleanNotes,
      reviewed_by_id: session.userId,
      reviewed_by_name: session.profile.full_name,
      reviewed_by_role: session.profile.role,
      reviewed_at: nowIso,
      updated_at: nowIso,
    });

    const action = statusChanged ? "status_updated" : "note_updated";
    const statusLabel = MEMBERSHIP_STATUS_META[input.status].labelBn;
    const prevLabel = MEMBERSHIP_STATUS_META[prev.status]?.labelBn ?? prev.status;
    const detailParts: string[] = [];
    if (statusChanged) {
      detailParts.push(`স্ট্যাটাস পরিবর্তন: ${prevLabel} → ${statusLabel}`);
    }
    if (notesChanged) {
      detailParts.push(
        cleanNotes
          ? `প্রশাসনিক নোট হালনাগাদ (${cleanNotes.slice(0, 60)}${cleanNotes.length > 60 ? "..." : ""})`
          : "প্রশাসনিক নোট মুছে ফেলা হয়েছে"
      );
    }

    await db.collection("membership_audit_logs").add({
      application_doc_id: input.docId,
      application_id: prev.application_id,
      action,
      from_status: prev.status,
      to_status: input.status,
      details: detailParts.join(" • "),
      actor_id: session.userId,
      actor_name: session.profile.full_name,
      actor_role: session.profile.role,
      created_at: nowIso,
    });

    updateTag("public-verify");
    updateTag("public-blood");
    updateTag("admin-badges");
    updateTag("admin-summary");
    revalidatePath("/verify");
    revalidatePath("/blood");
    revalidatePath("/admin/membership");
    revalidatePath("/admin/blood");
    revalidatePath("/admin");

    return {
      success: true,
      message: "আবেদনের স্ট্যাটাস ও প্রশাসনিক নোট সফলভাবে সংরক্ষণ করা হয়েছে।",
    };
  } catch (err) {
    return {
      success: false,
      message: `হালনাগাদ করতে সমস্যা হয়েছে: ${getErrorText(err, "ত্রুটি")}`,
    };
  }
}

export async function revealApplicantIdentityAction(docId: string): Promise<{
  success: boolean;
  message: string;
  identityType?: string;
  identityNumber?: string;
}> {
  const session = await requireAdmin();
  if (
    !canManageMembership(session.profile) ||
    !canViewSensitiveMembershipIdentity(session.profile)
  ) {
    return {
      success: false,
      message:
        "সংবেদনশীল এনআইডি/বিআরসি নম্বর দেখার অনুমতি শুধুমাত্র অনুমোদিত এডমিনদের জন্য সংরক্ষিত।",
    };
  }

  const db = getAdminFirestore();
  if (!db) {
    return { success: false, message: "ডাটাবেস সংযোগ পাওয়া যায়নি।" };
  }

  try {
    const snap = await db.collection("membership_applications").doc(docId).get();
    if (!snap.exists) {
      return { success: false, message: "আবেদন পাওয়া যায়নি।" };
    }

    const row = snap.data() as {
      application_id: string;
      identity_type?: string;
      identity_number_encrypted?: string | null;
    };

    if (!row.identity_number_encrypted) {
      return {
        success: false,
        message: "এই আবেদনে কোনো এনআইডি বা জন্ম নিবন্ধন নম্বর সংযুক্ত নেই।",
      };
    }

    const plain = decryptApplicantIdentity(row.identity_number_encrypted);
    if (!plain) {
      return {
        success: false,
        message: "সংরক্ষিত পরিচয়পত্র নম্বর ডিক্রিপ্ট করা যায়নি।",
      };
    }

    const nowIso = new Date().toISOString();
    await db.collection("membership_audit_logs").add({
      application_doc_id: docId,
      application_id: row.application_id,
      action: "identity_viewed",
      from_status: null,
      to_status: null,
      details: `অনুমোদিত এডমিন (${session.profile.full_name}) সংবেদনশীল ${row.identity_type?.toUpperCase() || "ID"} নম্বর যাচাইয়ের জন্য দেখেছেন`,
      actor_id: session.userId,
      actor_name: session.profile.full_name,
      actor_role: session.profile.role,
      created_at: nowIso,
    });

    updateTag("public-verify");
    revalidatePath("/verify");
    revalidatePath("/admin/membership");

    return {
      success: true,
      message: "যাচাইয়ের জন্য পরিচয়পত্র নম্বর লোড হয়েছে।",
      identityType: row.identity_type,
      identityNumber: plain,
    };
  } catch (err) {
    return {
      success: false,
      message: `তথ্য পড়তে ত্রুটি হয়েছে: ${getErrorText(err, "ত্রুটি")}`,
    };
  }
}

export async function logMembershipExportAction(input: {
  exportedCount: number;
  filterSummary: string;
}): Promise<void> {
  const session = await requireAdmin();
  if (!canManageMembership(session.profile)) return;

  const db = getAdminFirestore();
  if (!db) return;

  try {
    await db.collection("membership_audit_logs").add({
      application_doc_id: null,
      application_id: "BULK_EXPORT",
      action: "exported_csv",
      from_status: null,
      to_status: null,
      details: `${input.exportedCount}টি আবেদন CSV/Excel ফাইলে এক্সপোর্ট করা হয়েছে (${input.filterSummary})`,
      actor_id: session.userId,
      actor_name: session.profile.full_name,
      actor_role: session.profile.role,
      created_at: new Date().toISOString(),
    });
  } catch {
    // Non-blocking audit log error
  }
}

export async function deleteMembershipApplicationAction(
  docId: string
): Promise<MembershipActionResult> {
  const session = await requireAdmin();
  if (!canManageMembership(session.profile)) {
    return {
      success: false,
      message: "সদস্য আবেদন ব্যবস্থাপনার অনুমতি আপনার নেই।",
    };
  }

  const db = getAdminFirestore();
  if (!db) {
    return { success: false, message: "ডাটাবেস সংযোগ পাওয়া যায়নি।" };
  }

  const nowIso = new Date().toISOString();

  // Non-super-admin login user: keep delete option available, require Super Admin authorization
  if (!isSuperAdmin(session.profile)) {
    try {
      const appSnap = await db
        .collection("membership_applications")
        .doc(docId)
        .get();
      if (!appSnap.exists) {
        return { success: false, message: "আবেদনটি খুঁজে পাওয়া যায়নি।" };
      }
      const data = appSnap.data() as {
        application_id: string;
        full_name: string;
        status: MembershipStatus;
      };

      const queued = await submitAuthorizationRequest(db, session, {
        actionType: "delete_membership",
        moduleLabel: "সদস্যপদ আবেদন ব্যবস্থাপনা",
        actionLabel: "আবেদন স্থায়ীভাবে মুছে ফেলা",
        targetCollection: "membership_applications",
        targetId: docId,
        targetTitle: `${data.full_name} (${data.application_id})`,
      });

      await db.collection("membership_audit_logs").add({
        application_doc_id: docId,
        application_id: data.application_id,
        action: "note_updated",
        from_status: data.status,
        to_status: data.status,
        details: `${session.profile.full_name} আবেদনটি মুছে ফেলার জন্য সুপার এডমিনের অনুমোদন চেয়েছেন`,
        actor_id: session.userId,
        actor_name: session.profile.full_name,
        actor_role: session.profile.role,
        created_at: nowIso,
      });

      updateTag("public-verify");
      updateTag("admin-badges");
      revalidatePath("/verify");
    revalidatePath("/admin/membership");
      revalidatePath("/admin", "layout");
      revalidatePath("/admin");

      return {
        success: true,
        pendingAuthorization: true,
        message: queued.duplicate
          ? "এই আবেদনটি মুছে ফেলার অনুরোধ ইতিমধ্যেই সুপার এডমিনের অনুমোদনের অপেক্ষায় রয়েছে।"
          : "আবেদনটি সরাসরি মুছে ফেলা হয়নি — সুপার এডমিনের অনুমোদনের (Authorization) জন্য পাঠানো হয়েছে।",
      };
    } catch (err) {
      return {
        success: false,
        message: `অনুরোধ পাঠাতে সমস্যা হয়েছে: ${getErrorText(err, "ত্রুটি")}`,
      };
    }
  }

  try {
    const resolved = await resolvePendingRequestsForTarget(
      db,
      session,
      "membership_applications",
      docId
    );
    const reqName =
      resolved.originalRequestorName || session.profile.full_name;
    const reqDesignation =
      resolved.originalRequestorDesignation ||
      session.profile.designation ||
      "সুপার এডমিন";

    let deletedAppId = "";
    await db.runTransaction(async (tx) => {
      const appRef = db.collection("membership_applications").doc(docId);
      const snap = await tx.get(appRef);
      if (!snap.exists) {
        throw new Error("NOT_FOUND");
      }
      const data = snap.data() as {
        application_id: string;
        mobile_normalized?: string;
        status: MembershipStatus;
      };
      deletedAppId = data.application_id;

      // Soft-archive so Super Admin always retains the deleted application file & audit trail
      tx.update(appRef, {
        is_deleted: true,
        deleted_at: nowIso,
        deleted_by_id: session.userId,
        deleted_by_name: session.profile.full_name,
        delete_requested_by_name: reqName,
        delete_requested_by_designation: reqDesignation,
        status_before_delete: data.status,
        updated_at: nowIso,
      });
      if (data.mobile_normalized) {
        tx.delete(db.collection("membership_phones").doc(data.mobile_normalized));
      }

      const logRef = db.collection("membership_audit_logs").doc();
      tx.set(logRef, {
        application_doc_id: docId,
        application_id: data.application_id,
        action: "deleted",
        from_status: data.status,
        to_status: null,
        details: resolved.originalRequestorName
          ? `সুপার এডমিন (${session.profile.full_name})-এর অনুমোদনে আর্কাইভে স্থানান্তরিত হয়েছে (অনুরোধকারী: ${reqName})`
          : `সুপার এডমিন (${session.profile.full_name}) আবেদনটি আর্কাইভে (Deleted) স্থানান্তর করেছেন`,
        actor_id: session.userId,
        actor_name: session.profile.full_name,
        actor_role: session.profile.role,
        created_at: nowIso,
      });
    });

    updateTag("public-verify");
    updateTag("public-blood");
    updateTag("admin-badges");
    updateTag("admin-summary");
    revalidatePath("/verify");
    revalidatePath("/blood");
    revalidatePath("/admin/membership");
    revalidatePath("/admin/blood");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");

    return {
      success: true,
      message: `আবেদন (${deletedAppId}) ডিলিটকৃত আর্কাইভে সংরক্ষিত হয়েছে।`,
    };
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { success: false, message: "আবেদনটি খুঁজে পাওয়া যায়নি।" };
    }
    return {
      success: false,
      message: `মুছে ফেলতে সমস্যা হয়েছে: ${getErrorText(err, "ত্রুটি")}`,
    };
  }
}

export async function restoreMembershipApplicationAction(
  docId: string
): Promise<MembershipActionResult> {
  const session = await requireAdmin();
  if (!isSuperAdmin(session.profile)) {
    return {
      success: false,
      message: "শুধুমাত্র সুপার এডমিন ডিলিটকৃত আবেদন পুনরুদ্ধার করতে পারবেন।",
    };
  }

  const db = getAdminFirestore();
  if (!db) {
    return { success: false, message: "ডাটাবেস সংযোগ পাওয়া যায়নি।" };
  }

  const nowIso = new Date().toISOString();
  try {
    let restoredId = "";
    await db.runTransaction(async (tx) => {
      const appRef = db.collection("membership_applications").doc(docId);
      const snap = await tx.get(appRef);
      if (!snap.exists) throw new Error("NOT_FOUND");
      const data = snap.data() as {
        application_id: string;
        mobile_normalized?: string;
        status: MembershipStatus;
        status_before_delete?: MembershipStatus | null;
      };
      restoredId = data.application_id;

      if (data.mobile_normalized) {
        const phoneRef = db
          .collection("membership_phones")
          .doc(data.mobile_normalized);
        const phoneSnap = await tx.get(phoneRef);
        if (phoneSnap.exists && phoneSnap.data()?.application_doc_id !== docId) {
          throw new Error("PHONE_TAKEN");
        }
        tx.set(phoneRef, {
          application_doc_id: docId,
          application_id: data.application_id,
          created_at: nowIso,
        });
      }

      tx.update(appRef, {
        is_deleted: false,
        deleted_at: null,
        deleted_by_id: null,
        deleted_by_name: null,
        status: data.status_before_delete ?? data.status ?? "pending",
        updated_at: nowIso,
      });

      tx.set(db.collection("membership_audit_logs").doc(), {
        application_doc_id: docId,
        application_id: data.application_id,
        action: "restored",
        from_status: null,
        to_status: data.status_before_delete ?? data.status ?? "pending",
        details: `সুপার এডমিন (${session.profile.full_name}) আর্কাইভ থেকে আবেদনটি পুনরুদ্ধার করেছেন`,
        actor_id: session.userId,
        actor_name: session.profile.full_name,
        actor_role: session.profile.role,
        created_at: nowIso,
      });
    });

    updateTag("public-verify");
    updateTag("public-blood");
    updateTag("admin-badges");
    updateTag("admin-summary");
    revalidatePath("/verify");
    revalidatePath("/blood");
    revalidatePath("/admin/membership");
    revalidatePath("/admin/blood");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");

    return {
      success: true,
      message: `আবেদন (${restoredId}) সফলভাবে পুনরুদ্ধার করা হয়েছে।`,
    };
  } catch (err) {
    if (err instanceof Error && err.message === "PHONE_TAKEN") {
      return {
        success: false,
        message:
          "এই মোবাইল নম্বর দিয়ে ইতিমধ্যে নতুন আবেদন জমা থাকায় পুনরুদ্ধার করা সম্ভব নয়।",
      };
    }
    return {
      success: false,
      message: `পুনরুদ্ধার করতে সমস্যা হয়েছে: ${getErrorText(err, "ত্রুটি")}`,
    };
  }
}

export async function applyVoterDetailsToMembershipAction(input: {
  docId: string;
  voterId?: number;
  voterNo?: string;
  fullNameEn?: string;
  alsoApprove?: boolean;
}): Promise<{
  success: boolean;
  message: string;
  updatedFields?: Partial<MembershipApplication>;
}> {
  const session = await requireAdmin();
  if (!isSuperAdmin(session.profile)) {
    return {
      success: false,
      message: "শুধুমাত্র সুপার এডমিন ভোটার তালিকা থেকে তথ্য যোগ করতে পারবেন।",
    };
  }

  if (!input.docId) {
    return { success: false, message: "আবেদন আইডি পাওয়া যায়নি।" };
  }

  if (!getVoterSupabaseConfig().isConfigured) {
    return { success: false, message: "Supabase ভোটার ডাটাবেস সংযুক্ত হয়নি।" };
  }
  const supabase = getVoterSupabaseClient();
  const db = getAdminFirestore();
  if (!supabase || !db) {
    return { success: false, message: "ডাটাবেস সংযোগ উপলব্ধ নয়।" };
  }

  const cleanVoterNo = input.voterNo ? normalizeVoterNoInput(input.voterNo) : "";
  if (!input.voterId && cleanVoterNo.length < 6) {
    return {
      success: false,
      message: "সঠিক ভোটার আইডি বা ভোটার নম্বর প্রদান করুন।",
    };
  }

  // Fetch authoritative EC voter record directly on server
  let voterQuery = supabase
    .from("voters")
    .select(
      "id,ward,area_no,area_name,gender,serial_no,voter_no,name_bn,father_bn,mother_bn,occupation_bn,dob,address_bn"
    );
  if (input.voterId) {
    voterQuery = voterQuery.eq("id", Number(input.voterId));
  } else {
    voterQuery = voterQuery.eq("voter_no", cleanVoterNo);
  }
  const { data: voterRow, error: voterErr } = await voterQuery.maybeSingle();

  if (voterErr || !voterRow) {
    return {
      success: false,
      message: "নির্বাচন কমিশনের ভোটার ডাটাবেসে এই ভোটারকে পাওয়া যায়নি।",
    };
  }

  const voter = voterRow as VoterRecordRow;
  const appRef = db.collection("membership_applications").doc(input.docId);
  const appSnap = await appRef.get();
  if (!appSnap.exists) {
    return { success: false, message: "সদস্যপদ আবেদনটি খুঁজে পাওয়া যায়নি।" };
  }

  const existing = appSnap.data() as MembershipApplication;
  const isoDob = ecDobToIsoDate(voter.dob) || existing.date_of_birth;
  const computedAge =
    (isoDob ? calculateAgeFromDob(isoDob) : null) ?? existing.age_at_submission;
  const mappedWard = ecWardToMembershipWard(voter.ward) ?? existing.ward;
  const cleanArea = normalizeEcAreaName(voter.area_name) || existing.area_name;
  const cleanAddress = (voter.address_bn ?? "").trim() || existing.present_address;
  const mappedProfession = voter.occupation_bn
    ? ecOccupationToMembershipProfession(voter.occupation_bn)
    : existing.profession;

  const cleanEnglishName =
    typeof input.fullNameEn === "string"
      ? input.fullNameEn.trim().slice(0, 100) || null
      : existing.full_name_en ?? null;

  const nowIso = new Date().toISOString();
  const nextStatus: MembershipStatus = input.alsoApprove
    ? "approved"
    : existing.status;

  // Preserve original applicant details before overwriting so Super Admin can always 1-click rollback
  const backupSnapshot: MembershipEcSyncBackup = existing.ec_sync_backup ?? {
    full_name: existing.full_name,
    full_name_en: existing.full_name_en ?? null,
    father_name: existing.father_name ?? null,
    mother_name: existing.mother_name ?? null,
    date_of_birth: existing.date_of_birth,
    age_at_submission: existing.age_at_submission,
    ward: existing.ward,
    area_name: existing.area_name,
    present_address: existing.present_address,
    profession: existing.profession,
    status: existing.status,
    reviewed_by_id: existing.reviewed_by_id ?? null,
    reviewed_by_name: existing.reviewed_by_name ?? null,
    reviewed_by_role: existing.reviewed_by_role ?? null,
    reviewed_at: existing.reviewed_at ?? null,
    saved_at: nowIso,
    saved_by: session.profile.full_name,
  };

  const patch: Partial<MembershipApplication> = {
    full_name: voter.name_bn.trim(),
    full_name_en: cleanEnglishName,
    father_name: voter.father_bn?.trim() || existing.father_name,
    mother_name: voter.mother_bn?.trim() || existing.mother_name,
    date_of_birth: isoDob,
    age_at_submission: computedAge,
    ward: mappedWard,
    area_name: cleanArea,
    present_address: cleanAddress,
    profession: mappedProfession,
    ec_verified: true,
    ec_voter_no: voter.voter_no,
    ec_voter_id: voter.id,
    ec_verified_at: nowIso,
    ec_verified_by: session.profile.full_name,
    ec_sync_backup: backupSnapshot,
    status: nextStatus,
    ...(input.alsoApprove
      ? {
          reviewed_by_id: session.userId,
          reviewed_by_name: session.profile.full_name,
          reviewed_by_role: session.profile.role,
          reviewed_at: nowIso,
        }
      : {}),
    updated_at: nowIso,
  };

  try {
    await appRef.update(patch);

    await db.collection("membership_audit_logs").add({
      application_doc_id: input.docId,
      application_id: existing.application_id,
      action: input.alsoApprove ? "status_updated" : "ec_synced",
      from_status: existing.status,
      to_status: nextStatus,
      details: `ইসি ভোটার তালিকা (নং: ${voter.voter_no}) থেকে সদস্যের নাম, পিতা, মাতা, জন্মতারিখ ও ঠিকানা অটো-আপডেট করা হয়েছে${
        cleanEnglishName ? ` • ইংরেজি নাম: ${cleanEnglishName}` : ""
      }${input.alsoApprove ? " এবং অনুমোদিত হয়েছে" : ""}`,
      actor_id: session.userId,
      actor_name: session.profile.full_name,
      actor_role: session.profile.role,
      created_at: nowIso,
    });

    updateTag("public-verify");
    updateTag("public-blood");
    updateTag("admin-badges");
    updateTag("admin-summary");
    revalidatePath("/verify");
    revalidatePath("/blood");
    revalidatePath("/admin/membership");
    revalidatePath("/admin/blood");
    revalidatePath(`/admin/membership-print/${input.docId}`);
    revalidatePath("/admin");

    return {
      success: true,
      message: input.alsoApprove
        ? `ইসি ভোটার তথ্য (নং: ${voter.voter_no}) যুক্ত করে সদস্যপদ অনুমোদন করা হয়েছে!`
        : `ইসি ভোটার তালিকা (নং: ${voter.voter_no}) থেকে সঠিক তথ্য সফলভাবে হালনাগাদ হয়েছে।`,
      updatedFields: patch,
    };
  } catch (err) {
    return {
      success: false,
      message: `তথ্য সংরক্ষণ করতে সমস্যা হয়েছে: ${getErrorText(err, "ত্রুটি")}`,
    };
  }
}

export async function rollbackVoterSyncAction(docId: string): Promise<{
  success: boolean;
  message: string;
  restoredFields?: Partial<MembershipApplication>;
}> {
  const session = await requireAdmin();
  if (!isSuperAdmin(session.profile)) {
    return {
      success: false,
      message: "শুধুমাত্র সুপার এডমিন ভোটার তথ্য রোলব্যাক করতে পারবেন।",
    };
  }

  if (!docId) {
    return { success: false, message: "আবেদন আইডি পাওয়া যায়নি।" };
  }

  const db = getAdminFirestore();
  if (!db) {
    return { success: false, message: "ডাটাবেস সংযোগ উপলব্ধ নয়।" };
  }

  try {
    const appRef = db.collection("membership_applications").doc(docId);
    const snap = await appRef.get();
    if (!snap.exists) {
      return { success: false, message: "আবেদনটি খুঁজে পাওয়া যায়নি।" };
    }

    const existing = snap.data() as MembershipApplication;
    const backup = existing.ec_sync_backup;
    if (!backup) {
      return {
        success: false,
        message: "রোলব্যাক করার মতো পূর্বের সংরক্ষিত তথ্য পাওয়া যায়নি।",
      };
    }

    const nowIso = new Date().toISOString();
    const restorePatch: Partial<MembershipApplication> = {
      full_name: backup.full_name,
      full_name_en: backup.full_name_en ?? null,
      father_name: backup.father_name ?? null,
      mother_name: backup.mother_name ?? null,
      date_of_birth: backup.date_of_birth,
      age_at_submission: backup.age_at_submission,
      ward: backup.ward,
      area_name: backup.area_name,
      present_address: backup.present_address,
      profession: backup.profession,
      status: backup.status,
      reviewed_by_id: backup.reviewed_by_id ?? null,
      reviewed_by_name: backup.reviewed_by_name ?? null,
      reviewed_by_role: backup.reviewed_by_role ?? null,
      reviewed_at: backup.reviewed_at ?? null,
      ec_verified: false,
      ec_voter_no: null,
      ec_voter_id: null,
      ec_verified_at: null,
      ec_verified_by: null,
      ec_sync_backup: null,
      updated_at: nowIso,
    };

    await appRef.update(restorePatch);

    await db.collection("membership_audit_logs").add({
      application_doc_id: docId,
      application_id: existing.application_id,
      action: "ec_rollback",
      from_status: existing.status,
      to_status: backup.status,
      details: `ইসি ভোটার তথ্য সিঙ্ক রোলব্যাক করে আবেদনকারীর পূর্বের তথ্য ফিরিয়ে আনা হয়েছে (পূর্বের ভোটার নং: ${existing.ec_voter_no || "—"})`,
      actor_id: session.userId,
      actor_name: session.profile.full_name,
      actor_role: session.profile.role,
      created_at: nowIso,
    });

    updateTag("public-verify");
    updateTag("public-blood");
    updateTag("admin-badges");
    updateTag("admin-summary");
    revalidatePath("/verify");
    revalidatePath("/blood");
    revalidatePath("/admin/membership");
    revalidatePath("/admin/blood");
    revalidatePath(`/admin/membership-print/${docId}`);
    revalidatePath("/admin");

    return {
      success: true,
      message: "রোলব্যাক সম্পন্ন! আবেদনকারীর পূর্বের সকল তথ্য ফিরিয়ে আনা হয়েছে।",
      restoredFields: restorePatch,
    };
  } catch (err) {
    return {
      success: false,
      message: `রোলব্যাক করতে সমস্যা হয়েছে: ${getErrorText(err, "ত্রুটি")}`,
    };
  }
}
