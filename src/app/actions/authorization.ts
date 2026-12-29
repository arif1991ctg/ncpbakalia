"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { isSuperAdmin, requireAdmin } from "@/lib/data/admin-auth";
import type {
  AdminAuthorizationRequest,
  MembershipStatus,
} from "@/types/database";

const ALL_PUBLIC_TAGS = [
  "public-site",
  "public-hero",
  "public-ticker",
  "public-news",
  "public-members",
  "public-notices",
  "public-programs",
  "public-gallery",
  "public-stats",
  "public-verify",
] as const;

function invalidateAllPublic() {
  for (const tag of ALL_PUBLIC_TAGS) {
    updateTag(tag);
  }
  revalidatePath("/");
  revalidatePath("/about");
  revalidatePath("/committee");
  revalidatePath("/leaders");
  revalidatePath("/news");
  revalidatePath("/programs");
  revalidatePath("/notices");
  revalidatePath("/gallery");
  revalidatePath("/contact");
  revalidatePath("/verify");
}

function revalidateAllAdmin() {
  updateTag("admin-badges");
  updateTag("admin-summary");
  updateTag("admin-treasury");
  revalidatePath("/admin", "layout");
  revalidatePath("/admin");
  revalidatePath("/admin/membership");
  revalidatePath("/admin/members");
  revalidatePath("/admin/news");
  revalidatePath("/admin/notices");
  revalidatePath("/admin/ticker");
  revalidatePath("/admin/gallery");
  revalidatePath("/admin/hero");
  revalidatePath("/admin/settings");
  revalidatePath("/admin/messages");
}

