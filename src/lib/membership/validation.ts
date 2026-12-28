import { validateBloodGroup } from "@/lib/blood/constants";
import type {
  BloodGroup,
  MembershipIdentityType,
  MembershipInterest,
  MembershipProfession,
  MembershipStatus,
  MembershipWard,
} from "@/types/database";

export const MEMBERSHIP_WARD_OPTIONS: ReadonlyArray<{
  value: MembershipWard;
  label: string;
  shortLabel: string;
}> = [
  { value: "Ward 17", label: "ওয়ার্ড ১৭ (Ward 17)", shortLabel: "ওয়ার্ড ১৭" },
  { value: "Ward 18", label: "ওয়ার্ড ১৮ (Ward 18)", shortLabel: "ওয়ার্ড ১৮" },
  { value: "Ward 19", label: "ওয়ার্ড ১৯ (Ward 19)", shortLabel: "ওয়ার্ড ১৯" },
  { value: "Ward 35", label: "ওয়ার্ড ৩৫ (Ward 35)", shortLabel: "ওয়ার্ড ৩৫" },
];

export const MEMBERSHIP_PROFESSION_OPTIONS: ReadonlyArray<{
  value: MembershipProfession;
  label: string;
}> = [
  { value: "Student", label: "শিক্ষার্থী (Student)" },
  { value: "Business", label: "ব্যবসা (Business)" },
  { value: "Service Holder", label: "চাকরিজীবী (Service Holder)" },
  { value: "Teacher", label: "শিক্ষক (Teacher)" },
  { value: "Other", label: "অন্যান্য (Other)" },
];

export const MEMBERSHIP_INTEREST_OPTIONS: ReadonlyArray<{
  value: MembershipInterest;
  label: string;
  description: string;
}> = [
  {
    value: "General Membership",
    label: "সাধারণ সদস্যপদ (General Membership)",
    description: "জাতীয় নাগরিক পার্টির নীতি ও আদর্শের সাথে আনুষ্ঠানিক সম্পৃক্ততা",
  },
  {
    value: "Volunteer Activities",
    label: "স্বেচ্ছাসেবামূলক কার্যক্রম (Volunteer Activities)",
    description: "নাগরিক সেবা, মানবিক সহায়তা ও স্থানীয় স্বেচ্ছাসেবা কার্যক্রম",
  },
  {
    value: "Organizational Activities",
    label: "সাংগঠনিক কার্যক্রম (Organizational Activities)",
    description: "ওয়ার্ড ও থানা পর্যায়ের সাংগঠনিক সভা, প্রচারণা ও সমন্বয়",
  },
];

export const MEMBERSHIP_STATUS_META: Record<
  MembershipStatus,
  {
    labelBn: string;
    labelEn: string;
    badgeClass: string;
    descriptionBn: string;
  }
> = {
  pending: {
    labelBn: "অপেক্ষমাণ (Pending)",
    labelEn: "Pending",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-200",
    descriptionBn:
      "আপনার আবেদনটি সফলভাবে গৃহীত হয়েছে এবং প্রাথমিক পর্যালোচনার অপেক্ষায় রয়েছে।",
  },
  under_review: {
    labelBn: "পর্যালোচনাধীন (Under Review)",
    labelEn: "Under Review",
    badgeClass: "bg-sky-100 text-sky-900 border-sky-200",
    descriptionBn:
      "বাকলিয়া থানা কমিটির দায়িত্বশীল টিম বর্তমানে আপনার আবেদনের তথ্য যাচাই করছে।",
  },
  approved: {
    labelBn: "অনুমোদিত (Approved)",
    labelEn: "Approved",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-200",
    descriptionBn:
      "অভিনন্দন! আপনার সদস্যপদ আবেদন অনুমোদিত হয়েছে। শীঘ্রই পরবর্তী নির্দেশনা জানানো হবে।",
  },
  rejected: {
    labelBn: "অনুমোদিত হয়নি (Rejected)",
    labelEn: "Rejected",
    badgeClass: "bg-red-100 text-red-900 border-red-200",
    descriptionBn:
      "যাচাই-বাছাই শেষে বর্তমান ধাপে এই আবেদনটি অনুমোদন করা সম্ভব হয়নি। বিস্তারিত জানতে দপ্তরে যোগাযোগ করুন।",
  },
};

export function getWardLabelBn(ward: string): string {
  return (
    MEMBERSHIP_WARD_OPTIONS.find((w) => w.value === ward)?.label ?? ward
  );
}

