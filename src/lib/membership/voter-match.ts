import { getWardLabelBn, normalizeBangladeshMobile } from "@/lib/membership/validation";
import { foldBengaliText, type VoterRecordRow } from "@/lib/supabase/voters";
import type { MembershipApplication } from "@/types/database";

export type VoterMatchStatus = "verified" | "probable" | "none" | "under_18";

export interface VoterMatchCandidate {
  id: number;
  voterNo: string;
  nameBn: string;
  fatherBn: string | null;
  motherBn: string | null;
  dob: string | null;
  ward: number;
  areaName: string;
  confidence: number;
  nameMatched: boolean;
  fatherMatched: boolean;
  dobMatched: boolean;
  wardMatched: boolean;
}

export interface ApplicantVoterMatchSummary {
  status: VoterMatchStatus;
  confidence: number;
  candidateCount: number;
  nameMatched: boolean;
  fatherMatched: boolean;
  dobMatched: boolean;
  wardMatched: boolean;
  nonBengaliInput: boolean;
  bestCandidate: VoterMatchCandidate | null;
}

const BENGALI_CHAR_RE = /[\u0980-\u09FF]/;

export function hasBengaliScript(text: string | null | undefined): boolean {
  return Boolean(text && BENGALI_CHAR_RE.test(text));
}

function parseDmyTuple(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  // YYYY-MM-DD (Firestore format)
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    return `${Number(isoMatch[3])}/${Number(isoMatch[2])}/${Number(isoMatch[1])}`;
  }
  // DD/MM/YYYY (Bangladesh EC voter list format)
  const dmyMatch = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    return `${Number(dmyMatch[1])}/${Number(dmyMatch[2])}/${Number(dmyMatch[3])}`;
  }
  return null;
}

function countTokenOverlap(targetFolded: string, tokens: string[]): number {
  if (!targetFolded || tokens.length === 0) return 0;
  let hits = 0;
  for (const t of tokens) {
    if (targetFolded.includes(t)) hits += 1;
  }
  return hits;
}

/**
 * Evaluates returned EC voter records against an applicant's profile
 * (folded name tokens, father/mother tokens, DOB, and Bakalia ward).
 */
export function evaluateApplicantVoterCandidates(input: {
  nameTokens: string[];
  fatherTokens: string[];
  motherTokens: string[];
  dateOfBirth: string;
  applicantWard: number | null;
  candidates: VoterRecordRow[];
}): Omit<ApplicantVoterMatchSummary, "nonBengaliInput"> {
  const {
    nameTokens,
    fatherTokens,
    motherTokens,
    dateOfBirth,
    applicantWard,
    candidates,
  } = input;

  if (candidates.length === 0) {
    return {
      status: "none",
      confidence: 0,
      candidateCount: 0,
      nameMatched: false,
      fatherMatched: false,
      dobMatched: false,
      wardMatched: false,
      bestCandidate: null,
    };
  }

  const appDobTuple = parseDmyTuple(dateOfBirth);
  let best: VoterMatchCandidate | null = null;
  let meaningfulCount = 0;

  for (const row of candidates) {
    const rowNameFold = foldBengaliText(row.name_bn);
    const rowFatherFold = foldBengaliText(row.father_bn ?? "");
    const rowMotherFold = foldBengaliText(row.mother_bn ?? "");

    const nameHits = countTokenOverlap(rowNameFold, nameTokens);
    const fatherHits = countTokenOverlap(rowFatherFold, fatherTokens);
    const motherHits = countTokenOverlap(rowMotherFold, motherTokens);

    const nameRatio = nameTokens.length > 0 ? nameHits / nameTokens.length : 0;
    const fatherRatio =
      fatherTokens.length > 0 ? fatherHits / fatherTokens.length : 0;
    const motherRatio =
      motherTokens.length > 0 ? motherHits / motherTokens.length : 0;

    const rowDobTuple = parseDmyTuple(row.dob);
    const dobMatched = Boolean(
      appDobTuple && rowDobTuple && appDobTuple === rowDobTuple
    );
    const wardMatched = Boolean(applicantWard && row.ward === applicantWard);
    const nameMatched = nameTokens.length > 0 && nameHits === nameTokens.length;
    const fatherMatched =
      fatherTokens.length > 0 && fatherHits === fatherTokens.length;

    // Require genuine overlap on name, or DOB + family/ward link
    const isMeaningful =
      nameHits >= 1 &&
      (nameRatio >= 0.5 || dobMatched || fatherHits >= 1 || motherHits >= 1);

    if (!isMeaningful) continue;
    meaningfulCount += 1;

    // 0..100 weighted confidence score
    let pts = 0;
    if (nameTokens.length > 0) {
      pts += Math.round(nameRatio * 38);
    }
    if (fatherTokens.length > 0) {
      pts += Math.round(fatherRatio * 24);
    } else if (nameMatched) {
      pts += 8;
    }
    if (motherTokens.length > 0) {
      pts += Math.round(motherRatio * 10);
    }
    if (dobMatched) {
      pts += 32;
    }
    if (wardMatched) {
      pts += 10;
    }
    const confidence = Math.min(100, pts);

    const scored: VoterMatchCandidate = {
      id: row.id,
      voterNo: row.voter_no,
      nameBn: row.name_bn,
      fatherBn: row.father_bn,
      motherBn: row.mother_bn,
      dob: row.dob,
      ward: row.ward,
      areaName: row.area_name,
      confidence,
      nameMatched,
      fatherMatched,
      dobMatched,
      wardMatched,
    };

    if (!best || scored.confidence > best.confidence) {
      best = scored;
    }
  }

  if (!best || best.confidence < 35) {
    return {
      status: "none",
      confidence: best?.confidence ?? 0,
      candidateCount: meaningfulCount,
      nameMatched: false,
      fatherMatched: false,
      dobMatched: false,
      wardMatched: false,
      bestCandidate: null,
    };
  }

  const isVerified =
    (best.nameMatched && best.dobMatched) ||
    (best.nameMatched && best.fatherMatched && (best.wardMatched || best.dobMatched)) ||
    best.confidence >= 82;

  const status: VoterMatchStatus = isVerified
    ? "verified"
    : best.confidence >= 45
      ? "probable"
      : "none";

  return {
    status,
    confidence: best.confidence,
    candidateCount: meaningfulCount,
    nameMatched: best.nameMatched,
    fatherMatched: best.fatherMatched,
    dobMatched: best.dobMatched,
    wardMatched: best.wardMatched,
    bestCandidate: status === "none" ? null : best,
  };
}

