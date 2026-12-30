import type { AdminPermissions } from "@/lib/auth/permissions";

export type AdminRole =
  | "super_admin"
  | "treasurer"
  | "admin"
  | "office_secretary"
  | "press_secretary"
  | "editor";

export type ApprovalStatus = "approved" | "pending" | "rejected";

export type NewsCategory = string;

export const NEWS_CATEGORIES: readonly string[] = [
  "জাতীয় রাজনীতি",
  "এনসিপি সংবাদ",
  "চট্টগ্রাম সংবাদ",
  "বাকলিয়া সংবাদ",
  "সাংগঠনিক কার্যক্রম",
];

export type NoticePriority = "normal" | "important" | "urgent";
export type ProgramStatus = "upcoming" | "ongoing" | "completed";
export type ContactMessageStatus = "unread" | "read" | "replied";

export interface AdminProfile {
  id: string;
  username?: string | null;
  full_name: string;
  email: string;
  email_verified?: boolean;
  email_verified_at?: string | null;
  role: AdminRole;
  designation: string | null;
  photo_url?: string | null;
  permissions?: AdminPermissions;
  session_version?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CoreValueItem {
  title: string;
  description: string;
}

export interface CommitteeUnitItem {
  name: string;
  focus: string;
  status: string;
}

export interface SiteSettings {
  id: string;
  organization_name_bn: string;
  organization_name_en: string;
  committee_name_bn: string;
  committee_name_en: string;
  location_bn: string;
  location_en: string;
  email: string;
  website: string;
  phone: string | null;
  office_address_bn: string | null;
  office_hours_bn: string | null;
  facebook_url: string | null;
  youtube_url: string | null;
  twitter_url: string | null;
  instagram_url: string | null;
  about_title_bn: string | null;
  about_subtitle_bn: string | null;
  about_content_bn: string | null;
  mission_bn: string | null;
  vision_bn: string | null;
  core_values: CoreValueItem[];
  committee_intro_title_bn: string | null;
  committee_intro_content_bn: string | null;
  committee_units: CommitteeUnitItem[];
  updated_at: string;
  updated_by: string | null;
}

export type PopupMode = "image" | "text" | "mixed" | "ad";
export type PopupFrequency = "once_per_session" | "once_per_day" | "always";

export interface HeroPopupConfig {
  enabled: boolean;
  mode: PopupMode;
  title: string;
  body: string;
  image_url: string | null;
  badge_label: string;
  cta_label: string;
  cta_url: string;
  frequency: PopupFrequency;
  delay_seconds: number;
  updated_at?: string;
}

export interface HeroSettings {
  id: string;
  badge_text: string | null;
  title: string;
  subtitle: string | null;
  description: string | null;
  background_image_url: string | null;
  slider_images?: string[];
  hero_mode?: "slider" | "single";
  slider_autoplay?: boolean;
  include_default_slides?: boolean;
  overlay_opacity: number;
  cta_about_label: string;
  cta_news_label: string;
  cta_contact_label: string;
  popup?: HeroPopupConfig | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
}

export interface SubmissionMeta {
  approval_status?: ApprovalStatus;
  submitted_by_id?: string | null;
  submitted_by_name?: string | null;
  submitted_by_designation?: string | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
}

export interface TickerMessage extends SubmissionMeta {
  id: string;
  text: string;
  tag: string;
  link_url: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface SeoFieldsMeta {
  seo_title_en?: string | null;
  seo_description_en?: string | null;
  seo_keywords?: string[] | null;
}

export interface NewsArticle extends SubmissionMeta, SeoFieldsMeta {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: NewsCategory;
  thumbnail_url: string | null;
  thumbnail_caption?: string | null;
  is_featured: boolean;
  is_published: boolean;
  published_at: string | null;
  author_name: string;
  author_id: string | null;
  views_count: number;
  created_at: string;
  updated_at: string;
}

export interface CommitteeMember {
  id: string;
  full_name: string;
  designation: string;
  designation_group: string;
  unit_name: string | null;
  photo_url: string | null;
  bio: string | null;
  phone: string | null;
  email: string | null;
  facebook_url: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface NoticeItem extends SubmissionMeta, SeoFieldsMeta {
  id: string;
  notice_number: string | null;
  title: string;
  summary: string | null;
  content: string;
  category: string;
  priority: NoticePriority;
  attachment_url: string | null;
  published_at: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProgramItem extends SubmissionMeta, SeoFieldsMeta {
  id: string;
  title: string;
  description: string;
  program_date: string;
  time_label: string | null;
  venue: string;
  category: string;
  status: ProgramStatus;
  image_url: string | null;
  organizer: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface GalleryImage extends SubmissionMeta {
  id: string;
  title: string;
  caption: string | null;
  category: string;
  image_url: string;
  event_date: string | null;
  display_order: number;
  is_published: boolean;
  created_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  reply_note?: string | null;
  reply_channel?: "email" | "phone" | "whatsapp" | "note" | null;
  replied_by_name?: string | null;
  replied_at?: string | null;
  created_at: string;
}

export type MembershipWard = "Ward 17" | "Ward 18" | "Ward 19" | "Ward 35";

export type MembershipProfession =
  | "Student"
  | "Business"
  | "Service Holder"
  | "Teacher"
  | "Other";

export type MembershipInterest =
  | "General Membership"
  | "Volunteer Activities"
  | "Organizational Activities";

export type MembershipStatus =
  | "pending"
  | "under_review"
  | "approved"
  | "rejected";

export type MembershipIdentityType = "none" | "nid" | "brc";

export interface MembershipEcSyncBackup {
  full_name: string;
  full_name_en: string | null;
  father_name: string | null;
  mother_name: string | null;
  date_of_birth: string;
  age_at_submission: number;
  ward: MembershipWard;
  area_name: string;
  present_address: string;
  profession: MembershipProfession;
  status: MembershipStatus;
  reviewed_by_id: string | null;
  reviewed_by_name: string | null;
  reviewed_by_role: AdminRole | null;
  reviewed_at: string | null;
  saved_at: string;
  saved_by: string;
}

export type BloodGroup =
  | "O+"
  | "A+"
  | "B+"
  | "AB+"
  | "O-"
  | "A-"
  | "B-"
  | "AB-";

export type BloodDonorSource = "volunteer" | "membership";
export type BloodDonorStatus = "active" | "paused";
export type BloodRequestUrgency = "critical" | "urgent" | "scheduled";
export type BloodRequestStatus =
  | "open"
  | "coordinating"
  | "fulfilled"
  | "closed";

export interface MembershipApplication {
  id: string;
  application_id: string;
  full_name: string;
  full_name_en?: string | null;
  father_name: string | null;
  mother_name: string | null;
  date_of_birth: string;
  age_at_submission: number;
  identity_type: MembershipIdentityType;
  identity_masked: string | null;
  has_identity_number: boolean;
  mobile: string;
  mobile_normalized: string;
  is_mobile_whatsapp?: boolean;
  whatsapp_number?: string | null;
  photo_url?: string | null;
  email: string | null;
  present_address: string;
  area_name: string;
  ward: MembershipWard;
  profession: MembershipProfession;
  interested_in: MembershipInterest;
  blood_group?: BloodGroup | null;
  wants_to_donate_blood?: boolean;
  last_blood_donation_date?: string | null;
  previous_involvement: string | null;
  motivation: string | null;
  ec_verified?: boolean;
  ec_voter_no?: string | null;
  ec_voter_id?: number | null;
  ec_verified_at?: string | null;
  ec_verified_by?: string | null;
  ec_sync_backup?: MembershipEcSyncBackup | null;
  consent_accepted: boolean;
  consent_at: string;
  status: MembershipStatus;
  admin_notes: string | null;
  reviewed_by_id: string | null;
  reviewed_by_name: string | null;
  reviewed_by_role: AdminRole | null;
  reviewed_at: string | null;
  is_deleted?: boolean;
  deleted_at?: string | null;
  deleted_by_id?: string | null;
  deleted_by_name?: string | null;
  delete_requested_by_name?: string | null;
  delete_requested_by_designation?: string | null;
  status_before_delete?: MembershipStatus | null;
  created_at: string;
  updated_at: string;
}

export type MembershipAuditAction =
  | "submitted"
  | "status_updated"
  | "note_updated"
  | "ec_synced"
  | "ec_rollback"
  | "identity_viewed"
  | "exported_csv"
  | "deleted"
  | "restored";

export interface MembershipAuditLog {
  id: string;
  application_doc_id: string | null;
  application_id: string;
  action: MembershipAuditAction;
  from_status: MembershipStatus | null;
  to_status: MembershipStatus | null;
  details: string;
  actor_id: string;
  actor_name: string;
  actor_role: string;
  created_at: string;
}

export type AuthorizationActionType =
  | "delete_membership"
  | "upsert_member"
  | "bulk_import_members"
  | "update_member_photo"
  | "reorder_members"
  | "delete_member"
  | "save_hero"
  | "save_settings"
  | "delete_news"
  | "delete_notice"
  | "delete_program"
  | "delete_ticker"
  | "delete_gallery"
  | "delete_message"
  | "toggle_publish_news"
  | "toggle_publish_ticker"
  | "toggle_publish_gallery";

export interface AdminAuthorizationRequest {
  id: string;
  action_type: AuthorizationActionType;
  module_label: string;
  action_label: string;
  target_collection: string;
  target_id: string | null;
  target_title: string;
  payload_json: string | null;
  status: "pending" | "approved" | "rejected";
  requested_by_id: string;
  requested_by_name: string;
  requested_by_designation: string;
  requested_by_role: AdminRole;
  reviewed_by_id: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export type ReviewableCollection =
  | "news_articles"
  | "notices"
  | "programs"
  | "ticker_messages"
  | "gallery_images";

export interface PendingReviewItem {
  id: string;
  collection: ReviewableCollection;
  typeLabel: string;
  title: string;
  subtitle: string;
  submittedByName: string;
  submittedByDesignation: string;
  createdAt: string;
  adminHref: string;
}

export interface AnalyticsSummary {
  totalViews: number;
  recent7DaysViews: number;
  dailyViews: Array<{
    date: string;
    views: number;
  }>;
  totalNews: number;
  publishedNews: number;
  totalMembers: number;
  totalNotices: number;
  totalPrograms: number;
  totalGallery: number;
  unreadMessages: number;
  pendingMembershipApplications?: number;
  totalMembershipApplications?: number;
  topNews: Array<{
    id: string;
    title: string;
    slug: string;
    category: string;
    views_count: number;
    published_at: string | null;
  }>;
  topPages: Array<{
    page_path: string;
    count: number;
  }>;
  categoryCounts: Array<{
    category: string;
    count: number;
  }>;
}

export interface QueryResult<T> {
  data: T;
  error: string | null;
  isConfigured: boolean;
}

export type TreasuryAccountType = "cash" | "bkash" | "nagad" | "bank" | "other";
export type TreasuryTransactionType = "income" | "expense" | "transfer";
export type TreasuryTransactionStatus =
  | "posted"
  | "pending_approval"
  | "voided"
  | "rejected";

export interface TreasuryAccount {
  id: string;
  name: string;
  account_type: TreasuryAccountType;
  holder_label: string | null;
  account_number_masked: string | null;
  current_balance: number;
  opening_balance: number;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface TreasuryTransaction {
  id: string;
  receipt_no: string;
  type: TreasuryTransactionType;
  status: TreasuryTransactionStatus;
  amount: number;
  category: string;
  title: string;
  notes: string | null;
  account_id: string;
  account_name: string;
  target_account_id: string | null;
  target_account_name: string | null;
  party_name: string | null;
  party_mobile: string | null;
  party_role: "leader" | "member" | "donor" | "vendor" | null;
  linked_person_type: "leader" | "member" | null;
  linked_person_id: string | null;
  ward: string | null;
  billing_month: string | null;
  program_tag: string | null;
  payment_ref: string | null;
  attachment_url: string | null;
  transaction_date: string;
  month_key: string;
  is_reversal?: boolean;
  reversal_of_tx_id?: string | null;
  reversal_of_receipt_no?: string | null;
  reversal_of_type?: TreasuryTransactionType | null;
  is_reversed?: boolean;
  reversed_by_tx_id?: string | null;
  reversed_by_receipt_no?: string | null;
  reversal_reason?: string | null;
  reversed_at?: string | null;
  reversed_by_name?: string | null;
  void_reason: string | null;
  voided_at: string | null;
  voided_by_name: string | null;
  created_by_id: string;
  created_by_name: string;
  created_by_role: AdminRole;
  approved_by_id: string | null;
  approved_by_name: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TreasurySettings {
  id: string;
  expense_approval_threshold: number;
  require_voucher_above: number;
  default_monthly_dues: number;
  locked_months: string[];
  next_receipt_seq: number;
  updated_at: string;
  updated_by: string | null;
}

export interface TreasuryAuditLog {
  id: string;
  action:
    | "income_posted"
    | "expense_posted"
    | "expense_queued"
    | "transfer_posted"
    | "tx_approved"
    | "tx_rejected"
    | "tx_voided"
    | "tx_reversed"
    | "account_saved"
    | "month_locked"
    | "month_unlocked"
    | "settings_updated";
  target_id: string | null;
  receipt_no: string | null;
  amount: number | null;
  summary: string;
  actor_id: string;
  actor_name: string;
  actor_role: string;
  created_at: string;
}

export interface TreasuryRosterPerson {
  id: string;
  kind: "leader" | "member";
  name: string;
  designationOrUnit: string;
  ward: string;
  mobile: string | null;
  code: string | null;
}

export interface BloodDonorRecord {
  id: string;
  full_name: string;
  blood_group: BloodGroup;
  mobile: string;
  mobile_normalized: string;
  ward: MembershipWard;
  area_name: string;
  last_donation_date: string | null;
  total_donations_recorded: number;
  status: BloodDonorStatus;
  source_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface BloodRequestRecord {
  id: string;
  tracking_id: string;
  patient_issue: string;
  blood_group: BloodGroup;
  bags_needed: number;
  urgency: BloodRequestUrgency;
  hospital_name: string;
  ward: MembershipWard;
  area_name: string;
  contact_name: string;
  contact_mobile: string;
  contact_mobile_normalized: string;
  status: BloodRequestStatus;
  coordinator_note: string | null;
  handled_by_name: string | null;
  created_at: string;
  updated_at: string;
  fulfilled_at: string | null;
}

export interface PublicBloodAppeal {
  id: string;
  tracking_id: string;
  blood_group: BloodGroup;
  bags_needed: number;
  urgency: BloodRequestUrgency;
  hospital_name: string;
  ward: MembershipWard;
  area_name: string;
  status: BloodRequestStatus;
  created_at: string;
}

export interface PublicBloodGroupStats {
  blood_group: BloodGroup;
  total_active: number;
  eligible_now: number;
  by_ward: Record<MembershipWard, { total: number; eligible: number }>;
}

export interface PublicBloodSummary {
  totalActiveDonors: number;
  totalEligibleNow: number;
  totalRequests: number;
  openRequestsCount: number;
  fulfilledRequestsCount: number;
  groups: PublicBloodGroupStats[];
  recentOpenAppeals: PublicBloodAppeal[];
}

export interface AdminUnifiedBloodDonor {
  key: string;
  source: BloodDonorSource;
  docId: string;
  applicationId: string | null;
  fullName: string;
  bloodGroup: BloodGroup;
  mobile: string;
  mobileNormalized: string;
  whatsappNumber: string | null;
  ward: MembershipWard;
  areaName: string;
  lastDonationDate: string | null;
  eligibleNow: boolean;
  daysUntilEligible: number;
  nextEligibleDate: string | null;
  isPaused: boolean;
  membershipApproved: boolean;
  updatedAt: string;
}
