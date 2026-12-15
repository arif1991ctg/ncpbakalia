import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import type {
  MembershipApplication,
  MembershipAuditLog,
} from "@/types/database";

function sortDescDate(a: string | null | undefined, b: string | null | undefined) {
  return (b ?? "").localeCompare(a ?? "");
}

export async function getAdminMembershipApplications(): Promise<
  MembershipApplication[]
> {
  if (!getFirebaseAdminConfig().isConfigured) return [];
  const db = getAdminFirestore();
  if (!db) return [];

  const snap = await db.collection("membership_applications").get();
  return snap.docs
    .map((doc) => {
      const raw = doc.data() as Omit<MembershipApplication, "id"> & {
        identity_number_encrypted?: string | null;
        identity_hash?: string | null;
      };
      // Never include raw encrypted cipher or internal integrity hash in client DTO
      return {
        id: doc.id,
        application_id: raw.application_id,
        full_name: raw.full_name,
        father_name: raw.father_name ?? null,
        mother_name: raw.mother_name ?? null,
        date_of_birth: raw.date_of_birth,
        age_at_submission: raw.age_at_submission,
        identity_type: raw.identity_type ?? "none",
        identity_masked: raw.identity_masked ?? null,
        has_identity_number: Boolean(raw.has_identity_number),
        mobile: raw.mobile,
        mobile_normalized: raw.mobile_normalized,
        email: raw.email ?? null,
        present_address: raw.present_address,
        area_name: raw.area_name,
        ward: raw.ward,
        profession: raw.profession,
        interested_in: raw.interested_in,
        previous_involvement: raw.previous_involvement ?? null,
        motivation: raw.motivation ?? null,
        consent_accepted: Boolean(raw.consent_accepted),
        consent_at: raw.consent_at ?? raw.created_at,
        status: raw.status ?? "pending",
        admin_notes: raw.admin_notes ?? null,
        reviewed_by_id: raw.reviewed_by_id ?? null,
        reviewed_by_name: raw.reviewed_by_name ?? null,
        reviewed_by_role: raw.reviewed_by_role ?? null,
        reviewed_at: raw.reviewed_at ?? null,
        created_at: raw.created_at,
        updated_at: raw.updated_at,
      } satisfies MembershipApplication;
    })
    .sort((a, b) => sortDescDate(a.created_at, b.created_at));
}

export async function getAdminMembershipAuditLogs(
  limitCount = 120
): Promise<MembershipAuditLog[]> {
  if (!getFirebaseAdminConfig().isConfigured) return [];
  const db = getAdminFirestore();
  if (!db) return [];

  const snap = await db.collection("membership_audit_logs").get();
  return snap.docs
    .map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<MembershipAuditLog, "id">),
    }))
    .sort((a, b) => sortDescDate(a.created_at, b.created_at))
    .slice(0, limitCount);
}
