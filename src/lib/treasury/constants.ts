import type {
  TreasuryAccountType,
  TreasuryTransactionStatus,
  TreasuryTransactionType,
} from "@/types/database";
import { toBengaliDigits } from "@/lib/utils/bengali";

export const TREASURY_ACCOUNT_TYPES: Array<{
  value: TreasuryAccountType;
  labelBn: string;
  shortBn: string;
  badgeCls: string;
}> = [
  {
    value: "cash",
    labelBn: "হাতে নগদ (Cash)",
    shortBn: "ক্যাশ",
    badgeCls: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  {
    value: "bkash",
    labelBn: "বিকাশ (bKash)",
    shortBn: "বিকাশ",
    badgeCls: "border-pink-200 bg-pink-50 text-pink-800",
  },
  {
    value: "nagad",
    labelBn: "নগদ (Nagad)",
    shortBn: "নগদ",
    badgeCls: "border-orange-200 bg-orange-50 text-orange-800",
  },
  {
    value: "bank",
    labelBn: "ব্যাংক অ্যাকাউন্ট",
    shortBn: "ব্যাংক",
    badgeCls: "border-sky-200 bg-sky-50 text-sky-800",
  },
  {
    value: "other",
    labelBn: "অন্যান্য ওয়ালেট",
    shortBn: "অন্যান্য",
    badgeCls: "border-slate-200 bg-slate-50 text-slate-700",
  },
];

export const TREASURY_INCOME_CATEGORIES = [
  { value: "monthly_dues", labelBn: "মাসিক সদস্য চাঁদা" },
  { value: "member_fee", labelBn: "সদস্যপদ / আইডি কার্ড ফি" },
  { value: "donation", labelBn: "দলীয় ও শুভানুধ্যায়ী অনুদান" },
  { value: "program_fund", labelBn: "বিশেষ কর্মসূচি তহবিল" },
  { value: "other_income", labelBn: "অন্যান্য আয়" },
] as const;

export const TREASURY_EXPENSE_CATEGORIES = [
  { value: "program_event", labelBn: "কর্মসূচি ও সভা-সমাবেশ" },
  { value: "printing_banner", labelBn: "ব্যানার, পোস্টার ও প্রিন্টিং" },
  { value: "sound_stage", labelBn: "মাইক, সাউন্ড ও মঞ্চ" },
  { value: "office_hospitality", labelBn: "অফিস ও আপ্যায়ন" },
  { value: "transport", labelBn: "যাতায়াত ও পরিবহন" },
  { value: "relief_support", labelBn: "মানবিক ও সাংগঠনিক সহায়তা" },
  { value: "digital_media", labelBn: "ডিজিটাল ও প্রচারণা" },
  { value: "other_expense", labelBn: "বিবিধ ব্যয়" },
] as const;

export const TREASURY_WARDS = [
  { value: "thana", labelBn: "থানা নির্বাহী কমিটি" },
  { value: "17", labelBn: "ওয়ার্ড ১৭ (পশ্চিম বাকলিয়া)" },
  { value: "18", labelBn: "ওয়ার্ড ১৮ (পূর্ব বাকলিয়া)" },
  { value: "19", labelBn: "ওয়ার্ড ১৯ (দক্ষিণ বাকলিয়া)" },
  { value: "35", labelBn: "ওয়ার্ড ৩৫ (বক্সিরহাট)" },
] as const;

export const TREASURY_STATUS_META: Record<
  TreasuryTransactionStatus,
  { labelBn: string; cls: string }
> = {
  posted: {
    labelBn: "চূড়ান্ত (Posted)",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  pending_approval: {
    labelBn: "সুপার এডমিন অনুমোদন বাকি",
    cls: "border-amber-300 bg-amber-50 text-amber-900",
  },
  voided: {
    labelBn: "বাতিল / রিভার্সড",
    cls: "border-red-200 bg-red-50 text-red-700",
  },
  rejected: {
    labelBn: "প্রত্যাখ্যাত",
    cls: "border-slate-300 bg-slate-100 text-slate-600",
  },
};

export const TREASURY_TYPE_META: Record<
  TreasuryTransactionType,
  { labelBn: string; sign: string; cls: string }
> = {
  income: {
    labelBn: "আয়",
    sign: "+",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  expense: {
    labelBn: "ব্যয়",
    sign: "−",
    cls: "border-rose-200 bg-rose-50 text-rose-800",
  },
  transfer: {
    labelBn: "ওয়ালেট ট্রান্সফার",
    sign: "⇄",
    cls: "border-sky-200 bg-sky-50 text-sky-800",
  },
};

const ALL_CATEGORIES = new Map<string, string>([
  ...TREASURY_INCOME_CATEGORIES.map((c) => [c.value, c.labelBn] as const),
  ...TREASURY_EXPENSE_CATEGORIES.map((c) => [c.value, c.labelBn] as const),
  ["wallet_transfer", "অভ্যন্তরীণ ওয়ালেট স্থানান্তর"],
  ["reversal_adjustment", "ভুল এন্ট্রি রিভার্সাল (সমন্বয়)"],
]);

export function getTreasuryCategoryLabelBn(category: string): string {
  return ALL_CATEGORIES.get(category) ?? category;
}

export function getTreasuryAccountTypeMeta(type: TreasuryAccountType) {
  return (
    TREASURY_ACCOUNT_TYPES.find((t) => t.value === type) ??
    TREASURY_ACCOUNT_TYPES[4]
  );
}

export function getTreasuryWardLabelBn(ward: string | null | undefined): string {
  if (!ward) return "সাধারণ";
  const found = TREASURY_WARDS.find((w) => w.value === ward);
  if (found) return found.labelBn;
  const digits = ward.replace(/\D/g, "");
  return digits ? `ওয়ার্ড ${toBengaliDigits(digits)}` : ward;
}

export function applyPostedTransactionToTotals(
  tx: {
    type: TreasuryTransactionType;
    amount: number;
    status: string;
    is_reversal?: boolean;
    reversal_of_type?: TreasuryTransactionType | null;
  },
  totals: { income: number; expense: number }
): void {
  if (tx.status !== "posted") return;
  const amt = Number(tx.amount ?? 0);
  if (tx.is_reversal) {
    if (tx.reversal_of_type === "income") totals.income -= amt;
    else if (tx.reversal_of_type === "expense") totals.expense -= amt;
    return;
  }
  if (tx.type === "income") totals.income += amt;
  else if (tx.type === "expense") totals.expense += amt;
}

export function formatBdt(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const abs = Math.abs(safe);
  const formatted = new Intl.NumberFormat("bn-BD", {
    maximumFractionDigits: 0,
  }).format(abs);
  return safe < 0 ? `−৳${formatted}` : `৳${formatted}`;
}

const BN_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];

export function formatMonthKeyBn(monthKey: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec((monthKey ?? "").trim());
  if (!m) return monthKey;
  const year = m[1];
  const monthIdx = Number(m[2]) - 1;
  const monthName = BN_MONTHS[monthIdx] ?? m[2];
  return `${monthName} ${toBengaliDigits(year)}`;
}

export function getCurrentDhakaDateIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function getCurrentMonthKey(): string {
  return getCurrentDhakaDateIso().slice(0, 7);
}

export function getRecentMonthKeys(count = 12): string[] {
  const nowStr = getCurrentDhakaDateIso();
  const [yStr, mStr] = nowStr.split("-");
  let year = Number(yStr);
  let month = Number(mStr);
  const list: string[] = [];
  for (let i = 0; i < count; i++) {
    list.push(`${year}-${String(month).padStart(2, "0")}`);
    month -= 1;
    if (month < 1) {
      month = 12;
      year -= 1;
    }
  }
  return list;
}

const BN_ONES = [
  "",
  "এক",
  "দুই",
  "তিন",
  "চার",
  "পাঁচ",
  "ছয়",
  "সাত",
  "আট",
  "নয়",
  "দশ",
  "এগারো",
  "বারো",
  "তেরো",
  "চৌদ্দ",
  "পনেরো",
  "ষোল",
  "সতেরো",
  "আঠারো",
  "উনিশ",
  "বিশ",
  "একুশ",
  "বাইশ",
  "তেইশ",
  "চব্বিশ",
  "পঁচিশ",
  "ছাব্বিশ",
  "সাতাশ",
  "আঠাশ",
  "উনত্রিশ",
  "ত্রিশ",
  "একত্রিশ",
  "বত্রিশ",
  "তেত্রিশ",
  "চৌত্রিশ",
  "পঁয়ত্রিশ",
  "ছত্রিশ",
  "সাঁইত্রিশ",
  "আটত্রিশ",
  "উনচল্লিশ",
  "চল্লিশ",
  "একচল্লিশ",
  "বিয়াল্লিশ",
  "তেতাল্লিশ",
  "চুয়াল্লিশ",
  "পঁয়তাল্লিশ",
  "ছেচল্লিশ",
  "সাতচল্লিশ",
  "আটচল্লিশ",
  "উনপঞ্চাশ",
  "পঞ্চাশ",
  "একান্ন",
  "বায়ান্ন",
  "তিপ্পান্ন",
  "চুয়ান্ন",
  "পঞ্চান্ন",
  "ছাপ্পান্ন",
  "সাতান্ন",
  "আটান্ন",
  "উনষাট",
  "ষাট",
  "একষট্টি",
  "বাষট্টি",
  "তেষট্টি",
  "চৌষট্টি",
  "পঁয়ষট্টি",
  "ছেষট্টি",
  "সাতষট্টি",
  "আটষট্টি",
  "উনসত্তর",
  "সত্তর",
  "একাত্তর",
  "বাহাত্তর",
  "তিয়াত্তর",
  "চুয়াত্তর",
  "পঁচাত্তর",
  "ছিয়াত্তর",
  "সাতাত্তর",
  "আটাত্তর",
  "উনআশি",
  "আশি",
  "একাশি",
  "বিরাশি",
  "তিরাশি",
  "চুরাশি",
  "পঁচাশি",
  "ছিয়াশি",
  "সাতাশি",
  "আটাশি",
  "উননব্বই",
  "নব্বই",
  "একানব্বই",
  "বিরানব্বই",
  "তিরানব্বই",
  "চুরানব্বই",
  "পঁচানব্বই",
  "ছিয়ানব্বই",
  "সাতানব্বই",
  "আটানব্বই",
  "নিরানব্বই",
];

function twoDigitBn(n: number): string {
  return BN_ONES[n] ?? String(n);
}

/**
 * Converts integer Taka amount to formal South Asian Bengali words (শত, হাজার, লক্ষ, কোটি).
 */
export function bdtToWordsBn(amount: number): string {
  const n = Math.floor(Math.abs(amount));
  if (!Number.isFinite(n) || n === 0) return "শূন্য টাকা মাত্র";
  if (n > 999999999) return `${toBengaliDigits(n)} টাকা মাত্র`;

  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;

  if (crore > 0) parts.push(`${twoDigitBn(crore)} কোটি`);
  if (lakh > 0) parts.push(`${twoDigitBn(lakh)} লক্ষ`);
  if (thousand > 0) parts.push(`${twoDigitBn(thousand)} হাজার`);
  if (hundred > 0) parts.push(`${twoDigitBn(hundred)} শত`);
  if (rest > 0) parts.push(twoDigitBn(rest));

  return `${parts.join(" ")} টাকা মাত্র`;
}
