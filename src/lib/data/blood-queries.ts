import { cacheLife, cacheTag } from "next/cache";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import { hasPermission, isSuperAdminSubject } from "@/lib/auth/permissions";
import {
  BLOOD_GROUPS,
  BLOOD_REQUEST_URGENCY_META,
  isBloodDonorEligible,
  VALID_BLOOD_WARDS,
  validateBloodGroup,
  validateBloodWard,
} from "@/lib/blood/constants";
import type {
  AdminProfile,
  AdminUnifiedBloodDonor,
  BloodDonorStatus,
  BloodGroup,
  BloodRequestRecord,
  BloodRequestStatus,
  BloodRequestUrgency,
  MembershipWard,
  PublicBloodAppeal,
  PublicBloodGroupStats,
  PublicBloodSummary,
  QueryResult,
} from "@/types/database";

const BLOOD_PUBLIC_CACHE_PROFILE = {
  stale: 60,
  revalidate: 300,
  expire: 86400,
};

export function canManageBloodNetwork(profile: AdminProfile): boolean {
  return (
    isSuperAdminSubject(profile) ||
    hasPermission(profile, "membership") ||
    hasPermission(profile, "messages")
  );
}

function emptyWardMatrix(): Record<
  MembershipWard,
  { total: number; eligible: number }
> {
  return {
    "Ward 17": { total: 0, eligible: 0 },
    "Ward 18": { total: 0, eligible: 0 },
    "Ward 19": { total: 0, eligible: 0 },
    "Ward 35": { total: 0, eligible: 0 },
  };
}

function emptyBloodSummary(): PublicBloodSummary {
  return {
    totalActiveDonors: 0,
    totalEligibleNow: 0,
    totalRequests: 0,
    openRequestsCount: 0,
    fulfilledRequestsCount: 0,
    groups: BLOOD_GROUPS.map((blood_group) => ({
      blood_group,
      total_active: 0,
      eligible_now: 0,
      by_ward: emptyWardMatrix(),
    })),
    recentOpenAppeals: [],
  };
}

interface AggregatedDonorEntry {
  bloodGroup: BloodGroup;
  ward: MembershipWard;
  lastDonationDate: string | null;
}

function pickMostRecentDate(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return a > b ? a : b;
}

