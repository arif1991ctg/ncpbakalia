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

  return { ok: true, duplicate: false, requestId: docRef.id };
}

export async function getPendingAuthorizationRequests(): Promise<
  AdminAuthorizationRequest[]
> {
  if (!getFirebaseAdminConfig().isConfigured) return [];
  const db = getAdminFirestore();
  if (!db) return [];

  const snap = await db
    .collection("admin_authorization_requests")
    .where("status", "==", "pending")
    .get();

  return snap.docs
    .map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<AdminAuthorizationRequest, "id">),
    }))
    .sort((a, b) => sortDescDate(a.created_at, b.created_at));
}

export async function getPendingMembershipDeleteIds(): Promise<string[]> {
  if (!getFirebaseAdminConfig().isConfigured) return [];
  const db = getAdminFirestore();
  if (!db) return [];

  const snap = await db
    .collection("admin_authorization_requests")
    .where("status", "==", "pending")
    .get();

  const ids: string[] = [];
  for (const doc of snap.docs) {
    const data = doc.data() as Partial<AdminAuthorizationRequest>;
    if (data.action_type === "delete_membership" && data.target_id) {
      ids.push(data.target_id);
    }
  }
  return ids;
}
