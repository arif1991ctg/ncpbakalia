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
  description: string;
}> = [
  {
    key: "members",
    label: "কমিটি সদস্য (যোগ, সম্পাদনা ও ছবি)",
    description: "নতুন সদস্য যোগ, তথ্য সম্পাদনা, ক্রম পরিবর্তন ও ছবি আপলোড",
  },
  {
    key: "news",
    label: "সংবাদ ও আপডেট",
    description: "সংবাদ লেখা, সম্পাদনা ও প্রকাশনার জন্য পাঠানো",
  },
  {
    key: "notices_programs",
    label: "নোটিশ ও কর্মসূচি",
    description: "সাংগঠনিক নোটিশ ও কর্মসূচি তৈরি ও সম্পাদনা",
  },
  {
    key: "ticker",
    label: "চলমান ঘোষণা বার",
    description: "হোমপেজের চলমান ঘোষণা বার পরিচালনা",
  },
  {
    key: "gallery",
    label: "ফটো গ্যালারি",
    description: "ফটো গ্যালারিতে ছবি যোগ ও পরিচালনা",
  },
  {
    key: "messages",
    label: "নাগরিক বার্তা",
    description: "যোগাযোগ ফর্ম থেকে আসা বার্তা দেখা ও স্ট্যাটাস পরিবর্তন",
  },
  {
    key: "membership",
    label: "সদস্যপদ আবেদন (Join NCP)",
    description: "নতুন সদস্য আবেদন পর্যালোচনা, স্ট্যাটাস, নোট ও এক্সপোর্ট",
  },
  {
    key: "voter_list",
    label: "ভোটার তালিকা যাচাই (ইসি)",
    description: "ইসি ভোটার তালিকায় স্মার্ট সার্চ, স্লিপ প্রিন্ট ও সদস্য মিল দেখা (সুপার এডমিন অনুমোদিত)",
  },
  {
    key: "treasury",
    label: "কোষাধ্যক্ষ ও আর্থিক তহবিল",
    description: "আয়-ব্যয় লেজার, মাসিক চাঁদা, ওয়ালেট, ডিজিটাল রসিদ ও অডিট রিপোর্ট",
  },
  {
    key: "hero",
    label: "হিরো ব্যানার",
    description: "হোমপেজের প্রধান ব্যানার ও ছবি পরিবর্তন",
  },
  {
    key: "settings",
    label: "সাইট সেটিংস ও পরিচিতি",
    description: "সংগঠন পরিচিতি, ঠিকানা, ইমেইল ও সোশ্যাল লিংক",
  },
  {
    key: "approve_publish",
    label: "সরাসরি প্রকাশ ও অনুমোদন",
    description: "অন্যদের পাঠানো তথ্য অনুমোদন এবং সরাসরি ওয়েবসাইটে প্রকাশ",
  },
  {
    key: "users",
    label: "লগইন ইউজার ও ভূমিকা নিয়ন্ত্রণ",
    description: "লগইন ইউজার তৈরি, রোল নির্ধারণ ও অনুমতি টিক/আনটিক",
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
  defaultDesignation: string;
  description: string;
}> = [
  {
    value: "super_admin",
    label: "সুপার এডমিন",
    defaultDesignation: "সুপার এডমিন",
    description: "সর্বোচ্চ ক্ষমতা + সকল ইউজার ও সুপার এডমিন অ্যাকাউন্ট নিয়ন্ত্রণ",
  },
  {
    value: "treasurer",
    label: "কোষাধ্যক্ষ",
    defaultDesignation: "কোষাধ্যক্ষ",
    description:
      "স্বতন্ত্র আর্থিক তহবিল ড্যাশবোর্ড: আয়-ব্যয় ভাউচার, মাসিক চাঁদা, ডিজিটাল রসিদ ও অডিট রিপোর্ট",
  },
  {
    value: "admin",
    label: "এডমিন",
    defaultDesignation: "এডমিন",
    description:
      "বিভাগীয় কাজ ও খসড়া তৈরি (যেকোনো প্রকাশ, পরিবর্তন ও ডিলিট সুপার এডমিনের অনুমোদনসাপেক্ষ)",
  },
  {
    value: "office_secretary",
    label: "দপ্তর সম্পাদক",
    defaultDesignation: "দপ্তর সম্পাদক",
    description:
      "নোটিশ, কর্মসূচি, ঘোষণা বার ও নাগরিক বার্তা (টিক দিলে অতিরিক্ত অনুমতি পাবে)",
  },
  {
    value: "press_secretary",
    label: "প্রচার ও প্রকাশনা সম্পাদক",
    defaultDesignation: "প্রচার ও প্রকাশনা সম্পাদক",
    description:
      "সংবাদ, ফটো গ্যালারি ও ঘোষণা বার (টিক দিলে অতিরিক্ত অনুমতি পাবে)",
  },
  {
    value: "editor",
    label: "সম্পাদক / কাস্টম",
    defaultDesignation: "সম্পাদক",
    description: "টিক মার্ক অনুযায়ী নির্ধারিত বিভাগসমূহ পরিচালনা",
  },
];

export function getRoleLabelBn(role: AdminRole): string {
  return ROLE_META_OPTIONS.find((r) => r.value === role)?.label ?? role;
}
