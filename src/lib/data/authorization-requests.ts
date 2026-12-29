import { cacheLife, cacheTag, updateTag } from "next/cache";
import type { Firestore } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import { getRoleLabelBn, type AdminSession } from "@/lib/data/admin-auth";
import type {
  AdminAuthorizationRequest,
  AuthorizationActionType,
} from "@/types/database";

function sortDescDate(a: string | null | undefined, b: string | null | undefined) {
  return (b ?? "").localeCompare(a ?? "");
}

export async function submitAuthorizationRequest(
  db: Firestore,
  session: AdminSession,
  params: {
    actionType: AuthorizationActionType;
    moduleLabel: string;
    actionLabel: string;
    targetCollection: string;
    targetId: string | null;
    targetTitle: string;
    payload?: Record<string, unknown> | null;
  }
): Promise<{ ok: boolean; duplicate: boolean; requestId?: string }> {
  const now = new Date().toISOString();
  const designation =
    session.profile.designation || getRoleLabelBn(session.profile.role);

  // Deduplicate pending requests for identical collection+target+action
  if (params.targetId) {
    const existing = await db
      .collection("admin_authorization_requests")
      .where("status", "==", "pending")
      .get();

    const matched = existing.docs.find((d) => {
      const r = d.data() as Partial<AdminAuthorizationRequest>;
      return (
        r.action_type === params.actionType &&
        r.target_collection === params.targetCollection &&
        r.target_id === params.targetId
      );
    });

    if (matched) {
      return { ok: true, duplicate: true, requestId: matched.id };
    }
  }

  const docRef = await db.collection("admin_authorization_requests").add({
    action_type: params.actionType,
    module_label: params.moduleLabel,
    action_label: params.actionLabel,
    target_collection: params.targetCollection,
    target_id: params.targetId,
    target_title: params.targetTitle,
    payload_json: params.payload ? JSON.stringify(params.payload) : null,
    status: "pending",
    requested_by_id: session.userId,
    requested_by_name: session.profile.full_name,
    requested_by_designation: designation,
    requested_by_role: session.profile.role,
    reviewed_by_id: null,
    reviewed_by_name: null,
    reviewed_at: null,
    created_at: now,
  });

  updateTag("admin-badges");
  return { ok: true, duplicate: false, requestId: docRef.id };
}

export async function resolvePendingRequestsForTarget(
  db: Firestore,
  session: AdminSession,
  targetCollection: string,
  targetId: string
): Promise<{
  resolvedCount: number;
  originalRequestorName: string | null;
  originalRequestorDesignation: string | null;
}> {
  const now = new Date().toISOString();
  const snap = await db
    .collection("admin_authorization_requests")
    .where("status", "==", "pending")
    .get();

  let resolvedCount = 0;
  let originalRequestorName: string | null = null;
  let originalRequestorDesignation: string | null = null;
  const batch = db.batch();

  for (const doc of snap.docs) {
    const data = doc.data() as Partial<AdminAuthorizationRequest>;
    if (
      data.target_collection === targetCollection &&
      data.target_id === targetId
    ) {
      if (!originalRequestorName && data.requested_by_name) {
        originalRequestorName = data.requested_by_name;
        originalRequestorDesignation = data.requested_by_designation ?? null;
      }
      batch.update(doc.ref, {
        status: "approved",
        reviewed_by_id: session.userId,
        reviewed_by_name: session.profile.full_name,
        reviewed_at: now,
      });
      resolvedCount += 1;
    }
  }

  if (resolvedCount > 0) {
    await batch.commit();
    updateTag("admin-badges");
  }

  return { resolvedCount, originalRequestorName, originalRequestorDesignation };
}

export async function getPendingAuthorizationRequests(): Promise<
  AdminAuthorizationRequest[]
> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
  cacheTag("admin-badges");

  if (!getFirebaseAdminConfig().isConfigured) return [];
  const db = getAdminFirestore();
  if (!db) return [];

  const snap = await db
    .collection("admin_authorization_requests")
    .where("status", "==", "pending")
    .get();

  const candidates = snap.docs.map((doc) => ({
    id: doc.id,
    ...(doc.data() as Omit<AdminAuthorizationRequest, "id">),
  }));

  // Exclude stale delete_membership requests whose target application is already archived
  const membershipIds = Array.from(
    new Set(
      candidates
        .filter((r) => r.action_type === "delete_membership" && r.target_id)
        .map((r) => r.target_id!)
    )
  );
  const deletedSet = new Set<string>();
  if (membershipIds.length > 0) {
    const refs = membershipIds.map((id) =>
      db.collection("membership_applications").doc(id)
    );
    const docSnaps = await db.getAll(...refs);
    docSnaps.forEach((s) => {
      if (!s.exists || Boolean(s.data()?.is_deleted)) {
        deletedSet.add(s.id);
      }
    });
  }

  return candidates
    .filter(
      (r) =>
        !(
          r.action_type === "delete_membership" &&
          r.target_id &&
          deletedSet.has(r.target_id)
        )
    )
    .sort((a, b) => sortDescDate(a.created_at, b.created_at));
}

export async function getPendingMembershipDeleteIds(): Promise<string[]> {
  const requests = await getPendingAuthorizationRequests();
  return requests
    .filter((r) => r.action_type === "delete_membership" && r.target_id)
    .map((r) => r.target_id!);
}
