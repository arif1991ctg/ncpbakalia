export type CitizenIssueStatus = "received" | "in_progress" | "resolved";

export const CITIZEN_ISSUE_CATEGORIES = [
  "জলাবদ্ধতা ও ড্রেনেজ",
  "সড়ক ও চলাচল",
  "বর্জ্য ও পরিচ্ছন্নতা",
  "সড়কবাতি ও বিদ্যুৎ",
  "নিরাপত্তা ও চাঁদাবাজি",
  "স্বাস্থ্য ও ডেঙ্গু",
  "অন্যান্য",
] as const;

export type CitizenIssueCategory = (typeof CITIZEN_ISSUE_CATEGORIES)[number];

export const ISSUE_WARD_OPTIONS = [
  { value: "ward_17", labelBn: "১৭ নং ওয়ার্ড" },
  { value: "ward_18", labelBn: "১৮ নং ওয়ার্ড" },
  { value: "ward_19", labelBn: "১৯ নং ওয়ার্ড" },
  { value: "ward_35", labelBn: "৩৫ নং ওয়ার্ড" },
] as const;

export function getIssueWardLabelBn(ward: string): string {
  return ISSUE_WARD_OPTIONS.find((w) => w.value === ward)?.labelBn ?? ward;
}

export const CITIZEN_ISSUE_STATUS_META: Record<
  CitizenIssueStatus,
  { labelBn: string; badgeClass: string; dotClass: string }
> = {
  received: {
    labelBn: "গৃহীত",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  in_progress: {
    labelBn: "উদ্যোগ নেওয়া হয়েছে",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    dotClass: "bg-sky-500",
  },
  resolved: {
    labelBn: "সমাধান হয়েছে",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
  },
};

export interface PublicCitizenIssue {
  id: string;
  tracking_id: string;
  ward: string;
  category: string;
  title: string;
  area_name: string;
  description: string;
  before_photo_url: string | null;
  after_photo_url: string | null;
  status: CitizenIssueStatus;
  resolution_note: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

export interface AdminCitizenIssue extends PublicCitizenIssue {
  reporter_name: string | null;
  reporter_phone: string | null;
  is_public: boolean;
  admin_note: string | null;
}