export function getProfessionLabelBn(profession: string): string {
  return (
    MEMBERSHIP_PROFESSION_OPTIONS.find((p) => p.value === profession)?.label ??
    profession
  );
}

export function getInterestLabelBn(interest: string): string {
  return (
    MEMBERSHIP_INTEREST_OPTIONS.find((i) => i.value === interest)?.label ??
    interest
  );
}

const BN_TO_EN_DIGITS: Record<string, string> = {
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9",
};

export function convertBengaliToAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BN_TO_EN_DIGITS[ch] ?? ch);
}

export function normalizeBangladeshMobile(raw: string): string | null {
  const ascii = convertBengaliToAsciiDigits(raw).trim();
  const stripped = ascii.replace(/[\s\-().]/g, "");

  let normalized = stripped;
  if (normalized.startsWith("+880")) {
    normalized = "0" + normalized.slice(4);
  } else if (normalized.startsWith("880")) {
    normalized = "0" + normalized.slice(3);
  }

  if (!/^01[3-9]\d{8}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function normalizeApplicationId(raw: string): string {
  return convertBengaliToAsciiDigits(raw).trim().toUpperCase().replace(/\s+/g, "");
}

function getDhakaTodayParts(now = new Date()): {
  year: number;
  month: number;
  day: number;
} {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const year = Number(parts.find((p) => p.type === "year")?.value);
    const month = Number(parts.find((p) => p.type === "month")?.value);
    const day = Number(parts.find((p) => p.type === "day")?.value);
    if (year && month && day) return { year, month, day };
  } catch {}
  return {
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
    day: now.getUTCDate(),
  };
}

export function calculateAgeFromDob(
  dobStr: string,
  now = new Date()
): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobStr.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1920 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  // Validate real calendar date (e.g., reject Feb 30)
  const testDate = new Date(Date.UTC(year, month - 1, day));
  if (
    testDate.getUTCFullYear() !== year ||
    testDate.getUTCMonth() + 1 !== month ||
    testDate.getUTCDate() !== day
  ) {
    return null;
  }

  const today = getDhakaTodayParts(now);
  let age = today.year - year;
  if (today.month < month || (today.month === month && today.day < day)) {
    age -= 1;
  }

  if (age < 0 || age > 120) return null;
  return age;
}

export function validateIdentityNumberInput(
  identityType: MembershipIdentityType,
  rawNumber: string
): { valid: boolean; normalizedDigits: string | null; error?: string } {
  const trimmed = convertBengaliToAsciiDigits(rawNumber).replace(/[\s-]/g, "").trim();

  if (identityType === "none" || !trimmed) {
    return { valid: true, normalizedDigits: null };
  }

  if (!/^\d+$/.test(trimmed)) {
    return {
      valid: false,
      normalizedDigits: null,
      error: "পরিচয়পত্র নম্বরে শুধুমাত্র সংখ্যা লিখুন।",
    };
  }

  if (identityType === "nid") {
    if (![10, 13, 17].includes(trimmed.length)) {
      return {
        valid: false,
        normalizedDigits: null,
        error: "সঠিক জাতীয় পরিচয়পত্র (NID) নম্বর ১০, ১৩ অথবা ১৭ সংখ্যার হতে হবে।",
      };
    }
    return { valid: true, normalizedDigits: trimmed };
  }

  if (identityType === "brc") {
    if (trimmed.length !== 17) {
      return {
        valid: false,
        normalizedDigits: null,
        error: "সঠিক জন্ম নিবন্ধন সনদ (BRC) নম্বর ১৭ সংখ্যার হতে হবে।",
      };
    }
    return { valid: true, normalizedDigits: trimmed };
  }

  return { valid: true, normalizedDigits: null };
}

export interface RawMembershipFormInput {
  full_name?: unknown;
  father_name?: unknown;
  mother_name?: unknown;
  date_of_birth?: unknown;
  photo_url?: unknown;
  identity_type?: unknown;
  identity_number?: unknown;
  mobile?: unknown;
  whatsapp_mode?: unknown;
  whatsapp_number?: unknown;
  email?: unknown;
  present_address?: unknown;
  area_name?: unknown;
  ward?: unknown;
  profession?: unknown;
  interested_in?: unknown;
  blood_group?: unknown;
  wants_to_donate_blood?: unknown;
  previous_involvement?: unknown;
  motivation?: unknown;
  consent_accepted?: unknown;
  website_url?: unknown;
}