/**
 * Generates a ready-to-send 1-click WhatsApp congratulations message + wa.me link
 * containing the approved member's official QR verification / ID card link.
 */
export function buildMemberWhatsAppCongrats(
  app: Pick<
    MembershipApplication,
    | "application_id"
    | "full_name"
    | "ward"
    | "whatsapp_number"
    | "mobile_normalized"
    | "mobile"
  >,
  origin = "https://ncpbakalia.vercel.app"
): {
  waUrl: string | null;
  phoneDisplay: string | null;
  isDedicatedWhatsapp: boolean;
  verifyUrl: string;
  messageText: string;
} {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const verifyUrl = `${cleanOrigin}/verify/${encodeURIComponent(
    app.application_id
  )}`;

  const wardLabel = getWardLabelBn(app.ward);
  const messageText = [
    `আসসালামু আলাইকুম ${app.full_name},`,
    `অভিনন্দন! জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটির (${wardLabel}) সদস্য হিসেবে আপনার আবেদনটি (${app.application_id}) অনুমোদিত হয়েছে।`,
    "",
    "আপনার ডিজিটাল সদস্য কার্ড ও অনলাইন যাচাই লিংক:",
    verifyUrl,
    "",
    "— জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি, চট্টগ্রাম।",
  ].join("\n");

  const dedicatedWa = app.whatsapp_number
    ? normalizeBangladeshMobile(app.whatsapp_number)
    : null;
  const fallbackMobile = normalizeBangladeshMobile(
    app.mobile_normalized || app.mobile
  );
  const chosenBdPhone = dedicatedWa || fallbackMobile;

  if (!chosenBdPhone) {
    return {
      waUrl: null,
      phoneDisplay: null,
      isDedicatedWhatsapp: false,
      verifyUrl,
      messageText,
    };
  }

  const intlPhone = `88${chosenBdPhone}`;
  const waUrl = `https://wa.me/${intlPhone}?text=${encodeURIComponent(
    messageText
  )}`;

  return {
    waUrl,
    phoneDisplay: chosenBdPhone,
    isDedicatedWhatsapp: Boolean(dedicatedWa),
    verifyUrl,
    messageText,
  };
}
