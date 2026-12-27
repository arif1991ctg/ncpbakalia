"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  BellRing,
  Calendar,
  Eye,
  FileImage,
  Image as ImageIcon,
  Info,
  KeyRound,
  Landmark,
  Mail,
  Megaphone,
  Newspaper,
  SearchCheck,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCog,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  AdminAuthorizationRequest,
  AdminProfile,
  AnalyticsSummary,
  PendingReviewItem,
} from "@/types/database";
import type { TreasuryOverviewSnapshot } from "@/lib/data/treasury-queries";
import { getRoleLabel, hasPermission } from "@/lib/auth/permissions";
import { PendingApprovalsPanel } from "@/components/admin/PendingApprovalsPanel";
import { PendingAuthRequestsPanel } from "@/components/admin/PendingAuthRequestsPanel";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";
import { formatBdt } from "@/lib/treasury/constants";
import { getDayMonthPartsBn, toBengaliDigits } from "@/lib/utils/bengali";

function formatMoney(amount: number, isEn: boolean): string {
  if (!isEn) return formatBdt(amount);
  const abs = Math.abs(Math.round(amount));
  const formatted = `৳${abs.toLocaleString("en-IN")}`;
  return amount < 0 ? `-${formatted}` : formatted;
}

export function AdminDashboardClient({
  profile,
  todayBn,
  todayEn,
  stats,
  pendingItems,
  pendingAuthRequests,
  treasurySnapshot,
  hasTreasuryAccess,
  isApprover,
  isForbidden,
}: {
  profile: AdminProfile;
  todayBn: string;
  todayEn: string;
  stats: AnalyticsSummary;
  pendingItems: PendingReviewItem[];
  pendingAuthRequests: AdminAuthorizationRequest[];
  treasurySnapshot: TreasuryOverviewSnapshot | null;
  hasTreasuryAccess: boolean;
  isApprover: boolean;
  isForbidden: boolean;
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? n.toLocaleString("en-US") : toBengaliDigits(n));

  const role = profile.role;
  const roleLabel = getRoleLabel(role, lang);
  const displayDesignation =
    isEn || !profile.designation?.trim() ? roleLabel : profile.designation.trim();

  const canNews = hasPermission(profile, "news");
  const canNotices = hasPermission(profile, "notices_programs");
  const canTicker = hasPermission(profile, "ticker");
  const canGallery = hasPermission(profile, "gallery");
  const canMessages = hasPermission(profile, "messages");
  const canMembers = hasPermission(profile, "members");
  const canMembership = hasPermission(profile, "membership");
  const canHero = hasPermission(profile, "hero");
  const canUsers = hasPermission(profile, "users");
  const canSettings = hasPermission(profile, "settings");
  const canVoterList = hasPermission(profile, "voter_list");

  const totalPendingAuthorizations =
    pendingItems.length + pendingAuthRequests.length;
  const publishedRatio =
    stats.totalNews > 0
      ? Math.round((stats.publishedNews / stats.totalNews) * 100)
      : 0;

  const statCards = [
    {
      label: isEn ? "Total Page Views" : "মোট পেজ ভিউ",
      value: fmt(stats.totalViews),
      sub: isEn
        ? `${fmt(stats.recent7DaysViews)} views in last 7 days`
        : `গত ৭ দিনে ${fmt(stats.recent7DaysViews)} ভিউ`,
      progress:
        stats.totalViews > 0
          ? Math.min(
              100,
              Math.max(12, Math.round((stats.recent7DaysViews / stats.totalViews) * 100))
            )
          : 15,
      barColor: "bg-[#006A4E]",
      icon: Eye,
      iconBg: "bg-[#006A4E]/12 text-[#006A4E]",
      href: "/admin",
    },
    {
      label: isEn ? "Published News" : "প্রকাশিত সংবাদ",
      value: fmt(stats.publishedNews),
      sub: isEn
        ? `Total ${fmt(stats.totalNews)} articles (${publishedRatio}%)`
        : `মোট সংবাদ ${fmt(stats.totalNews)} টি (${fmt(publishedRatio)}%)`,
      progress: Math.max(8, publishedRatio),
      barColor: "bg-emerald-600",
      icon: Newspaper,
      iconBg: "bg-emerald-50 text-emerald-700",
      href: canNews ? "/admin/news" : "/admin",
    },
    {
      label: isEn ? "Committee Members" : "কমিটি সদস্য",
      value: fmt(stats.totalMembers),
      sub: isEn ? "Active listed leaders" : "তালিকাভুক্ত সক্রিয় নেতৃবৃন্দ",
      progress: Math.min(100, Math.max(20, stats.totalMembers * 2)),
      barColor: "bg-teal-600",
      icon: Users,
      iconBg: "bg-teal-50 text-teal-700",
      href: canMembers ? "/admin/members" : "/admin",
    },
    {
      label: isEn ? "Membership Apps" : "সদস্যপদ আবেদন",
      value: fmt(stats.pendingMembershipApplications ?? 0),
      sub: isEn
        ? `${fmt(stats.totalMembershipApplications ?? 0)} total (Pending)`
        : `মোট আবেদন ${fmt(stats.totalMembershipApplications ?? 0)} টি (অপেক্ষমাণ)`,
      progress:
        (stats.totalMembershipApplications ?? 0) > 0
          ? Math.min(
              100,
              Math.max(
                15,
                Math.round(
                  ((stats.pendingMembershipApplications ?? 0) /
                    Math.max(1, stats.totalMembershipApplications ?? 1)) *
                    100
                )
              )
            )
          : 10,
      barColor: "bg-[#E63946]",
      icon: UserPlus,
      iconBg: "bg-[#E63946]/12 text-[#E63946]",
      href: canMembership ? "/admin/membership" : "/admin",
    },
  ];

  const workspaceTiles = [
    {
      title: isEn ? "News & Updates" : "সংবাদ ও আপডেট",
      desc: isEn ? "Write & publish news" : "সংবাদ তৈরি ও প্রকাশনা",
      href: "/admin/news",
      icon: Newspaper,
      tone: "bg-emerald-50 text-[#006A4E]",
      allowed: canNews,
    },
    {
      title: isEn ? "Notices & Programs" : "নোটিশ ও কর্মসূচি",
      desc: isEn ? "Official notices & events" : "সাংগঠনিক বিজ্ঞপ্তি",
      href: "/admin/notices",
      icon: Bell,
      tone: "bg-red-50 text-[#E63946]",
      allowed: canNotices,
    },
    {
      title: isEn ? "Announcement Ticker" : "চলমান ঘোষণা",
      desc: isEn ? "Top breaking marquee" : "শীর্ষ টিকার বার্তা",
      href: "/admin/ticker",
      icon: Megaphone,
      tone: "bg-amber-50 text-amber-700",
      allowed: canTicker,
    },
    {
      title: isEn ? "Photo Gallery" : "ফটো গ্যালারি",
      desc: isEn ? "Event photo archive" : "কার্যক্রমের ছবি",
      href: "/admin/gallery",
      icon: ImageIcon,
      tone: "bg-purple-50 text-purple-700",
      allowed: canGallery,
    },
    {
      title: isEn ? "Photocard Maker" : "ফটোকার্ড মেকার",
      desc: isEn ? "1-click poster studio" : "কাস্টম পোস্টার তৈরি",
      href: "/admin/photocard",
      icon: FileImage,
      tone: "bg-amber-50 text-amber-800",
      allowed: true,
    },
    {
      title: isEn ? "Membership Apps" : "সদস্যপদ আবেদন",
      desc: isEn ? "Join NCP review & IDs" : "Join NCP যাচাই ও অনুমোদন",
      href: "/admin/membership",
      icon: UserPlus,
      tone: "bg-emerald-50 text-[#006A4E]",
      allowed: canMembership,
    },
    {
      title: isEn ? "Voter List Lookup" : "ভোটার তালিকা যাচাই",
      desc: isEn ? "Smart EC search & print" : "স্মার্ট সার্চ ও প্রিন্ট",
      href: "/admin/voter-lookup",
      icon: SearchCheck,
      tone: "bg-amber-50 text-[#004D38]",
      allowed: canVoterList,
    },
    {
      title: isEn ? "Treasury & Funds" : "কোষাধ্যক্ষ ও তহবিল",
      desc: isEn ? "Accounts, dues & audit (View)" : "আয়-ব্যয়, চাঁদা ও অডিট (দেখুন)",
      href: "/admin/treasury",
      icon: Landmark,
      tone: "bg-emerald-50 text-[#006A4E]",
      allowed: hasTreasuryAccess,
    },
    {
      title: isEn ? "Committee & Leaders" : "কমিটি ও নেতৃবৃন্দ",
      desc: isEn ? "Members & ID cards" : "সদস্য ও ছবি আপলোড",
      href: "/admin/members",
      icon: Users,
      tone: "bg-teal-50 text-teal-700",
      allowed: canMembers,
    },
    {
      title: isEn ? "Citizen Messages" : "নাগরিক বার্তা",
      desc: isEn ? "Contact form inbox" : "যোগাযোগ ইনবক্স",
      href: "/admin/messages",
      icon: Mail,
      tone: "bg-sky-50 text-sky-700",
      allowed: canMessages,
    },
    {
      title: isEn ? "Hero Banner" : "হিরো ব্যানার",
      desc: isEn ? "Banner slides & popup" : "হোম ব্যানার ও শিরোনাম",
      href: "/admin/hero",
      icon: Sparkles,
      tone: "bg-indigo-50 text-indigo-700",
      allowed: canHero,
    },
    {
      title: isEn ? "Users & Roles" : "ব্যবহারকারী ও রোল",
      desc: isEn ? "Permissions & passwords" : "টিক/আনটিক ও পাসওয়ার্ড",
      href: "/admin/users",
      icon: UserCog,
      tone: "bg-rose-50 text-[#C81E2B]",
      allowed: canUsers,
    },
    {
      title: isEn ? "Site Settings" : "সাইট সেটিংস",
      desc: isEn ? "Org bio, email & social" : "পরিচিতি, ইমেইল ও লিংক",
      href: "/admin/settings",
      icon: Settings,
      tone: "bg-slate-100 text-slate-700",
      allowed: canSettings,
    },
    {
      title: isEn ? "Security & Password" : "নিরাপত্তা ও পাসওয়ার্ড",
      desc: isEn ? "Your ID & password" : "নিজের ID ও পাসওয়ার্ড",
      href: "/admin/account",
      icon: KeyRound,
      tone: "bg-[#006A4E]/10 text-[#004D38]",
      allowed: true,
    },
  ].filter((t) => t.allowed);

  const maxDailyView = Math.max(1, ...stats.dailyViews.map((d) => d.views));
  const maxCategoryCount = Math.max(
    1,
    ...stats.categoryCounts.map((c) => c.count)
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      {isForbidden && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#E63946]/30 bg-red-50 px-3.5 py-3 text-xs text-red-900 sm:px-5 sm:py-4 sm:text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946] sm:h-5 sm:w-5" />
          <div className="min-w-0">
            <p className="font-bold">
              {isEn ? "Access Denied to This Section" : "এই বিভাগে প্রবেশের অনুমতি নেই"}
            </p>
            <p className="mt-0.5 text-[11px] text-red-800 sm:text-xs">
              {isEn
                ? "Please use the permitted workspace shortcuts and sidebar menu assigned to your role."
                : "আপনার বর্তমান পদবি ও টিক করা অনুমতি অনুযায়ী নিচের কাজের শর্টকাট ও মেনু ব্যবহার করুন।"}
            </p>
          </div>
        </div>
      )}

      {/* Modern Hero Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl border-t-[3px] border-[#E63946] bg-gradient-to-br from-[#002B1F] via-[#004D38] to-[#006A4E] p-3.5 text-white shadow-md sm:rounded-3xl sm:p-5">
        <div className="relative z-10 flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:gap-2 sm:text-xs">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 font-bold text-amber-200">
                <ShieldCheck className="h-3.5 w-3.5 text-[#FF6B74]" />
                <span>{displayDesignation}</span>
              </span>
              <span className="rounded-full bg-black/25 px-2.5 py-0.5 font-semibold text-emerald-100">
                {roleLabel}
              </span>
              {(isEn ? todayEn : todayBn) && (
                <span className="hidden rounded-full bg-white/10 px-2.5 py-0.5 text-emerald-100 sm:inline-block">
                  {isEn ? todayEn : todayBn}
                </span>
              )}
            </div>

            <h2 className="text-base font-extrabold tracking-tight text-white sm:text-2xl">
              {isEn ? `Welcome, ${profile.full_name}` : `স্বাগতম, ${profile.full_name}`}
            </h2>

            {/* Primary CTA Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-0.5 sm:flex sm:flex-wrap">
              {canNews && (
                <Link
                  href="/admin/news"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#004D38] shadow-xs transition active:scale-[0.98] hover:bg-emerald-50 sm:px-3.5 sm:py-2"
                >
                  <span>{isEn ? "+ New News" : "+ নতুন সংবাদ"}</span>
                </Link>
              )}
              {canNotices && (
                <Link
                  href="/admin/notices"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#E63946] px-3 py-1.5 text-xs font-bold text-white shadow-xs transition active:scale-[0.98] hover:bg-[#C81E2B] sm:px-3.5 sm:py-2"
                >
                  <span>{isEn ? "+ New Notice" : "+ নতুন নোটিশ"}</span>
                </Link>
              )}
              {canMembers && (
                <Link
                  href="/admin/members"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/12 px-3 py-1.5 text-xs font-bold text-white transition active:scale-[0.98] hover:bg-white/20 sm:px-3.5 sm:py-2"
                >
                  <span>{isEn ? "+ Members & Photo" : "+ সদস্য ও ছবি"}</span>
                </Link>
              )}
              <Link
                href="/admin/photocard"
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-amber-300 px-3 py-1.5 text-xs font-extrabold text-[#002B1F] shadow-xs transition active:scale-[0.98] hover:bg-amber-200 sm:px-3.5 sm:py-2"
              >
                <FileImage className="h-3.5 w-3.5" />
                <span>{isEn ? "+ Photocard" : "+ ফটোকার্ড"}</span>
              </Link>
              <Link
                href="/admin/account"
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-black/25 px-3 py-1.5 text-xs font-bold text-emerald-100 transition active:scale-[0.98] hover:bg-black/35 sm:px-3.5 sm:py-2"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>{isEn ? "Password / ID" : "পাসওয়ার্ড / ID"}</span>
              </Link>
            </div>
          </div>

          {/* Right Quick Summary Pill Strip */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:w-64 lg:shrink-0">
            <div className="rounded-xl border border-white/15 bg-white/10 p-2.5 sm:rounded-2xl sm:p-3.5">
              <div className="text-[10.5px] font-semibold text-emerald-200 sm:text-[11px]">
                {isEn ? "Active Committee" : "সক্রিয় কমিটি"}
              </div>
              <div className="mt-0.5 text-xl font-extrabold text-white sm:mt-1 sm:text-2xl">
                {fmt(stats.totalMembers)}
              </div>
              <div className="text-[10px] text-emerald-100/80">
                {isEn ? "Members" : "জন সদস্য"}
              </div>
            </div>

            <div className="rounded-xl border border-white/15 bg-white/10 p-2.5 sm:rounded-2xl sm:p-3.5">
              <div className="text-[10.5px] font-semibold text-emerald-200 sm:text-[11px]">
                {isApprover
                  ? isEn
                    ? "Pending Reviews"
                    : "অনুমোদন বাকি"
                  : isEn
                    ? "7-Day Views"
                    : "৭ দিনের ভিজিট"}
              </div>
              <div className="mt-0.5 text-xl font-extrabold text-white sm:mt-1 sm:text-2xl">
                {fmt(
                  isApprover ? totalPendingAuthorizations : stats.recent7DaysViews
                )}
              </div>
              <div className="text-[10px] text-emerald-100/80">
                {isApprover
                  ? isEn
                    ? "Awaiting approval"
                    : "টি অনুমোদন বাকি"
                  : isEn
                    ? "Page views"
                    : "বার প্রদর্শিত"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {!isApprover && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/85 px-4 py-3.5 text-sm text-amber-950 sm:px-5 sm:py-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="min-w-0">
            <p className="font-bold">
              {isEn
                ? "Super Admin Authorization Active"
                : "সুপার এডমিন অনুমোদন (Authorization) সক্রিয়"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-900">
              {isEn
                ? "Every post, edit, or deletion request you submit goes live after final approval from Super Admin."
                : "আপনার পাঠানো প্রতিটি পোস্ট, পরিবর্তন ও মুছে ফেলার অনুরোধ সুপার এডমিনের চূড়ান্ত অনুমোদনের পরই মূল ওয়েবসাইট ও ডাটাবেসে কার্যকর হবে।"}
            </p>
          </div>
        </div>
      )}

      {isApprover && (
        <div id="pending-authorizations" className="space-y-3">
          {/* Unified Notification Dashboard Strip */}
          <div className="space-y-2 rounded-2xl border border-[#DBE7E1] bg-white p-3 shadow-2xs sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-2 sm:space-y-0 sm:px-4 sm:py-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#004D38] sm:text-sm">
              <BellRing
                className={`h-4 w-4 shrink-0 ${
                  totalPendingAuthorizations > 0 ||
                  (stats.pendingMembershipApplications ?? 0) > 0 ||
                  stats.unreadMessages > 0
                    ? "text-[#E63946]"
                    : "text-[#006A4E]"
                }`}
              />
              <span>
                {isEn ? "Notification Summary" : "নোটিফিকেশন ড্যাশবোর্ড"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px] sm:flex sm:flex-wrap sm:items-center sm:text-xs">
              <a
                href="#pending-authorizations"
                className={`inline-flex items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 font-bold transition sm:justify-start sm:rounded-full sm:py-1 ${
                  pendingAuthRequests.length > 0
                    ? "border border-[#E63946]/30 bg-red-50 text-[#C81E2B]"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <span className="truncate">
                  {isEn ? "Auth Requests" : "অনুমোদন অনুরোধ"}
                </span>
                <span className="shrink-0">
                  {fmt(pendingAuthRequests.length)}
                </span>
              </a>

              <a
                href="#pending-authorizations"
                className={`inline-flex items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 font-bold transition sm:justify-start sm:rounded-full sm:py-1 ${
                  pendingItems.length > 0
                    ? "border border-amber-300 bg-amber-50 text-amber-900"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <span className="truncate">
                  {isEn ? "Content Review" : "পোস্ট অনুমোদন"}
                </span>
                <span className="shrink-0">{fmt(pendingItems.length)}</span>
              </a>

              <Link
                href="/admin/membership?status=pending"
                className={`inline-flex items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 font-bold transition sm:justify-start sm:rounded-full sm:py-1 ${
                  (stats.pendingMembershipApplications ?? 0) > 0
                    ? "border border-emerald-300 bg-emerald-50 text-[#004D38] hover:bg-emerald-100"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <span className="truncate">
                  {isEn ? "New Applications" : "নতুন আবেদন"}
                </span>
                <span className="shrink-0">
                  {fmt(stats.pendingMembershipApplications ?? 0)}
                </span>
              </Link>

              <Link
                href="/admin/messages"
                className={`inline-flex items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 font-bold transition sm:justify-start sm:rounded-full sm:py-1 ${
                  stats.unreadMessages > 0
                    ? "border border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <span className="truncate">
                  {isEn ? "Unread Messages" : "অপঠিত বার্তা"}
                </span>
                <span className="shrink-0">{fmt(stats.unreadMessages)}</span>
              </Link>
            </div>
          </div>

          <PendingAuthRequestsPanel items={pendingAuthRequests} />
          <PendingApprovalsPanel items={pendingItems} />

          {treasurySnapshot && treasurySnapshot.isConfigured && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-[#ECFDF5] via-[#F0FDFA] to-[#FFFBEB] px-4 py-3.5 shadow-2xs sm:px-5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#022C22] to-[#006A4E] text-amber-300 shadow-xs">
                  <Landmark className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#004D38] sm:text-sm">
                    <span>
                      {isEn
                        ? "Treasury & Funds Summary"
                        : "কোষাধ্যক্ষ ও তহবিল সারসংক্ষেপ"}
                    </span>
                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-extrabold text-sky-800">
                      {isEn ? "View Only" : "শুধুমাত্র দেখুন"}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                    <span>
                      {isEn ? "Total Balance:" : "মোট তহবিল:"}{" "}
                      <strong className="font-mono text-[#004D38]">
                        {formatMoney(treasurySnapshot.totalBalance, isEn)}
                      </strong>
                    </span>
                    <span>
                      {isEn ? "Monthly Income:" : "মাসিক আয়:"}{" "}
                      <strong className="font-mono text-emerald-700">
                        +{formatMoney(treasurySnapshot.monthIncome, isEn)}
                      </strong>
                    </span>
                    <span>
                      {isEn ? "Monthly Expense:" : "মাসিক ব্যয়:"}{" "}
                      <strong className="font-mono text-rose-700">
                        −{formatMoney(treasurySnapshot.monthExpense, isEn)}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/admin/treasury"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#004D38] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#003A2A]"
                >
                  <span>
                    {isEn ? "Open Treasury Panel" : "কোষাধ্যক্ষ প্যানেল দেখুন"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/admin/treasury/report?autoprint=1"
                  target="_blank"
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-[#004D38] transition hover:bg-emerald-50"
                >
                  <span>{isEn ? "Audit PDF" : "অডিট PDF"}</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modern KPI Stat Cards */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href + card.label}
              href={card.href}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white p-3 shadow-xs transition active:scale-[0.98] hover:border-[#006A4E]/45 hover:shadow-md sm:p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-[11px] font-bold text-slate-500 sm:text-xs">
                    {card.label}
                  </span>
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9 sm:rounded-xl ${card.iconBg}`}
                  >
                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </div>
                </div>
                <div className="mt-1.5 text-xl font-extrabold tracking-tight text-[#0D1B16] sm:mt-2.5 sm:text-3xl">
                  {card.value}
                </div>
                <div className="mt-0.5 truncate text-[10.5px] font-medium text-slate-500 sm:mt-1 sm:text-xs">
                  {card.sub}
                </div>
              </div>

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 sm:mt-3.5">
                <div
                  className={`h-full rounded-full transition-all ${card.barColor}`}
                  style={{ width: `${card.progress}%` }}
                />
              </div>
            </Link>
          );
        })}
      </section>

      {/* Personalized Quick Workspace Launchpad */}
      <section className="rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-xs sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2 sm:mb-4">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#0D1B16] sm:text-lg">
              {isEn ? "Quick Workspace Shortcuts" : "দ্রুত কাজের শর্টকাট"}
            </h3>
            <p className="truncate text-[11px] text-slate-500 sm:text-xs">
              {isEn
                ? "Jump directly into your permitted modules"
                : "আপনার অনুমোদিত বিভাগসমূহে সরাসরি প্রবেশ করুন"}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[#F4F8F6] px-2.5 py-1 text-[10.5px] font-bold text-[#006A4E] sm:text-[11px]">
            {isEn
              ? `${workspaceTiles.length} items`
              : `${toBengaliDigits(workspaceTiles.length)} টি`}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-5">
          {workspaceTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.href}
                href={tile.href}
                className="group flex flex-col justify-between rounded-2xl border border-[#DBE7E1]/80 bg-[#F9FBFA] p-3 transition active:scale-[0.98] hover:border-[#006A4E]/45 hover:bg-white hover:shadow-sm sm:p-3.5"
              >
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl transition group-hover:scale-105 sm:h-10 sm:w-10 ${tile.tone}`}
                >
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <div className="mt-2.5 sm:mt-3">
                  <div className="truncate text-xs font-bold text-[#0D1B16] group-hover:text-[#006A4E] sm:text-sm">
                    {tile.title}
                  </div>
                  <div className="mt-0.5 line-clamp-1 text-[10.5px] text-slate-500 sm:text-[11px]">
                    {tile.desc}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 7-Day Visitor Trend Chart + Inventory Summary */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-6 lg:col-span-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#006A4E]/10 text-[#006A4E]">
                <Activity className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0D1B16]">
                  {isEn
                    ? "7-Day Visitor Trend"
                    : "সাম্প্রতিক ৭ দিনের ভিজিটর প্রবণতা"}
                </h3>
                <p className="text-xs text-slate-500">
                  {isEn
                    ? "Daily website page view overview"
                    : "দৈনিক ওয়েবসাইট পেজ ভিউ চিত্র"}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#006A4E]">
              {isEn ? "Total:" : "মোট:"} {fmt(stats.recent7DaysViews)}
            </span>
          </div>

          {stats.dailyViews.length === 0 ? (
            <div className="rounded-xl bg-[#F4F8F6] p-6 text-center text-xs text-slate-500">
              {isEn
                ? "Collecting daily visitor statistics."
                : "দৈনিক ভিজিটর তথ্য সংগৃহীত হচ্ছে।"}
            </div>
          ) : (
            <div className="grid grid-cols-7 items-end gap-1.5 pt-2 sm:gap-3">
              {stats.dailyViews.map((day) => {
                const heightPct =
                  day.views > 0
                    ? Math.max(14, Math.round((day.views / maxDailyView) * 100))
                    : 6;
                const dObj = new Date(`${day.date}T12:00:00Z`);
                const enDay = String(dObj.getUTCDate());
                const enMonth = dObj.toLocaleDateString("en-US", {
                  month: "short",
                  timeZone: "UTC",
                });
                const { day: bnDay, month: bnMonth } = getDayMonthPartsBn(
                  `${day.date}T12:00:00Z`
                );

                return (
                  <div
                    key={day.date}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <span className="text-[10px] font-bold text-[#004D38] tabular-nums sm:text-xs">
                      {fmt(day.views)}
                    </span>
                    <div className="flex h-28 w-full items-end justify-center rounded-xl bg-[#F4F8F6] p-1 sm:h-32">
                      <div
                        className="w-full rounded-lg bg-gradient-to-t from-[#004D38] to-[#008C66] transition-all"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-center text-[10px] font-semibold text-slate-500">
                      {isEn ? enDay : bnDay}
                      <span className="hidden sm:inline">
                        {" "}
                        {isEn ? enMonth : bnMonth.slice(0, 3)}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Content Inventory Strip */}
        <div className="flex flex-col justify-between gap-3.5 lg:col-span-5">
          {[
            {
              label: isEn
                ? "Published & Draft Notices"
                : "মোট প্রকাশিত ও খসড়া নোটিশ",
              value: isEn
                ? `${fmt(stats.totalNotices)} notices`
                : `${toBengaliDigits(stats.totalNotices)} টি`,
              href: canNotices ? "/admin/notices" : "/admin",
              icon: Bell,
              tone: "bg-red-50 text-[#E63946]",
            },
            {
              label: isEn
                ? "Organizational Programs"
                : "মোট সাংগঠনিক কর্মসূচি",
              value: isEn
                ? `${fmt(stats.totalPrograms)} programs`
                : `${toBengaliDigits(stats.totalPrograms)} টি`,
              href: canNotices ? "/admin/notices" : "/admin",
              icon: Calendar,
              tone: "bg-emerald-50 text-[#006A4E]",
            },
            {
              label: isEn ? "Photo Gallery Archive" : "ফটো গ্যালারি সংরক্ষণ",
              value: isEn
                ? `${fmt(stats.totalGallery)} photos`
                : `${toBengaliDigits(stats.totalGallery)} টি ছবি`,
              href: canGallery ? "/admin/gallery" : "/admin",
              icon: ImageIcon,
              tone: "bg-teal-50 text-teal-700",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href + item.label}
                href={item.href}
                className="flex flex-1 items-center justify-between gap-3 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs transition hover:border-[#006A4E]/45 hover:shadow-sm sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.tone}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-500">
                      {item.label}
                    </div>
                    <div className="text-lg font-extrabold text-[#0D1B16]">
                      {item.value}
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </Link>
            );
          })}
        </div>
      </div>

      {/* Top News + Category & Popular Pages */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-6 lg:col-span-7">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-[#E63946]" />
            <h3 className="text-base font-bold text-[#0D1B16]">
              {isEn ? "Most Read News" : "সর্বাধিক পঠিত সংবাদসমূহ"}
            </h3>
          </div>
          {stats.topNews.length === 0 ? (
            <p className="rounded-xl bg-[#F4F8F6] p-5 text-sm text-slate-500">
              {isEn
                ? "No published articles yet."
                : "এখনো কোনো সংবাদ প্রকাশিত হয়নি।"}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.topNews.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F4F8F6] text-xs font-extrabold text-[#006A4E]">
                      {fmt(idx + 1)}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#0D1B16]">
                        {item.title}
                      </div>
                      <div className="text-xs font-medium text-[#006A4E]">
                        {item.category}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#F4F8F6] px-3 py-1 text-xs font-bold text-[#004D38]">
                    {fmt(item.views_count)} {isEn ? "views" : "ভিউ"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[#006A4E]" />
              <h3 className="text-base font-bold text-[#0D1B16]">
                {isEn ? "News by Category" : "বিভাগভিত্তিক সংবাদ"}
              </h3>
            </div>
            {stats.categoryCounts.length === 0 ? (
              <p className="text-sm text-slate-500">
                {isEn ? "No data available." : "কোনো তথ্য নেই।"}
              </p>
            ) : (
              <div className="space-y-3">
                {stats.categoryCounts.map((c) => (
                  <div key={c.category} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="truncate pr-2">{c.category}</span>
                      <span className="shrink-0 font-bold text-[#004D38]">
                        {fmt(c.count)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#006A4E] to-[#008C66]"
                        style={{
                          width: `${Math.round((c.count / maxCategoryCount) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-6">
            <h3 className="mb-3 text-base font-bold text-[#0D1B16]">
              {isEn
                ? "Popular Pages (Recent Visits)"
                : "জনপ্রিয় পাতাসমূহ (সাম্প্রতিক ভিজিট)"}
            </h3>
            {stats.topPages.length === 0 ? (
              <p className="text-sm text-slate-500">
                {isEn
                  ? "Collecting page visit metrics."
                  : "ভিজিটর তথ্য সংগৃহীত হচ্ছে।"}
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {stats.topPages.map((p) => (
                  <div
                    key={p.page_path}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#F4F8F6] px-3 py-2"
                  >
                    <span className="truncate font-mono text-slate-700">
                      {p.page_path}
                    </span>
                    <span className="shrink-0 font-bold text-[#006A4E]">
                      {fmt(p.count)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
