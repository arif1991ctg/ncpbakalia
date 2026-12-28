import type {
  BloodGroup,
  BloodRequestStatus,
  BloodRequestUrgency,
  MembershipWard,
} from "@/types/database";

export const BLOOD_DONATION_COOLDOWN_DAYS = 90;

export const BLOOD_GROUPS: ReadonlyArray<BloodGroup> = [
  "O+",
  "A+",
  "B+",
  "AB+",
  "O-",
  "A-",
  "B-",
  "AB-",
];

export const BLOOD_GROUP_OPTIONS: ReadonlyArray<{
  value: BloodGroup;
  label: string;
  rare?: boolean;
}> = [
  { value: "O+", label: "O+ (ও পজিটিভ)" },
  { value: "A+", label: "A+ (এ পজিটিভ)" },
  { value: "B+", label: "B+ (বি পজিটিভ)" },
  { value: "AB+", label: "AB+ (এবি পজিটিভ)" },
  { value: "O-", label: "O- (ও নেগেটিভ)", rare: true },
  { value: "A-", label: "A- (এ নেগেটিভ)", rare: true },
  { value: "B-", label: "B- (বি নেগেটিভ)", rare: true },
  { value: "AB-", label: "AB- (এবি নেগেটিভ)", rare: true },
];

export const BLOOD_GROUP_SET = new Set<string>(BLOOD_GROUPS);

export const BLOOD_COMPATIBILITY: Record<
  BloodGroup,
  {
    canReceiveFrom: BloodGroup[];
    canDonateTo: BloodGroup[];
    noteBn: string;
  }
> = {
  "O-": {
    canReceiveFrom: ["O-"],
    canDonateTo: ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
    noteBn: "সর্বজনীন ডোনার — জরুরি অবস্থায় যেকোনো গ্রুপে রক্ত দিতে পারে",
  },
  "O+": {
    canReceiveFrom: ["O-", "O+"],
    canDonateTo: ["O+", "A+", "B+", "AB+"],
    noteBn: "সকল পজিটিভ গ্রুপের রোগীকে রক্ত দিতে পারে",
  },
  "A-": {
    canReceiveFrom: ["O-", "A-"],
    canDonateTo: ["A-", "A+", "AB-", "AB+"],
    noteBn: "A এবং AB গ্রুপের পজিটিভ/নেগেটিভ রোগীকে দিতে পারে",
  },
  "A+": {
    canReceiveFrom: ["O-", "O+", "A-", "A+"],
    canDonateTo: ["A+", "AB+"],
    noteBn: "A+ এবং AB+ রোগীদের জন্য উপযোগী",
  },
  "B-": {
    canReceiveFrom: ["O-", "B-"],
    canDonateTo: ["B-", "B+", "AB-", "AB+"],
    noteBn: "B এবং AB গ্রুপের পজিটিভ/নেগেটিভ রোগীকে দিতে পারে",
  },
  "B+": {
    canReceiveFrom: ["O-", "O+", "B-", "B+"],
    canDonateTo: ["B+", "AB+"],
    noteBn: "B+ এবং AB+ রোগীদের জন্য উপযোগী",
  },
  "AB-": {
    canReceiveFrom: ["O-", "A-", "B-", "AB-"],
    canDonateTo: ["AB-", "AB+"],
    noteBn: "সকল নেগেটিভ গ্রুপ থেকে নিতে পারে; বিরল গ্রুপ",
  },
  "AB+": {
    canReceiveFrom: ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
    canDonateTo: ["AB+"],
    noteBn: "সর্বজনীন গ্রহীতা — যেকোনো গ্রুপের রক্ত গ্রহণ করতে পারে",
  },
};

export const BLOOD_REQUEST_URGENCY_META: Record<
  BloodRequestUrgency,
  { labelBn: string; shortBn: string; badgeClass: string; rank: number }
> = {
  critical: {
    labelBn: "অতি জরুরি (এখনই প্রয়োজন)",
    shortBn: "অতি জরুরি",
    badgeClass: "border-rose-300 bg-rose-100 text-rose-900",
    rank: 0,
  },
  urgent: {
    labelBn: "জরুরি (২৪ ঘণ্টার মধ্যে)",
    shortBn: "জরুরি",
    badgeClass: "border-amber-300 bg-amber-100 text-amber-900",
    rank: 1,
  },
  scheduled: {
    labelBn: "নির্ধারিত অপারেশন / থ্যালাসেমিয়া",
    shortBn: "নির্ধারিত",
    badgeClass: "border-sky-300 bg-sky-100 text-sky-900",
    rank: 2,
  },
};

export const BLOOD_REQUEST_STATUS_META: Record<
  BloodRequestStatus,
  { labelBn: string; badgeClass: string; descriptionBn: string }
> = {
  open: {
    labelBn: "ডোনার খোঁজা হচ্ছে",
    badgeClass: "border-rose-300 bg-rose-100 text-rose-900",
    descriptionBn:
      "আপনার রক্তের আবেদন গৃহীত হয়েছে। উপযুক্ত ডোনারদের সাথে সমন্বয় করা হচ্ছে।",
  },
  coordinating: {
    labelBn: "ডোনারের সাথে যোগাযোগ চলছে",
    badgeClass: "border-amber-300 bg-amber-100 text-amber-900",
    descriptionBn:
      "আমাদের স্বেচ্ছাসেবক সমন্বয়ক সম্ভাব্য ডোনারের সাথে কথা বলছেন।",
  },
  fulfilled: {
    labelBn: "রক্তদান সম্পন্ন",
    badgeClass: "border-emerald-300 bg-emerald-100 text-emerald-900",
    descriptionBn:
      "রক্তদাতা সমন্বয় সফল হয়েছে। দ্রুত সুস্থতা কামনা করছি।",
  },
  closed: {
    labelBn: "নিষ্পত্তি / বন্ধ",
    badgeClass: "border-slate-300 bg-slate-100 text-slate-700",
    descriptionBn: "আবেদনটি সম্পন্ন বা বন্ধ হিসেবে চিহ্নিত হয়েছে।",
  },
};

