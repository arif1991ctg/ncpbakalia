import { cacheLife, cacheTag } from "next/cache";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import {
  getInterestLabelBn,
  getWardLabelBn,
} from "@/lib/membership/validation";
import {
  formatBdt,
  getTreasuryCategoryLabelBn,
  getTreasuryWardLabelBn,
} from "@/lib/treasury/constants";
import type {
  CommitteeMember,
  MembershipStatus,
  TreasuryTransaction,
} from "@/types/database";

export type VerificationState =
  | "verified_member"
  | "verified_leader"
  | "verified_receipt"
  | "pending_member"
  | "revoked"
  | "not_found";

export interface CardVerificationResult {
  state: VerificationState;
  isValid: boolean;
  cardType: "member" | "leader" | "receipt" | "unknown";
  memberId: string;
  fullName: string | null;
  designation: string | null;
  unitLabel: string | null;
  photoUrl: string | null;
  issuedAt: string | null;
  verifiedAt: string;
  statusMessageBn: string;
  receiptDetails?: {
    amountFormatted: string;
    categoryLabel: string;
    accountName: string;
    wardLabel: string;
    collectorName: string;
    transactionDate: string;
    partyName: string | null;
  };
}

const VERIFY_CACHE_PROFILE = {
  stale: 30,
  revalidate: 120,
  expire: 600,
};

