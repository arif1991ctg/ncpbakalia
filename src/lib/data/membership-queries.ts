import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import type {
  MembershipApplication,
  MembershipAuditLog,
} from "@/types/database";

function sortDescDate(a: string | null | undefined, b: string | null | undefined) {
  return (b ?? "").localeCompare(a ?? "");
}

function mapDocToSafeApplication(
  id: string,
  raw: Omit<MembershipApplication, "id"> & {
    identity_number_encrypted?: string | null;
    identity_hash?: string | null;
  }
): MembershipApplication {
  return {
    id,
    application_id: raw.application_id,
    full_name: raw.full_name,
    full_name_en: raw.full_name_en ?? null,
    father_name: raw.father_name ?? null,
    mother_name: raw.mother_name ?? null,
    date_of_birth: raw.date_of_birth,
    age_at_submission: raw.age_at_submission,
    photo_url: raw.photo_url ?? null,
    identity_type: raw.identity_type ?? "none",
    identity_masked: raw.identity_masked ?? null,
    has_identity_number: Boolean(raw.has_identity_number),
    mobile: raw.mobile,
    mobile_normalized: raw.mobile_normalized,
    is_mobile_whatsapp: Boolean(raw.is_mobile_whatsapp),
    whatsapp_number: raw.whatsapp_number ?? null,
    email: raw.email ?? null,
    present_address: raw.present_address,
    area_name: raw.area_name,
    ward: raw.ward,
    profession: raw.profession,
    interested_in: raw.interested_in,
    blood_group: raw.blood_group ?? null,
    wants_to_donate_blood: Boolean(raw.wants_to_donate_blood),
    last_blood_donation_date: raw.last_blood_donation_date ?? null,
    previous_involvement: raw.previous_involvement ?? null,
    motivation: raw.motivation ?? null,
    ec_verified: Boolean(raw.ec_verified),
    ec_voter_no: raw.ec_voter_no ?? null,
    ec_voter_id: raw.ec_voter_id ?? null,
    ec_verified_at: raw.ec_verified_at ?? null,
    ec_verified_by: raw.ec_verified_by ?? null,
    ec_sync_backup: raw.ec_sync_backup ?? null,
    consent_accepted: Boolean(raw.consent_accepted),
    consent_at: raw.consent_at ?? raw.created_at,
    status: raw.status ?? "pending",
    admin_notes: raw.admin_notes ?? null,
    reviewed_by_id: raw.reviewed_by_id ?? null,
    reviewed_by_name: raw.reviewed_by_name ?? null,
    reviewed_by_role: raw.reviewed_by_role ?? null,
    reviewed_at: raw.reviewed_at ?? null,
    is_deleted: Boolean(raw.is_deleted),
    deleted_at: raw.deleted_at ?? null,
    deleted_by_id: raw.deleted_by_id ?? null,
    deleted_by_name: raw.deleted_by_name ?? null,
    delete_requested_by_name: raw.delete_requested_by_name ?? null,
    delete_requested_by_designation: raw.delete_requested_by_designation ?? null,
    status_before_delete: raw.status_before_delete ?? null,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

export async function getAdminMembershipApplications(options?: {
  includeDeleted?: boolean;
}): Promise<MembershipApplication[]> {
  if (!getFirebaseAdminConfig().isConfigured) return [];
  const db = getAdminFirestore();
  if (!db) return [];

  const includeDeleted = Boolean(options?.includeDeleted);
  const snap = await db
    .collection("membership_applications")
    .select(
      "application_id",
      "full_name",
      "full_name_en",
      "father_name",
      "mother_name",
      "date_of_birth",
      "age_at_submission",
      "photo_url",
      "identity_type",
      "identity_masked",
      "has_identity_number",
      "mobile",
      "mobile_normalized",
      "is_mobile_whatsapp",
      "whatsapp_number",
      "email",
      "present_address",
      "area_name",
      "ward",
      "profession",
      "interested_in",
      "blood_group",
      "wants_to_donate_blood",
      "last_blood_donation_date",
      "previous_involvement",
      "motivation",
      "ec_verified",
      "ec_voter_no",
      "ec_voter_id",
      "ec_verified_at",
      "ec_verified_by",
      "ec_sync_backup",
      "consent_accepted",
      "consent_at",
      "status",
      "admin_notes",
      "reviewed_by_id",
      "reviewed_by_name",
      "reviewed_by_role",
      "reviewed_at",
      "is_deleted",
      "deleted_at",
      "deleted_by_id",
      "deleted_by_name",
      "delete_requested_by_name",
      "delete_requested_by_designation",
      "status_before_delete",
      "created_at",
      "updated_at"
    )
    .orderBy("created_at", "desc")
    .limit(400)
    .get();
  return snap.docs
    .map((doc) =>
      mapDocToSafeApplication(
        doc.id,
        doc.data() as Omit<MembershipApplication, "id"> & {
          identity_number_encrypted?: string | null;
          identity_hash?: string | null;
        }
      )
    )
    .filter((item) => includeDeleted || !item.is_deleted)
    .sort((a, b) => sortDescDate(a.created_at, b.created_at));
}

export async function getAdminMembershipApplicationById(
  docId: string
): Promise<MembershipApplication | null> {
  if (!docId || !getFirebaseAdminConfig().isConfigured) return null;
  const db = getAdminFirestore();
  if (!db) return null;

  const snap = await db.collection("membership_applications").doc(docId).get();
  if (!snap.exists) return null;

  return mapDocToSafeApplication(
    snap.id,
    snap.data() as Omit<MembershipApplication, "id"> & {
      identity_number_encrypted?: string | null;
      identity_hash?: string | null;
    }
  );
}

export async function getAdminMembershipAuditLogs(
  limitCount = 400
): Promise<MembershipAuditLog[]> {
  if (!getFirebaseAdminConfig().isConfigured) return [];
  const db = getAdminFirestore();
  if (!db) return [];

  const snap = await db
    .collection("membership_audit_logs")
    .orderBy("created_at", "desc")
    .limit(limitCount)
    .get();
  return snap.docs
    .map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<MembershipAuditLog, "id">),
    }))
    .sort((a, b) => sortDescDate(a.created_at, b.created_at))
    .slice(0, limitCount);
}
