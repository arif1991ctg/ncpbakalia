import type { NewsCategory, NoticePriority, ProgramStatus } from "@/types/database";

const BENGALI_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toBengaliDigits(input: string | number): string {
  return String(input).replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)] ?? digit);
}

const BENGALI_MONTHS = [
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

const BENGALI_WEEKDAYS = [
  "রবিবার",
  "সোমবার",
  "মঙ্গলবার",
  "বুধবার",
  "বৃহস্পতিবার",
  "শুক্রবার",
  "শনিবার",
];

export function formatBengaliDate(
  dateInput: string | Date | null | undefined,
  options?: { includeWeekday?: boolean; includeTime?: boolean }
): string {
  if (!dateInput) return "";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "";

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  const parts = formatter.formatToParts(date);
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  const day = toBengaliDigits(getPart("day"));
  const monthIdx = Math.max(0, Number(getPart("month")) - 1);
  const month = BENGALI_MONTHS[monthIdx] ?? "";
  const year = toBengaliDigits(getPart("year"));

  let result = `${day} ${month} ${year}`;

  if (options?.includeWeekday) {
    const weekdayMap: Record<string, string> = {
      Sun: BENGALI_WEEKDAYS[0],
      Mon: BENGALI_WEEKDAYS[1],
      Tue: BENGALI_WEEKDAYS[2],
      Wed: BENGALI_WEEKDAYS[3],
      Thu: BENGALI_WEEKDAYS[4],
      Fri: BENGALI_WEEKDAYS[5],
      Sat: BENGALI_WEEKDAYS[6],
    };
    const wd = weekdayMap[getPart("weekday")] ?? "";
    if (wd) {
      result = `${wd}, ${result}`;
    }
  }

  if (options?.includeTime) {
    const hour12 = Number(getPart("hour"));
    const period = getPart("dayPeriod");
    const hour24 =
      period === "PM" ? (hour12 === 12 ? 12 : hour12 + 12) : hour12 === 12 ? 0 : hour12;
    const hour = toBengaliDigits(hour12);
    const minute = toBengaliDigits(getPart("minute"));

    let dayPeriodBn = "রাত";
    if (hour24 >= 5 && hour24 < 12) dayPeriodBn = "সকাল";
    else if (hour24 >= 12 && hour24 < 15) dayPeriodBn = "দুপুর";
    else if (hour24 >= 15 && hour24 < 18) dayPeriodBn = "বিকাল";
    else if (hour24 >= 18 && hour24 < 20) dayPeriodBn = "সন্ধ্যা";

    result = `${result} • ${dayPeriodBn} ${hour}:${minute}`;
  }

  return result;
}

export function getDayMonthPartsBn(dateInput: string | Date): {
  day: string;
  month: string;
  year: string;
} {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) {
    return { day: "—", month: "", year: "" };
  }
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  const parts = formatter.formatToParts(date);
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  const monthIdx = Math.max(0, Number(getPart("month")) - 1);
  return {
    day: toBengaliDigits(getPart("day").padStart(2, "0")),
    month: BENGALI_MONTHS[monthIdx] ?? "",
    year: toBengaliDigits(getPart("year")),
  };
}

export function estimateReadingTimeBn(text: string): string {
  const plain = text
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z0-9#]+;/gi, " ")
    .trim();
  const words = plain.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 180));
  return `${toBengaliDigits(minutes)} মিনিট পাঠ`;
}

export function createSlug(title: string): string {
  const ascii = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]+/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = Date.now().toString(36).slice(-4);

  // Produce clean, shareable ASCII slugs (avoiding %E0%A6... encoded URLs)
  if (!ascii || ascii.length < 3) {
    return `news-${datePart}-${suffix}`;
  }
  return `${ascii.slice(0, 64)}-${suffix}`;
}

export function sanitizeCustomSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]+/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

const CUSTOM_CATEGORY_PALETTE = [
  { bg: "bg-sky-50", text: "text-sky-800", border: "border-sky-200" },
  { bg: "bg-amber-50", text: "text-amber-800", border: "border-amber-200" },
  { bg: "bg-indigo-50", text: "text-indigo-800", border: "border-indigo-200" },
  { bg: "bg-violet-50", text: "text-violet-800", border: "border-violet-200" },
  { bg: "bg-orange-50", text: "text-orange-800", border: "border-orange-200" },
] as const;

export function getCategoryStyle(category: NewsCategory | string): {
  bg: string;
  text: string;
  border: string;
} {
  switch (category) {
    case "জাতীয় রাজনীতি":
      return {
        bg: "bg-[#006A4E]/10",
        text: "text-[#006A4E]",
        border: "border-[#006A4E]/25",
      };
    case "এনসিপি সংবাদ":
      return {
        bg: "bg-[#E63946]/10",
        text: "text-[#C81E2B]",
        border: "border-[#E63946]/25",
      };
    case "চট্টগ্রাম সংবাদ":
      return {
        bg: "bg-emerald-50",
        text: "text-emerald-800",
        border: "border-emerald-200",
      };
    case "বাকলিয়া সংবাদ":
      return {
        bg: "bg-teal-50",
        text: "text-teal-800",
        border: "border-teal-200",
      };
    case "সাংগঠনিক কার্যক্রম":
      return {
        bg: "bg-slate-100",
        text: "text-slate-700",
        border: "border-slate-200",
      };
    default: {
      const clean = (category ?? "").trim();
      let hash = 0;
      for (let i = 0; i < clean.length; i++) {
        hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
      }
      return CUSTOM_CATEGORY_PALETTE[hash % CUSTOM_CATEGORY_PALETTE.length]!;
    }
  }
}

export function getPriorityMeta(priority: NoticePriority): {
  label: string;
  badgeClass: string;
} {
  switch (priority) {
    case "urgent":
      return {
        label: "অতি জরুরি",
        badgeClass: "bg-[#E63946] text-white",
      };
    case "important":
      return {
        label: "গুরুত্বপূর্ণ",
        badgeClass: "bg-amber-500 text-white",
      };
    default:
      return {
        label: "সাধারণ নোটিশ",
        badgeClass: "bg-[#006A4E] text-white",
      };
  }
}

export function getProgramStatusMeta(status: ProgramStatus): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case "ongoing":
      return {
        label: "চলমান কর্মসূচি",
        badgeClass: "bg-[#E63946]/15 text-[#C81E2B] border border-[#E63946]/30",
      };
    case "completed":
      return {
        label: "সম্পন্ন হয়েছে",
        badgeClass: "bg-slate-100 text-slate-700 border border-slate-200",
      };
    default:
      return {
        label: "আসন্ন কর্মসূচি",
        badgeClass: "bg-[#006A4E]/10 text-[#006A4E] border border-[#006A4E]/25",
      };
  }
}
