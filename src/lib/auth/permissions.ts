import type { AdminProfile, AdminRole } from "@/types/database";

export type AdminPermissionKey =
  | "members"
  | "news"
  | "notices_programs"
  | "ticker"
  | "gallery"
  | "messages"
  | "membership"
  | "voter_list"
  | "treasury"
  | "hero"
  | "settings"
  | "approve_publish"
  | "users";

export type AdminPermissions = Record<AdminPermissionKey, boolean>;

export const ADMIN_PERMISSION_LIST: Array<{
  key: AdminPermissionKey;
  label: string;
  labelEn: string;
  description: string;
  descriptionEn: string;
}> = [
  {
    key: "members",
    label: "কমিটি সদস্য",
    labelEn: "Committee Members",
    description: "সদস্য যোগ, সম্পাদনা ও ছবি",
    descriptionEn: "Add, edit & photos",
  },
  {
    key: "news",
    label: "সংবাদ",
    labelEn: "News",
    description: "সংবাদ লেখা ও প্রকাশ",
    descriptionEn: "Write & publish",
  },
  {
    key: "notices_programs",
    label: "নোটিশ ও কর্মসূচি",
    labelEn: "Notices & Programs",
    description: "বিজ্ঞপ্তি ও কর্মসূচি পরিচালনা",
    descriptionEn: "Manage notices & events",
  },
  {
    key: "ticker",
    label: "ঘোষণা বার",
    labelEn: "Ticker",
    description: "চলমান ঘোষণা বার্তা",
    descriptionEn: "Breaking ticker messages",
  },
  {
    key: "gallery",
    label: "ফটো গ্যালারি",
    labelEn: "Photo Gallery",
    description: "কার্যক্রমের ছবি সংরক্ষণ",
    descriptionEn: "Event photos",
  },
  {
    key: "messages",
    label: "নাগরিক বার্তা",
    labelEn: "Citizen Inbox",
    description: "বার্তা দেখা ও উত্তর দেওয়া",
    descriptionEn: "View & reply to messages",
  },
  {
    key: "membership",
    label: "সদস্যপদ আবেদন",
    labelEn: "Membership",
    description: "আবেদন যাচাই ও অনুমোদন",
    descriptionEn: "Review & approve members",
  },
  {
    key: "voter_list",
    label: "ভোটার তালিকা",
    labelEn: "Voter List",
    description: "সার্চ, স্লিপ প্রিন্ট ও যাচাই",
    descriptionEn: "Search, print & verify",
  },
  {
    key: "treasury",
    label: "কোষাধ্যক্ষ",
    labelEn: "Treasury",
    description: "আয়-ব্যয়, চাঁদা ও অডিট",
    descriptionEn: "Accounts, dues & audit",
  },
  {
    key: "hero",
    label: "হিরো ব্যানার",
    labelEn: "Hero Banner",
    description: "ব্যানার ও পপআপ নিয়ন্ত্রণ",
    descriptionEn: "Banner slides & popup",
  },
  {
    key: "settings",
    label: "সাইট সেটিংস",
    labelEn: "Site Settings",
    description: "তথ্য, ঠিকানা ও লিংক",
    descriptionEn: "Org details & links",
  },
  {
    key: "approve_publish",
    label: "অনুমোদন",
    labelEn: "Approvals",
    description: "কন্টেন্ট অনুমোদন ও প্রকাশ",
    descriptionEn: "Approve & publish",
  },
  {
    key: "users",
    label: "ইউজার ও রোল",
    labelEn: "Users & Roles",
    description: "ইউজার ও অনুমতি পরিচালনা",
    descriptionEn: "Manage users & roles",
  },
];

export const ALL_TRUE_PERMISSIONS: AdminPermissions = {
  members: true,
  news: true,
  notices_programs: true,
  ticker: true,
  gallery: true,
  messages: true,
  membership: true,
  voter_list: true,
  treasury: true,
  hero: true,
  settings: true,
  approve_publish: true,
  users: true,
};

export const DEFAULT_ROLE_PERMISSIONS: Record<AdminRole, AdminPermissions> = {
  super_admin: { ...ALL_TRUE_PERMISSIONS },
  treasurer: {
    members: false,
    news: false,
    notices_programs: false,
    ticker: false,
    gallery: false,
    messages: false,
    membership: false,
    voter_list: false,
    treasury: true,
    hero: false,
    settings: false,
    approve_publish: false,
    users: false,
  },
  admin: {
    members: true,
    news: true,
    notices_programs: true,
    ticker: true,
    gallery: true,
    messages: true,
    membership: true,
    voter_list: false,
    treasury: false,
    hero: true,
    settings: true,
    approve_publish: false,
    users: false,
  },
  office_secretary: {
    members: false,
    news: false,
    notices_programs: true,
    ticker: true,
    gallery: false,
    messages: true,
    membership: false,
    voter_list: false,
    treasury: false,
    hero: false,
    settings: false,
    approve_publish: false,
    users: false,
  },
  press_secretary: {
    members: false,
    news: true,
    notices_programs: false,
    ticker: true,
    gallery: true,
    messages: false,
    membership: false,
    voter_list: false,
    treasury: false,
    hero: false,
    settings: false,
    approve_publish: false,
    users: false,
  },
  editor: {
    members: false,
    news: true,
    notices_programs: true,
    ticker: true,
    gallery: true,
    messages: false,
    membership: false,
    voter_list: false,
    treasury: false,
    hero: false,
    settings: false,
    approve_publish: false,
    users: false,
  },
};