export async function reviewAuthorizationRequestAction(
  requestId: string,
  decision: "approve" | "reject"
): Promise<{ success: boolean; message: string }> {
  const session = await requireAdmin();
  if (!isSuperAdmin(session.profile)) {
    return {
      success: false,
      message: "শুধুমাত্র সুপার এডমিন এই অনুরোধ অনুমোদন বা প্রত্যাখ্যান করতে পারেন।",
    };
  }

  const db = getAdminFirestore();
  if (!db) {
    return { success: false, message: "Firebase সংযুক্ত নয়।" };
  }

  const reqRef = db.collection("admin_authorization_requests").doc(requestId);
  const reqSnap = await reqRef.get();
  if (!reqSnap.exists) {
    return { success: false, message: "অনুরোধটি খুঁজে পাওয়া যায়নি।" };
  }

  const req = reqSnap.data() as Omit<AdminAuthorizationRequest, "id">;
  if (req.status !== "pending") {
    return {
      success: false,
      message: "এই অনুরোধটি ইতিমধ্যেই নিষ্পত্তি হয়েছে।",
    };
  }

  const now = new Date().toISOString();

  if (decision === "reject") {
    await reqRef.update({
      status: "rejected",
      reviewed_by_id: session.userId,
      reviewed_by_name: session.profile.full_name,
      reviewed_at: now,
    });

    if (req.action_type === "delete_membership" && req.target_id) {
      const appSnap = await db
        .collection("membership_applications")
        .doc(req.target_id)
        .get();
      const appData = appSnap.data() as { application_id?: string } | undefined;
      await db.collection("membership_audit_logs").add({
        application_doc_id: req.target_id,
        application_id: appData?.application_id ?? req.target_title,
        action: "note_updated",
        from_status: null,
        to_status: null,
        details: `সুপার এডমিন (${session.profile.full_name}) ডিলিট অনুরোধ প্রত্যাখ্যান করেছেন (${req.requested_by_name})`,
        actor_id: session.userId,
        actor_name: session.profile.full_name,
        actor_role: session.profile.role,
        created_at: now,
      });
    }

    revalidateAllAdmin();
    return {
      success: true,
      message: "অনুরোধটি প্রত্যাখ্যান করা হয়েছে (মূল তথ্যে কোনো পরিবর্তন হয়নি)।",
    };
  }

  // Approve & Execute
  try {
    const payload = req.payload_json
      ? (JSON.parse(req.payload_json) as Record<string, unknown>)
      : {};

    switch (req.action_type) {
      case "delete_membership": {
        if (!req.target_id) throw new Error("আবেদন আইডি পাওয়া যায়নি");
        await db.runTransaction(async (tx) => {
          const appRef = db
            .collection("membership_applications")
            .doc(req.target_id!);
          const appSnap = await tx.get(appRef);
          if (!appSnap.exists) return;
          const appData = appSnap.data() as {
            application_id: string;
            mobile_normalized?: string;
            status: MembershipStatus;
          };

          // Soft-archive so Super Admin retains the deleted application file & audit history
          tx.update(appRef, {
            is_deleted: true,
            deleted_at: now,
            deleted_by_id: session.userId,
            deleted_by_name: session.profile.full_name,
            delete_requested_by_name: req.requested_by_name,
            delete_requested_by_designation: req.requested_by_designation,
            status_before_delete: appData.status,
            updated_at: now,
          });
          if (appData.mobile_normalized) {
            tx.delete(
              db.collection("membership_phones").doc(appData.mobile_normalized)
            );
          }

          tx.set(db.collection("membership_audit_logs").doc(), {
            application_doc_id: req.target_id,
            application_id: appData.application_id,
            action: "deleted",
            from_status: appData.status,
            to_status: null,
            details: `সুপার এডমিন (${session.profile.full_name})-এর অনুমোদনে আর্কাইভে স্থানান্তরিত হয়েছে (ডিলিট অনুরোধকারী: ${req.requested_by_name} - ${req.requested_by_designation})`,
            actor_id: session.userId,
            actor_name: session.profile.full_name,
            actor_role: session.profile.role,
            created_at: now,
          });
        });
        break;
      }

      case "upsert_member": {
        const record = (payload.record ?? {}) as Record<string, unknown>;
        if (req.target_id) {
          await db
            .collection("committee_members")
            .doc(req.target_id)
            .update({ ...record, updated_at: now });
        } else {
          await db
            .collection("committee_members")
            .add({ ...record, created_at: now, updated_at: now });
        }
        break;
      }

      case "bulk_import_members": {
        const items = Array.isArray(payload.items)
          ? (payload.items as Array<Record<string, unknown>>)
          : [];
        const batch = db.batch();
        for (const item of items) {
          const ref = db.collection("committee_members").doc();
          batch.set(ref, { ...item, created_at: now, updated_at: now });
        }
        await batch.commit();
        break;
      }

      case "update_member_photo": {
        if (!req.target_id) throw new Error("সদস্য আইডি নেই");
        await db
          .collection("committee_members")
          .doc(req.target_id)
          .update({
            photo_url: payload.photo_url ?? null,
            updated_at: now,
          });
        break;
      }

      case "reorder_members": {
        const orderedIds = Array.isArray(payload.orderedIds)
          ? (payload.orderedIds as string[])
          : [];
        const batch = db.batch();
        orderedIds.forEach((id, idx) => {
          batch.update(db.collection("committee_members").doc(id), {
            display_order: idx + 1,
            updated_at: now,
          });
        });
        await batch.commit();
        break;
      }

      case "delete_member": {
        if (!req.target_id) throw new Error("সদস্য আইডি নেই");
        await db.collection("committee_members").doc(req.target_id).delete();
        break;
      }

      case "save_hero": {
        const record = (payload.record ?? {}) as Record<string, unknown>;
        const docId = req.target_id || "main";
        await db
          .collection("hero_settings")
          .doc(docId)
          .set({ ...record, updated_at: now }, { merge: true });
        break;
      }

      case "save_settings": {
        const record = (payload.record ?? {}) as Record<string, unknown>;
        await db
          .collection("site_settings")
          .doc("main")
          .set({ ...record, updated_at: now }, { merge: true });
        break;
      }

      case "delete_news":
      case "delete_notice":
      case "delete_program":
      case "delete_ticker":
      case "delete_gallery":
      case "delete_message": {
        if (!req.target_id || !req.target_collection) {
          throw new Error("ডিলিট লক্ষ্য পাওয়া যায়নি");
        }
        await db.collection(req.target_collection).doc(req.target_id).delete();
        break;
      }

      case "toggle_publish_news":
      case "toggle_publish_ticker":
      case "toggle_publish_gallery": {
        if (!req.target_id || !req.target_collection) {
          throw new Error("লক্ষ্য পাওয়া যায়নি");
        }
        const updates = (payload.updates ?? {}) as Record<string, unknown>;
        await db
          .collection(req.target_collection)
          .doc(req.target_id)
          .update({
            ...updates,
            approval_status: "approved",
            reviewed_by_name: session.profile.full_name,
            reviewed_at: now,
            updated_at: now,
          });
        break;
      }
    }

    await reqRef.update({
      status: "approved",
      reviewed_by_id: session.userId,
      reviewed_by_name: session.profile.full_name,
      reviewed_at: now,
    });

    invalidateAllPublic();
    revalidateAllAdmin();

    return {
      success: true,
      message: `সুপার এডমিনের অনুমোদনে (${req.action_label}) সফলভাবে কার্যকর করা হয়েছে।`,
    };
  } catch (err) {
    return {
      success: false,
      message:
        err instanceof Error
          ? `অনুমোদন কার্যকর করতে ত্রুটি: ${err.message}`
          : "অনুমোদন কার্যকর করতে সমস্যা হয়েছে।",
    };
  }
}