async function readCachedPublicBloodSummary(): Promise<PublicBloodSummary> {
  "use cache";
  cacheLife(BLOOD_PUBLIC_CACHE_PROFILE);
  cacheTag("public-blood");

  const db = getAdminFirestore();
  if (!db) return emptyBloodSummary();

  const [donorSnap, memberSnap, reqSnap] = await Promise.all([
    db
      .collection("blood_donors")
      .where("status", "==", "active")
      .select(
        "blood_group",
        "ward",
        "mobile_normalized",
        "last_donation_date",
        "status"
      )
      .get(),
    db
      .collection("membership_applications")
      .where("status", "==", "approved")
      .select(
        "blood_group",
        "wants_to_donate_blood",
        "last_blood_donation_date",
        "ward",
        "mobile_normalized",
        "is_deleted"
      )
      .get(),
    db
      .collection("blood_requests")
      .select(
        "tracking_id",
        "blood_group",
        "bags_needed",
        "urgency",
        "hospital_name",
        "ward",
        "area_name",
        "status",
        "created_at"
      )
      .get(),
  ]);

  // Deduplicate by normalized mobile so a member who also registered via /blood is counted once
  const uniqueDonors = new Map<string, AggregatedDonorEntry>();

  for (const doc of memberSnap.docs) {
    const raw = doc.data() as Record<string, unknown>;
    if (raw.is_deleted === true) continue;
    if (raw.wants_to_donate_blood !== true) continue;
    const bloodGroup = validateBloodGroup(raw.blood_group);
    const ward = validateBloodWard(raw.ward);
    const phoneKey =
      typeof raw.mobile_normalized === "string" && raw.mobile_normalized
        ? raw.mobile_normalized
        : `member_${doc.id}`;
    if (!bloodGroup || !ward) continue;
    const lastDate =
      typeof raw.last_blood_donation_date === "string"
        ? raw.last_blood_donation_date
        : null;
    uniqueDonors.set(phoneKey, {
      bloodGroup,
      ward,
      lastDonationDate: lastDate,
    });
  }

  for (const doc of donorSnap.docs) {
    const raw = doc.data() as Record<string, unknown>;
    if (raw.status !== "active") continue;
    const bloodGroup = validateBloodGroup(raw.blood_group);
    const ward = validateBloodWard(raw.ward);
    const phoneKey =
      typeof raw.mobile_normalized === "string" && raw.mobile_normalized
        ? raw.mobile_normalized
        : `donor_${doc.id}`;
    if (!bloodGroup || !ward) continue;
    const lastDate =
      typeof raw.last_donation_date === "string" ? raw.last_donation_date : null;
    const prev = uniqueDonors.get(phoneKey);
    uniqueDonors.set(phoneKey, {
      bloodGroup,
      ward,
      lastDonationDate: prev
        ? pickMostRecentDate(prev.lastDonationDate, lastDate)
        : lastDate,
    });
  }

  const groupMap = new Map<BloodGroup, PublicBloodGroupStats>();
  for (const g of BLOOD_GROUPS) {
    groupMap.set(g, {
      blood_group: g,
      total_active: 0,
      eligible_now: 0,
      by_ward: emptyWardMatrix(),
    });
  }

  let totalActiveDonors = 0;
  let totalEligibleNow = 0;
  const now = new Date();

  for (const entry of uniqueDonors.values()) {
    const stats = groupMap.get(entry.bloodGroup);
    if (!stats || !VALID_BLOOD_WARDS.includes(entry.ward)) continue;
    const elig = isBloodDonorEligible(entry.lastDonationDate, now).eligible;
    totalActiveDonors += 1;
    stats.total_active += 1;
    stats.by_ward[entry.ward].total += 1;
    if (elig) {
      totalEligibleNow += 1;
      stats.eligible_now += 1;
      stats.by_ward[entry.ward].eligible += 1;
    }
  }

  let totalRequests = 0;
  let openRequestsCount = 0;
  let fulfilledRequestsCount = 0;
  const openAppeals: PublicBloodAppeal[] = [];

  for (const doc of reqSnap.docs) {
    const raw = doc.data() as Record<string, unknown>;
    const bg = validateBloodGroup(raw.blood_group);
    const ward = validateBloodWard(raw.ward) ?? "Ward 17";
    const status = (typeof raw.status === "string"
      ? raw.status
      : "open") as BloodRequestStatus;
    const urgency = (typeof raw.urgency === "string"
      ? raw.urgency
      : "urgent") as BloodRequestUrgency;

    totalRequests += 1;
    if (status === "fulfilled") fulfilledRequestsCount += 1;
    if (status === "open" || status === "coordinating") {
      openRequestsCount += 1;
      if (bg) {
        openAppeals.push({
          id: doc.id,
          tracking_id: String(raw.tracking_id ?? ""),
          blood_group: bg,
          bags_needed: Math.max(1, Number(raw.bags_needed ?? 1)),
          urgency,
          hospital_name: String(raw.hospital_name ?? ""),
          ward,
          area_name: String(raw.area_name ?? ""),
          status,
          created_at: String(raw.created_at ?? ""),
        });
      }
    }
  }

  openAppeals.sort((a, b) => {
    const rankDiff =
      (BLOOD_REQUEST_URGENCY_META[a.urgency]?.rank ?? 9) -
      (BLOOD_REQUEST_URGENCY_META[b.urgency]?.rank ?? 9);
    if (rankDiff !== 0) return rankDiff;
    return b.created_at.localeCompare(a.created_at);
  });

  return {
    totalActiveDonors,
    totalEligibleNow,
    totalRequests,
    openRequestsCount,
    fulfilledRequestsCount,
    groups: BLOOD_GROUPS.map((g) => groupMap.get(g)!),
    recentOpenAppeals: openAppeals.slice(0, 6),
  };
}

export async function getPublicBloodNetworkSummary(): Promise<
  QueryResult<PublicBloodSummary>