export interface VerifiedBloodBank {
  id: string;
  nameBn: string;
  nameEn: string;
  areaBn: string;
  phone: string;
  altPhone?: string;
  hoursBn: string;
  noteBn: string;
}

export const CHATTOGRAM_BLOOD_BANKS: ReadonlyArray<VerifiedBloodBank> = [
  {
    id: "sandhani-cmch",
    nameBn: "সন্ধানী (চমেক হাসপাতাল ইউনিট)",
    nameEn: "Sandhani CMCH Unit",
    areaBn: "চট্টগ্রাম মেডিকেল কলেজ হাসপাতাল, পাঁচলাইশ",
    phone: "031-616625",
    hoursBn: "২৪/৭ জরুরি সেবা",
    noteBn: "ক্রস-ম্যাচিং ও নিরাপদ রক্ত সংগ্রহ সহায়তায় নির্ভরযোগ্য ছাত্র-চিকিৎসক সংগঠন।",
  },
  {
    id: "red-crescent-ctg",
    nameBn: "ফাতেমা বেগম রেড ক্রিসেন্ট রক্ত কেন্দ্র",
    nameEn: "Fatema Begum Red Crescent Blood Center",
    areaBn: "৩৯৫ আন্দরকিল্লা, চট্টগ্রাম (বাকলিয়া সংলগ্ন)",
    phone: "031-620926",
    altPhone: "01815-850533",
    hoursBn: "২৪/৭ খোলা",
    noteBn: "রেড ক্রিসেন্ট পরিচালিত স্ক্রিনিং-নিশ্চিত ব্লাড ব্যাংক ও জরুরি সরবরাহ কেন্দ্র।",
  },
  {
    id: "quantum-blood-ctg",
    nameBn: "কোয়ান্টাম ব্লাড ল্যাব (চট্টগ্রাম)",
    nameEn: "Quantum Blood Lab, Chattogram",
    areaBn: "আগ্রাবাদ / চকবাজার সমন্বয় হটলাইন, চট্টগ্রাম",
    phone: "01714-010869",
    altPhone: "09610-998777",
    hoursBn: "২৪ ঘণ্টা জরুরি হটলাইন",
    noteBn: "হোল ব্লাড, প্ল্যাটিলেট ও প্লাজমা কম্পোনেন্ট সংগ্রহের জরুরি ল্যাব।",
  },
];

export const VALID_BLOOD_WARDS: ReadonlyArray<MembershipWard> = [
  "Ward 17",
  "Ward 18",
  "Ward 19",
  "Ward 35",
];

const BLOOD_WARD_SET = new Set<string>(VALID_BLOOD_WARDS);

export function validateBloodGroup(raw: unknown): BloodGroup | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return null;
  return BLOOD_GROUP_SET.has(cleaned) ? (cleaned as BloodGroup) : null;
}

export function validateBloodWard(raw: unknown): MembershipWard | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return BLOOD_WARD_SET.has(trimmed) ? (trimmed as MembershipWard) : null;
}

export interface BloodEligibilityResult {
  eligible: boolean;
  daysSince: number | null;
  daysRemaining: number;
  nextEligibleDate: string | null;
}

/**
 * Evaluates whether a blood donor has passed the 90-day recovery window
 * from their last recorded blood donation date.
 */
export function isBloodDonorEligible(
  lastDonationDate?: string | null,
  referenceNow = new Date()
): BloodEligibilityResult {
  if (!lastDonationDate || typeof lastDonationDate !== "string") {
    return {
      eligible: true,
      daysSince: null,
      daysRemaining: 0,
      nextEligibleDate: null,
    };
  }

  const parsed = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(lastDonationDate.trim())
      ? `${lastDonationDate.trim()}T00:00:00Z`
      : lastDonationDate.trim()
  );
  if (Number.isNaN(parsed.getTime())) {
    return {
      eligible: true,
      daysSince: null,
      daysRemaining: 0,
      nextEligibleDate: null,
    };
  }

  const diffMs = referenceNow.getTime() - parsed.getTime();
  if (diffMs < 0) {
    return {
      eligible: true,
      daysSince: 0,
      daysRemaining: 0,
      nextEligibleDate: null,
    };
  }

  const daysSince = Math.floor(diffMs / 86_400_000);
  if (daysSince >= BLOOD_DONATION_COOLDOWN_DAYS) {
    return {
      eligible: true,
      daysSince,
      daysRemaining: 0,
      nextEligibleDate: null,
    };
  }

  const daysRemaining = BLOOD_DONATION_COOLDOWN_DAYS - daysSince;
  const nextDate = new Date(
    parsed.getTime() + BLOOD_DONATION_COOLDOWN_DAYS * 86_400_000
  );
  return {
    eligible: false,
    daysSince,
    daysRemaining,
    nextEligibleDate: nextDate.toISOString().slice(0, 10),
  };
}