export interface ValidatedMembershipInput {
  full_name: string;
  father_name: string | null;
  mother_name: string | null;
  date_of_birth: string;
  age_at_submission: number;
  photo_url: string;
  identity_type: MembershipIdentityType;
  identity_digits: string | null;
  mobile_raw: string;
  mobile_normalized: string;
  is_mobile_whatsapp: boolean;
  whatsapp_number: string | null;
  email: string | null;
  present_address: string;
  area_name: string;
  ward: MembershipWard;
  profession: MembershipProfession;
  interested_in: MembershipInterest;
  blood_group: BloodGroup | null;
  wants_to_donate_blood: boolean;
  previous_involvement: string | null;
  motivation: string | null;
  consent_accepted: true;
}

export type ValidationResult =
  | { valid: true; data: ValidatedMembershipInput }
  | {
      valid: false;
      statusCode: number;
      message: string;
      fieldErrors: Partial<Record<keyof RawMembershipFormInput, string>>;
    };

function cleanStr(val: unknown, maxLen: number): string {
  return typeof val === "string" ? val.trim().slice(0, maxLen) : "";
}

export function validateMembershipApplicationInput(
  raw: RawMembershipFormInput
): ValidationResult {
  const fieldErrors: Partial<Record<keyof RawMembershipFormInput, string>> = {};

  const fullName = cleanStr(raw.full_name, 120);
  const fatherName = cleanStr(raw.father_name, 120);
  const motherName = cleanStr(raw.mother_name, 120);
  const dob = cleanStr(raw.date_of_birth, 20);
  const photoUrl = cleanStr(raw.photo_url, 500);

  const rawIdType = cleanStr(raw.identity_type, 10);
  const identityType: MembershipIdentityType =
    rawIdType === "nid" || rawIdType === "brc" ? rawIdType : "none";
  const rawIdNumber = cleanStr(raw.identity_number, 30);

  const rawMobile = cleanStr(raw.mobile, 30);
  const normalizedMobile = normalizeBangladeshMobile(rawMobile);
  const rawWaMode = cleanStr(raw.whatsapp_mode, 10);
  const whatsappMode: "same" | "other" | "none" =
    rawWaMode === "other" || rawWaMode === "none" ? rawWaMode : "same";
  const rawWaNumber = cleanStr(raw.whatsapp_number, 30);
  const normalizedWaOther = normalizeBangladeshMobile(rawWaNumber);
  const email = cleanStr(raw.email, 160);
  const presentAddress = cleanStr(raw.present_address, 300);
  const areaName = cleanStr(raw.area_name, 120);

  const wardRaw = cleanStr(raw.ward, 20);
  const professionRaw = cleanStr(raw.profession, 40);
  const interestRaw = cleanStr(raw.interested_in, 60);
  const bloodGroupRaw = cleanStr(raw.blood_group, 10);
  const parsedBloodGroup = validateBloodGroup(bloodGroupRaw);
  const wantsToDonateBlood =
    Boolean(parsedBloodGroup) && raw.wants_to_donate_blood === true;
  const previousInvolvement = cleanStr(raw.previous_involvement, 600);
  const motivation = cleanStr(raw.motivation, 1000);
  const consentAccepted = raw.consent_accepted === true;

  if (fullName.length < 2) {
    fieldErrors.full_name = "অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।";
  }

  if (
    !photoUrl ||
    !photoUrl.startsWith("https://res.cloudinary.com/") ||
    /\s/.test(photoUrl)
  ) {
    fieldErrors.photo_url =
      "অনুগ্রহ করে আবেদনকারীর স্পষ্ট ছবি আপলোড করুন (ছবি আপলোড করা বাধ্যতামূলক)।";
  }

  const age = calculateAgeFromDob(dob);
  if (age === null) {
    fieldErrors.date_of_birth = "অনুগ্রহ করে সঠিক জন্মতারিখ নির্বাচন করুন।";
  } else if (age < 18) {
    fieldErrors.date_of_birth =
      "পূর্ণাঙ্গ সদস্যপদের জন্য আবেদনকারীর বয়স কমপক্ষে ১৮ বছর হতে হবে।";
  }

  const idCheck = validateIdentityNumberInput(identityType, rawIdNumber);
  if (!idCheck.valid && idCheck.error) {
    fieldErrors.identity_number = idCheck.error;
  }

  if (!normalizedMobile) {
    fieldErrors.mobile =
      "সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন (যেমন: 018XXXXXXXX বা +88018XXXXXXXX)।";
  }

  let resolvedWhatsapp: string | null = null;
  let isMobileWhatsapp = false;
  if (whatsappMode === "same") {
    isMobileWhatsapp = true;
    resolvedWhatsapp = normalizedMobile;
  } else if (whatsappMode === "other") {
    if (!normalizedWaOther) {
      fieldErrors.whatsapp_number =
        "সঠিক বাংলাদেশি হোয়াটসঅ্যাপ নম্বর লিখুন অথবা অন্য অপশন নির্বাচন করুন।";
    } else {
      resolvedWhatsapp = normalizedWaOther;
    }
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.email = "সঠিক ইমেইল ঠিকানা লিখুন অথবা ঘরটি খালি রাখুন।";
  }

  if (bloodGroupRaw && !parsedBloodGroup) {
    fieldErrors.blood_group = "সঠিক রক্তের গ্রুপ নির্বাচন করুন।";
  }

  if (presentAddress.length < 5) {
    fieldErrors.present_address =
      "অনুগ্রহ করে আপনার বর্তমান ঠিকানা বিস্তারিত লিখুন।";
  }

  if (areaName.length < 2) {
    fieldErrors.area_name = "অনুগ্রহ করে আপনার এলাকার নাম লিখুন।";
  }

  const validWard = MEMBERSHIP_WARD_OPTIONS.find((w) => w.value === wardRaw);
  if (!validWard) {
    fieldErrors.ward =
      "অনুগ্রহ করে ওয়ার্ড ১৭, ১৮, ১৯ অথবা ৩৫ থেকে আপনার ওয়ার্ড নির্বাচন করুন।";
  }

  const validProfession = MEMBERSHIP_PROFESSION_OPTIONS.find(
    (p) => p.value === professionRaw
  );
  if (!validProfession) {
    fieldErrors.profession = "অনুগ্রহ করে আপনার পেশা নির্বাচন করুন।";
  }

  const validInterest = MEMBERSHIP_INTEREST_OPTIONS.find(
    (i) => i.value === interestRaw
  );
  if (!validInterest) {
    fieldErrors.interested_in =
      "অনুগ্রহ করে আপনার সাংগঠনিক আগ্রহের ক্ষেত্র নির্বাচন করুন।";
  }

  if (!consentAccepted) {
    fieldErrors.consent_accepted =
      "আবেদন জমা দেওয়ার জন্য তথ্যের সঠিকতা ও গোপনীয়তা নীতিতে সম্মতি প্রদান বাধ্যতামূলক।";
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstMsg =
      fieldErrors.date_of_birth && age !== null && age < 18
        ? "পূর্ণাঙ্গ সদস্যপদের জন্য আবেদনকারীর বয়স কমপক্ষে ১৮ বছর হতে হবে। ১৮ বছরের কম বয়সী আবেদনকারীর আবেদন এই ফর্মে গ্রহণযোগ্য নয়।"
        : Object.values(fieldErrors)[0] ||
          "অনুগ্রহ করে লাল চিহ্নিত ঘরগুলো সঠিকভাবে পূরণ করুন।";

    return {
      valid: false,
      statusCode: age !== null && age < 18 ? 422 : 400,
      message: firstMsg,
      fieldErrors,
    };
  }

  return {
    valid: true,
    data: {
      full_name: fullName,
      father_name: fatherName || null,
      mother_name: motherName || null,
      date_of_birth: dob,
      age_at_submission: age!,
      photo_url: photoUrl,
      identity_type: identityType,
      identity_digits: idCheck.normalizedDigits,
      mobile_raw: normalizedMobile!,
      mobile_normalized: normalizedMobile!,
      is_mobile_whatsapp: isMobileWhatsapp,
      whatsapp_number: resolvedWhatsapp,
      email: email || null,
      present_address: presentAddress,
      area_name: areaName,
      ward: validWard!.value,
      profession: validProfession!.value,
      interested_in: validInterest!.value,
      blood_group: parsedBloodGroup,
      wants_to_donate_blood: wantsToDonateBlood,
      previous_involvement: previousInvolvement || null,
      motivation: motivation || null,
      consent_accepted: true,
    },
  };
}

export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? "").replace(/\r?\n/g, " ");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