export function normalizeVerifyCode(raw: string): string {
  return decodeURIComponent(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

async function readCachedVerificationRecord(
  code: string,
  leaderRef: string
): Promise<Omit<CardVerificationResult, "verifiedAt">> {
  "use cache";
  cacheLife(VERIFY_CACHE_PROFILE);
  cacheTag("public-verify");
  cacheTag("public-members");

  const db = getAdminFirestore();
  if (!db) {
    return {
      state: "not_found",
      isValid: false,
      cardType: "unknown",
      memberId: code,
      fullName: null,
      designation: null,
      unitLabel: null,
      photoUrl: null,
      issuedAt: null,
      statusMessageBn: "যাচাই সার্ভার সংযুক্ত নয়।",
    };
  }

  // 1. Committee Leader Verification (NCP-L01, legacy NCP-BKL-L-01, or ?ref=<docId>)
  const leaderMatch = code.match(/^(?:NCP-L|NCP-BKL-L-)(\d+)$/);
  if (leaderMatch || leaderRef) {
    let leaderDoc: (Omit<CommitteeMember, "id"> & { id: string }) | null = null;

    if (leaderRef) {
      const snap = await db.collection("committee_members").doc(leaderRef).get();
      if (snap.exists) {
        leaderDoc = {
          id: snap.id,
          ...(snap.data() as Omit<CommitteeMember, "id">),
        };
      }
    }

    if (!leaderDoc && leaderMatch) {
      const targetOrder = Number(leaderMatch[1]);
      if (Number.isFinite(targetOrder) && targetOrder > 0) {
        const snap = await db
          .collection("committee_members")
          .where("display_order", "==", targetOrder)
          .limit(3)
          .get();
        let found: CommitteeMember | null =
          snap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CommitteeMember, "id">),
            }))
            .find((m) => m.is_active) ??
          (snap.docs[0]
            ? {
                id: snap.docs[0].id,
                ...(snap.docs[0].data() as Omit<CommitteeMember, "id">),
              }
            : null);

        // Fallback for manual lookups (e.g., display_order gaps or index-based IDs)
        if (!found) {
          const allSnap = await db.collection("committee_members").get();
          const allSorted = allSnap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CommitteeMember, "id">),
            }))
            .sort((a, b) => {
              const orderDiff = (a.display_order || 9999) - (b.display_order || 9999);
              if (orderDiff !== 0) return orderDiff;
              return (a.created_at || "").localeCompare(b.created_at || "");
            });
          const activeSorted = allSorted.filter((m) => m.is_active);
          found = activeSorted[targetOrder - 1] ?? allSorted[targetOrder - 1] ?? null;
        }

        leaderDoc = found;
      }
    }

    if (!leaderDoc) {
      return {
        state: "not_found",
        isValid: false,
        cardType: "leader",
        memberId: code,
        fullName: null,
        designation: null,
        unitLabel: null,
        photoUrl: null,
        issuedAt: null,
        statusMessageBn: "এই আইডি-র সাথে কোনো কমিটি নেতার তথ্য মেলেনি।",
      };
    }

    if (!leaderDoc.is_active) {
      return {
        state: "revoked",
        isValid: false,
        cardType: "leader",
        memberId: code,
        fullName: null,
        designation: null,
        unitLabel: null,
        photoUrl: null,
        issuedAt: null,
        statusMessageBn: "এই কমিটি সদস্যের প্রোফাইল বর্তমানে সক্রিয় নেই।",
      };
    }

    // Never expose personal phone or email on public QR verification!
    return {
      state: "verified_leader",
      isValid: true,
      cardType: "leader",
      memberId: code,
      fullName: leaderDoc.full_name,
      designation: leaderDoc.designation,
      unitLabel:
        leaderDoc.unit_name ||
        leaderDoc.designation_group ||
        "বাকলিয়া থানা কমিটি",
      photoUrl: leaderDoc.photo_url ?? null,
      issuedAt: leaderDoc.updated_at || leaderDoc.created_at || null,
      statusMessageBn:
        "বৈধ ও যাচাইকৃত কমিটি নেতৃত্ব — জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি।",
    };
  }

  // 2. Join NCP Membership Application Verification (NCP-264K9M or legacy NCP-BKL-YYYY-XXXXXX)
  if (/^(?:NCP-\d{2}[A-Z0-9]{4,6}|NCP-BKL-\d{4}-[A-Z0-9]{4,10})$/.test(code)) {
    const snap = await db
      .collection("membership_applications")
      .where("application_id", "==", code)
      .limit(1)
      .get();

    if (snap.empty) {
      return {
        state: "not_found",
        isValid: false,
        cardType: "member",
        memberId: code,
        fullName: null,
        designation: null,
        unitLabel: null,
        photoUrl: null,
        issuedAt: null,
        statusMessageBn: "এই সদস্য আইডি-র কোনো রেকর্ড খুঁজে পাওয়া যায়নি।",
      };
    }

    const row = snap.docs[0]!.data() as {
      application_id: string;
      full_name: string;
      ward: string;
      interested_in: string;
      photo_url?: string | null;
      status: MembershipStatus;
      is_deleted?: boolean;
      created_at: string;
      updated_at: string;
      reviewed_at?: string | null;
    };

    if (row.is_deleted || row.status === "rejected") {
      return {
        state: "revoked",
        isValid: false,
        cardType: "member",
        memberId: row.application_id,
        fullName: null,
        designation: null,
        unitLabel: null,
        photoUrl: null,
        issuedAt: null,
        statusMessageBn:
          "সতর্কতা: এই সদস্যপদ / আবেদনটি বাতিল বা আর্কাইভ করা হয়েছে (বৈধ নয়)।",
      };
    }

    if (row.status === "pending" || row.status === "under_review") {
      // Do NOT expose photo for unapproved applications; clarify pending state cleanly
      return {
        state: "pending_member",
        isValid: false,
        cardType: "member",
        memberId: row.application_id,
        fullName: row.full_name,
        designation: getInterestLabelBn(row.interested_in),
        unitLabel: getWardLabelBn(row.ward),
        photoUrl: null,
        issuedAt: row.created_at,
        statusMessageBn:
          "এই আবেদনটি এখনো যাচাই-বাছাই পর্যায়ে রয়েছে — এখনো চূড়ান্তভাবে অনুমোদিত সদস্য নন।",
      };
    }

    // Approved member: return safe public verification details ONLY (no mobile/NID/address/parents)
    return {
      state: "verified_member",
      isValid: true,
      cardType: "member",
      memberId: row.application_id,
      fullName: row.full_name,
      designation: getInterestLabelBn(row.interested_in),
      unitLabel: getWardLabelBn(row.ward),
      photoUrl: row.photo_url ?? null,
      issuedAt: row.reviewed_at || row.updated_at || row.created_at,
      statusMessageBn:
        "বৈধ ও অনুমোদিত সদস্য — জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি।",
    };
  }

  // 3. Digital Treasury Money Receipt Verification (NCP-TR-260001 etc.)
  if (/^NCP-TR-\d{4,}$/.test(code)) {
    const txSnap = await db
      .collection("treasury_transactions")
      .where("receipt_no", "==", code)
      .limit(1)
      .get();

    if (txSnap.empty) {
      return {
        state: "not_found",
        isValid: false,
        cardType: "receipt",
        memberId: code,
        fullName: null,
        designation: null,
        unitLabel: null,
        photoUrl: null,
        issuedAt: null,
        statusMessageBn: "এই রসিদ নম্বরের কোনো আর্থিক রেকর্ড খুঁজে পাওয়া যায়নি।",
      };
    }

    const tx = txSnap.docs[0]!.data() as Omit<TreasuryTransaction, "id">;
    if (tx.status === "voided" || tx.status === "rejected" || tx.is_reversed) {
      return {
        state: "revoked",
        isValid: false,
        cardType: "receipt",
        memberId: tx.receipt_no,
        fullName: tx.title,
        designation: null,
        unitLabel: null,
        photoUrl: null,
        issuedAt: tx.reversed_at || tx.voided_at || tx.updated_at,
        statusMessageBn: tx.is_reversed
          ? `সতর্কতা: এই রসিদটি রিভার্সাল এন্ট্রি (${tx.reversed_by_receipt_no}) দ্বারা সমন্বয় করা হয়েছে (কার্যকর নয়)।`
          : "সতর্কতা: এই আর্থিক রসিদ/ভাউচারটি বাতিল (Void/Rejected) করা হয়েছে।",
      };
    }

    if (tx.status === "pending_approval") {
      return {
        state: "pending_member",
        isValid: false,
        cardType: "receipt",
        memberId: tx.receipt_no,
        fullName: `${getTreasuryCategoryLabelBn(tx.category)} (${formatBdt(tx.amount)})`,
        designation: tx.title,
        unitLabel: getTreasuryWardLabelBn(tx.ward),
        photoUrl: null,
        issuedAt: tx.created_at,
        statusMessageBn:
          "এই ভাউচারটি সুপার এডমিনের অনুমোদনের অপেক্ষায় রয়েছে (এখনো চূড়ান্ত নয়)।",
      };
    }

    // Never expose party mobile numbers on public QR receipt verify
    return {
      state: "verified_receipt",
      isValid: true,
      cardType: "receipt",
      memberId: tx.receipt_no,
      fullName: formatBdt(tx.amount),
      designation: tx.is_reversal
        ? `রিভার্সাল সমন্বয় (মূল: ${tx.reversal_of_receipt_no})`
        : getTreasuryCategoryLabelBn(tx.category),
      unitLabel: getTreasuryWardLabelBn(tx.ward),
      photoUrl: null,
      issuedAt: tx.transaction_date || tx.created_at,
      statusMessageBn: tx.is_reversal
        ? `অডিট রিভার্সাল সমন্বয় রসিদ (মূল রসিদ: ${tx.reversal_of_receipt_no})।`
        : "বৈধ ও নথিভুক্ত আর্থিক রসিদ — কোষাধ্যক্ষ দপ্তর, এনসিপি বাকলিয়া থানা কমিটি।",
      receiptDetails: {
        amountFormatted: formatBdt(tx.amount),
        categoryLabel: tx.is_reversal
          ? `রিভার্সাল সমন্বয় (মূল: ${tx.reversal_of_receipt_no})`
          : getTreasuryCategoryLabelBn(tx.category),
        accountName: tx.account_name,
        wardLabel: getTreasuryWardLabelBn(tx.ward),
        collectorName: tx.created_by_name,
        transactionDate: tx.transaction_date,
        partyName: tx.party_name ?? null,
      },
    };
  }

  return {
    state: "not_found",
    isValid: false,
    cardType: "unknown",
    memberId: code,
    fullName: null,
    designation: null,
    unitLabel: null,
    photoUrl: null,
    issuedAt: null,
    statusMessageBn:
      "সঠিক কার্ড/রসিদ আইডি দিন (যেমন: NCP-264K9M, NCP-L01 অথবা NCP-TR-260001)।",
  };
}

export async function verifyCardByCode(
  rawCode: string,
  rawLeaderRef?: string
): Promise<{ isConfigured: boolean; result: CardVerificationResult }> {
  const code = normalizeVerifyCode(rawCode);
  const leaderRef = (rawLeaderRef ?? "").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);

  if (!getFirebaseAdminConfig().isConfigured) {
    return {
      isConfigured: false,
      result: {
        state: "not_found",
        isValid: false,
        cardType: "unknown",
        memberId: code,
        fullName: null,
        designation: null,
        unitLabel: null,
        photoUrl: null,
        issuedAt: null,
        verifiedAt: new Date().toISOString(),
        statusMessageBn: "ডাটাবেস সংযোগ কনফিগার করা হয়নি।",
      },
    };
  }

  const record = await readCachedVerificationRecord(code, leaderRef);
  return {
    isConfigured: true,
    result: {
      ...record,
      verifiedAt: new Date().toISOString(),
    },
  };
}