export function getDefaultPermissionsForRole(role: AdminRole): AdminPermissions {
  const base = DEFAULT_ROLE_PERMISSIONS[role] ?? DEFAULT_ROLE_PERMISSIONS.editor;
  return { ...base };
}

export function resolveUserPermissions(
  role: AdminRole,
  raw?: Partial<Record<string, unknown>> | null
): AdminPermissions {
  if (role === "super_admin") {
    return { ...ALL_TRUE_PERMISSIONS };
  }

  const defaults = getDefaultPermissionsForRole(role);
  if (!raw || typeof raw !== "object") {
    return defaults;
  }

  const resolved: AdminPermissions = { ...defaults };
  for (const item of ADMIN_PERMISSION_LIST) {
    // Only Super Admin can hold final authorization / user administration powers
    if (item.key === "approve_publish" || item.key === "users") {
      resolved[item.key] = false;
      continue;
    }
    const val = raw[item.key];
    if (typeof val === "boolean") {
      resolved[item.key] = val;
    }
  }
  return resolved;
}

export type PermissionSubject =
  | Pick<AdminProfile, "role" | "permissions">
  | AdminRole;

export function isSuperAdminSubject(subject: PermissionSubject): boolean {
  const role = typeof subject === "string" ? subject : subject.role;
  return role === "super_admin";
}

export function hasPermission(
  subject: PermissionSubject,
  key: AdminPermissionKey
): boolean {
  if (typeof subject === "string") {
    if (key === "approve_publish" || key === "users") {
      return subject === "super_admin";
    }
    return Boolean(getDefaultPermissionsForRole(subject)[key]);
  }
  if (subject.role === "super_admin") return true;
  if (key === "approve_publish" || key === "users") return false;
  return resolveUserPermissions(subject.role, subject.permissions)[key];
}

export const ROLE_META_OPTIONS: Array<{
  value: AdminRole;
  label: string;
  labelEn: string;
  defaultDesignation: string;
  defaultDesignationEn: string;
  description: string;
  descriptionEn: string;
}> = [
  {
    value: "super_admin",
    label: "সুপার এডমিন",
    labelEn: "Super Admin",
    defaultDesignation: "সুপার এডমিন",
    defaultDesignationEn: "Super Admin",
    description: "পূর্ণ ক্ষমতা ও অনুমোদন",
    descriptionEn: "Full system control",
  },
  {
    value: "treasurer",
    label: "কোষাধ্যক্ষ",
    labelEn: "Treasurer",
    defaultDesignation: "কোষাধ্যক্ষ",
    defaultDesignationEn: "Treasurer",
    description: "তহবিল, চাঁদা, রসিদ ও অডিট",
    descriptionEn: "Funds, dues, receipts & audit",
  },
  {
    value: "admin",
    label: "এডমিন",
    labelEn: "Admin",
    defaultDesignation: "এডমিন",
    defaultDesignationEn: "Admin",
    description: "অনুমোদিত বিভাগ পরিচালনা",
    descriptionEn: "Manage assigned sections",
  },
  {
    value: "office_secretary",
    label: "দপ্তর সম্পাদক",
    labelEn: "Office Secretary",
    defaultDesignation: "দপ্তর সম্পাদক",
    defaultDesignationEn: "Office Secretary",
    description: "নোটিশ, কর্মসূচি ও ইনবক্স",
    descriptionEn: "Notices, programs & inbox",
  },
  {
    value: "press_secretary",
    label: "প্রচার ও প্রকাশনা সম্পাদক",
    labelEn: "Press & Publication Secretary",
    defaultDesignation: "প্রচার ও প্রকাশনা সম্পাদক",
    defaultDesignationEn: "Press & Publication Secretary",
    description: "সংবাদ, গ্যালারি ও ঘোষণা",
    descriptionEn: "News, gallery & ticker",
  },
  {
    value: "editor",
    label: "সম্পাদক",
    labelEn: "Editor",
    defaultDesignation: "সম্পাদক",
    defaultDesignationEn: "Editor",
    description: "কন্টেন্ট পরিচালনা",
    descriptionEn: "Manage assigned modules",
  },
];

export function getRoleLabelBn(role: AdminRole): string {
  return ROLE_META_OPTIONS.find((r) => r.value === role)?.label ?? role;
}

export function getRoleLabel(role: AdminRole, lang: "bn" | "en" = "bn"): string {
  const found = ROLE_META_OPTIONS.find((r) => r.value === role);
  if (!found) return role;
  return lang === "en" ? found.labelEn : found.label;
}