> {
  if (!getFirebaseAdminConfig().isConfigured) {
    return { data: emptyBloodSummary(), error: null, isConfigured: false };
  }
  try {
    const data = await readCachedPublicBloodSummary();
    return { data, error: null, isConfigured: true };
  } catch (err) {
    return {
      data: emptyBloodSummary(),
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

export async function countMatchingEligibleDonors(
  db: FirebaseFirestore.Firestore,
  bloodGroup: BloodGroup
): Promise<number> {
  const summary = await getPublicBloodNetworkSummary();
  const exact =
    summary.data.groups.find((g) => g.blood_group === bloodGroup)?.eligible_now ??
    0;
  if (exact > 0 || bloodGroup === "O-") return exact;
  // Also count O- universal fallback when exact group count is 0
  return (
    summary.data.groups.find((g) => g.blood_group === "O-")?.eligible_now ?? 0
  );
}

export interface AdminBloodDirectoryData {
  donors: AdminUnifiedBloodDonor[];
  requests: BloodRequestRecord[];
}

export async function getAdminBloodDirectoryData(): Promise<
  QueryResult<AdminBloodDirectoryData>
> {
  if (!getFirebaseAdminConfig().isConfigured) {
    return {
      data: { donors: [], requests: [] },
      error: null,
      isConfigured: false,
    };
  }
  const db = getAdminFirestore();
  if (!db) {
    return {
      data: { donors: [], requests: [] },
      error: "ডাটাবেস সংযোগ পাওয়া যায়নি।",
      isConfigured: true,
    };
  }

  try {
    const [donorSnap, memberSnap, reqSnap] = await Promise.all([
      db.collection("blood_donors").get(),
      db.collection("membership_applications").get(),
      db.collection("blood_requests").get(),
    ]);

    const now = new Date();
    const donorByPhone = new Map<string, AdminUnifiedBloodDonor>();
    const donors: AdminUnifiedBloodDonor[] = [];

    for (const doc of donorSnap.docs) {
      const raw = doc.data() as Record<string, unknown>;
      const bg = validateBloodGroup(raw.blood_group);
      const ward = validateBloodWard(raw.ward) ?? "Ward 17";
      if (!bg) continue;
      const lastDate =
        typeof raw.last_donation_date === "string"
          ? raw.last_donation_date
          : null;
      const elig = isBloodDonorEligible(lastDate, now);
      const mobileNorm = String(raw.mobile_normalized ?? "");
      const status = (raw.status === "paused"
        ? "paused"
        : "active") as BloodDonorStatus;

      const entry: AdminUnifiedBloodDonor = {
        key: `volunteer:${doc.id}`,
        source: "volunteer",
        docId: doc.id,
        applicationId: null,
        fullName: String(raw.full_name ?? ""),
        bloodGroup: bg,
        mobile: String(raw.mobile ?? mobileNorm),
        mobileNormalized: mobileNorm,
        whatsappNumber: mobileNorm || null,
        ward,
        areaName: String(raw.area_name ?? ""),
        lastDonationDate: lastDate,
        eligibleNow: elig.eligible,
        daysUntilEligible: elig.daysRemaining,
        nextEligibleDate: elig.nextEligibleDate,
        isPaused: status === "paused",
        membershipApproved: true,
        updatedAt: String(raw.updated_at ?? raw.created_at ?? ""),
      };
      donors.push(entry);
      if (mobileNorm) donorByPhone.set(mobileNorm, entry);
    }

    for (const doc of memberSnap.docs) {
      const raw = doc.data() as Record<string, unknown>;
      if (raw.is_deleted === true) continue;
      if (raw.wants_to_donate_blood !== true) continue;
      const bg = validateBloodGroup(raw.blood_group);
      const ward = validateBloodWard(raw.ward) ?? "Ward 17";
      if (!bg) continue;

      const mobileNorm = String(raw.mobile_normalized ?? "");
      const lastDate =
        typeof raw.last_blood_donation_date === "string"
          ? raw.last_blood_donation_date
          : null;
      const existingVolunteer = mobileNorm
        ? donorByPhone.get(mobileNorm)
        : undefined;
      if (existingVolunteer) {
        // Merge application ID & pick latest cooldown date
        existingVolunteer.applicationId = String(raw.application_id ?? "");
        const mergedDate = pickMostRecentDate(
          existingVolunteer.lastDonationDate,
          lastDate
        );
        if (mergedDate !== existingVolunteer.lastDonationDate) {
          const elig = isBloodDonorEligible(mergedDate, now);
          existingVolunteer.lastDonationDate = mergedDate;
          existingVolunteer.eligibleNow = elig.eligible;
          existingVolunteer.daysUntilEligible = elig.daysRemaining;
          existingVolunteer.nextEligibleDate = elig.nextEligibleDate;
        }
        continue;
      }

      const elig = isBloodDonorEligible(lastDate, now);
      const whatsapp =
        typeof raw.whatsapp_number === "string" && raw.whatsapp_number
          ? raw.whatsapp_number
          : raw.is_mobile_whatsapp === true && mobileNorm
            ? mobileNorm
            : null;

      donors.push({
        key: `membership:${doc.id}`,
        source: "membership",
        docId: doc.id,
        applicationId: String(raw.application_id ?? ""),
        fullName: String(raw.full_name ?? ""),
        bloodGroup: bg,
        mobile: String(raw.mobile ?? mobileNorm),
        mobileNormalized: mobileNorm,
        whatsappNumber: whatsapp,
        ward,
        areaName: String(raw.area_name ?? ""),
        lastDonationDate: lastDate,
        eligibleNow: elig.eligible,
        daysUntilEligible: elig.daysRemaining,
        nextEligibleDate: elig.nextEligibleDate,
        isPaused: false,
        membershipApproved: raw.status === "approved",
        updatedAt: String(raw.updated_at ?? raw.created_at ?? ""),
      });
    }

    donors.sort((a, b) => {
      if (a.eligibleNow !== b.eligibleNow) return a.eligibleNow ? -1 : 1;
      if (a.membershipApproved !== b.membershipApproved)
        return a.membershipApproved ? -1 : 1;
      if (a.isPaused !== b.isPaused) return a.isPaused ? 1 : -1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

    const requests: BloodRequestRecord[] = reqSnap.docs
      .map((doc) => {
        const raw = doc.data() as Record<string, unknown>;
        return {
          id: doc.id,
          tracking_id: String(raw.tracking_id ?? ""),
          patient_issue: String(raw.patient_issue ?? ""),
          blood_group: validateBloodGroup(raw.blood_group) ?? "O+",
          bags_needed: Math.max(1, Number(raw.bags_needed ?? 1)),
          urgency: (typeof raw.urgency === "string"
            ? raw.urgency
            : "urgent") as BloodRequestUrgency,
          hospital_name: String(raw.hospital_name ?? ""),
          ward: validateBloodWard(raw.ward) ?? "Ward 17",
          area_name: String(raw.area_name ?? ""),
          contact_name: String(raw.contact_name ?? ""),
          contact_mobile: String(raw.contact_mobile ?? ""),
          contact_mobile_normalized: String(raw.contact_mobile_normalized ?? ""),
          status: (typeof raw.status === "string"
            ? raw.status
            : "open") as BloodRequestStatus,
          coordinator_note:
            typeof raw.coordinator_note === "string"
              ? raw.coordinator_note
              : null,
          handled_by_name:
            typeof raw.handled_by_name === "string"
              ? raw.handled_by_name
              : null,
          created_at: String(raw.created_at ?? ""),
          updated_at: String(raw.updated_at ?? ""),
          fulfilled_at:
            typeof raw.fulfilled_at === "string" ? raw.fulfilled_at : null,
        };
      })
      .sort((a, b) => {
        const activeA = a.status === "open" || a.status === "coordinating" ? 0 : 1;
        const activeB = b.status === "open" || b.status === "coordinating" ? 0 : 1;
        if (activeA !== activeB) return activeA - activeB;
        const rankDiff =
          (BLOOD_REQUEST_URGENCY_META[a.urgency]?.rank ?? 9) -
          (BLOOD_REQUEST_URGENCY_META[b.urgency]?.rank ?? 9);
        if (rankDiff !== 0) return rankDiff;
        return b.created_at.localeCompare(a.created_at);
      });

    return {
      data: { donors, requests },
      error: null,
      isConfigured: true,
    };
  } catch (err) {
    return {
      data: { donors: [], requests: [] },
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}
