import React, { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  Eye,
  Newspaper,
  Users,
  Bell,
  Calendar,
  Image as ImageIcon,
  Mail,
  TrendingUp,
  ArrowRight,
  BarChart3,
  ShieldCheck,
  Info,
  AlertTriangle,
  BellRing,
  UserCog,
  KeyRound,
  Megaphone,
  Sparkles,
  Settings,
  Activity,
  UserPlus,
  FileImage,
  SearchCheck,
  Landmark,
} from "lucide-react";
import {
  canAccessGallery,
  canAccessMessages,
  canAccessNews,
  canAccessNoticesPrograms,
  canAccessTicker,
  canAccessTreasury,
  canApproveContent,
  canManageHero,
  canManageMembers,
  canManageMembership,
  canManageSiteConfig,
  canAccessVoterList,
  canManageUsers,
  getRoleLabelBn,
  isTreasurerRole,
  requireAdmin,
} from "@/lib/data/admin-auth";
import {
  getAdminAnalyticsSummary,
  getPendingApprovalsList,
} from "@/lib/data/admin-queries";
import { getPendingAuthorizationRequests } from "@/lib/data/authorization-requests";
import {
  getAdminTreasuryBundle,
  getAdminTreasuryOverviewSnapshot,
} from "@/lib/data/treasury-queries";
import { PendingApprovalsPanel } from "@/components/admin/PendingApprovalsPanel";
import { PendingAuthRequestsPanel } from "@/components/admin/PendingAuthRequestsPanel";
import { TreasuryManagerClient } from "@/components/admin/TreasuryManagerClient";
import { formatBdt } from "@/lib/treasury/constants";
import {
  formatBengaliDate,
  getDayMonthPartsBn,
  toBengaliDigits,
} from "@/lib/utils/bengali";

async function DashboardOverviewContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ error?: string }>;
}) {
  await connection();
  const session = await requireAdmin();
  const profile = session.profile;
  const role = profile.role;
  const isApprover = canApproveContent(profile);
  const displayDesignation =
    profile.designation?.trim() || getRoleLabelBn(role);
  const hasTreasuryAccess = canAccessTreasury(profile);

  // Dedicated Unique Treasury Dashboard Experience for Treasurer Login
  if (isTreasurerRole(profile) && hasTreasuryAccess) {
    const [treasuryBundle, resolvedSp] = await Promise.all([
      getAdminTreasuryBundle(),
      searchParamsPromise,
    ]);
    return (
      <div className="space-y-4 sm:space-y-5">
        {resolvedSp?.error === "forbidden" && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#E63946]/30 bg-red-50 px-4 py-3 text-xs text-red-900 sm:text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
            <div>
              <p className="font-bold">এই বিভাগে প্রবেশের অনুমতি নেই</p>
              <p className="mt-0.5 text-[11px] text-red-800">
                আপনার অ্যাকাউন্টটি শুধুমাত্র কোষাধ্যক্ষ ও আর্থিক তহবিল ব্যবস্থাপনার জন্য নির্ধারিত।
              </p>
            </div>
          </div>
        )}
        <TreasuryManagerClient
          bundle={treasuryBundle}
          canEdit={true}
          viewerRoleLabel={displayDesignation}
          currentUserName={profile.full_name}
          initialTab="overview"
        />
      </div>
    );
  }

  const todayBn = formatBengaliDate(new Date(), { includeWeekday: true });

  const [
    stats,
    pendingItems,
    pendingAuthRequests,
    resolvedSearchParams,
    treasurySnapshot,
  ] = await Promise.all([
    getAdminAnalyticsSummary(),
    isApprover ? getPendingApprovalsList() : Promise.resolve([]),
    isApprover ? getPendingAuthorizationRequests() : Promise.resolve([]),
    searchParamsPromise,
    hasTreasuryAccess
      ? getAdminTreasuryOverviewSnapshot()
      : Promise.resolve(null),
  ]);
  const totalPendingAuthorizations =
    pendingItems.length + pendingAuthRequests.length;

  const publishedRatio =
    stats.totalNews > 0
      ? Math.round((stats.publishedNews / stats.totalNews) * 100)
      : 0;

  const statCards = [
    {
      label: "মোট পেজ ভিউ",
      value: toBengaliDigits(stats.totalViews),
      sub: `গত ৭ দিনে ${toBengaliDigits(stats.recent7DaysViews)} ভিউ`,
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
      label: "প্রকাশিত সংবাদ",
      value: toBengaliDigits(stats.publishedNews),
      sub: `মোট সংবাদ ${toBengaliDigits(stats.totalNews)} টি (${toBengaliDigits(publishedRatio)}%)`,
      progress: Math.max(8, publishedRatio),
      barColor: "bg-emerald-600",
      icon: Newspaper,
      iconBg: "bg-emerald-50 text-emerald-700",
      href: canAccessNews(profile) ? "/admin/news" : "/admin",
    },
    {
      label: "কমিটি সদস্য",
      value: toBengaliDigits(stats.totalMembers),
      sub: "তালিকাভুক্ত সক্রিয় নেতৃবৃন্দ",
      progress: Math.min(100, Math.max(20, stats.totalMembers * 2)),
      barColor: "bg-teal-600",
      icon: Users,
      iconBg: "bg-teal-50 text-teal-700",
      href: canManageMembers(profile) ? "/admin/members" : "/admin",
    },
    {
      label: "সদস্যপদ আবেদন",
      value: toBengaliDigits(stats.pendingMembershipApplications ?? 0),
      sub: `মোট আবেদন ${toBengaliDigits(stats.totalMembershipApplications ?? 0)} টি (অপেক্ষমাণ)`,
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
      href: canManageMembership(profile) ? "/admin/membership" : "/admin",
    },
  ];

  const workspaceTiles = [
    {
      title: "সংবাদ ও আপডেট",
      desc: "সংবাদ তৈরি ও প্রকাশনা",
      href: "/admin/news",
      icon: Newspaper,
      tone: "bg-emerald-50 text-[#006A4E]",
      allowed: canAccessNews(profile),
    },
    {
      title: "নোটিশ ও কর্মসূচি",
      desc: "সাংগঠনিক বিজ্ঞপ্তি",
      href: "/admin/notices",
      icon: Bell,
      tone: "bg-red-50 text-[#E63946]",
      allowed: canAccessNoticesPrograms(profile),
    },
    {
      title: "চলমান ঘোষণা",
      desc: "শীর্ষ টিকার বার্তা",
      href: "/admin/ticker",
      icon: Megaphone,
      tone: "bg-amber-50 text-amber-700",
      allowed: canAccessTicker(profile),
    },
    {
      title: "ফটো গ্যালারি",
      desc: "কার্যক্রমের ছবি",
      href: "/admin/gallery",
      icon: ImageIcon,
      tone: "bg-purple-50 text-purple-700",
      allowed: canAccessGallery(profile),
    },
    {
      title: "ফটোকার্ড মেকার",
      desc: "কাস্টম পোস্টার তৈরি",
      href: "/admin/photocard",
      icon: FileImage,
      tone: "bg-amber-50 text-amber-800",
      allowed: true,
    },
    {
      title: "সদস্যপদ আবেদন",
      desc: "Join NCP যাচাই ও অনুমোদন",
      href: "/admin/membership",
      icon: UserPlus,
      tone: "bg-emerald-50 text-[#006A4E]",
      allowed: canManageMembership(profile),
    },
    {
      title: "ভোটার তালিকা যাচাই",
      desc: "স্মার্ট সার্চ ও প্রিন্ট",
      href: "/admin/voter-lookup",
      icon: SearchCheck,
      tone: "bg-amber-50 text-[#004D38]",
      allowed: canAccessVoterList(profile),
    },
    {
      title: "কোষাধ্যক্ষ ও তহবিল",
      desc: "আয়-ব্যয়, চাঁদা ও অডিট (দেখুন)",
      href: "/admin/treasury",
      icon: Landmark,
      tone: "bg-emerald-50 text-[#006A4E]",
      allowed: hasTreasuryAccess,
    },
    {
      title: "কমিটি ও নেতৃবৃন্দ",
      desc: "সদস্য ও ছবি আপলোড",
      href: "/admin/members",
      icon: Users,
      tone: "bg-teal-50 text-teal-700",
      allowed: canManageMembers(profile),
    },
    {
      title: "নাগরিক বার্তা",
      desc: "যোগাযোগ ইনবক্স",
      href: "/admin/messages",
      icon: Mail,
      tone: "bg-sky-50 text-sky-700",
      allowed: canAccessMessages(profile),
    },
    {
      title: "হিরো ব্যানার",
      desc: "হোম ব্যানার ও শিরোনাম",
      href: "/admin/hero",
      icon: Sparkles,
      tone: "bg-indigo-50 text-indigo-700",
      allowed: canManageHero(profile),
    },
    {
      title: "ব্যবহারকারী ও রোল",
      desc: "টিক/আনটিক ও পাসওয়ার্ড",
      href: "/admin/users",
      icon: UserCog,
      tone: "bg-rose-50 text-[#C81E2B]",
      allowed: canManageUsers(profile),
    },
    {
      title: "সাইট সেটিংস",
      desc: "পরিচিতি, ইমেইল ও লিংক",
      href: "/admin/settings",
      icon: Settings,
      tone: "bg-slate-100 text-slate-700",
      allowed: canManageSiteConfig(profile),
    },
    {
      title: "নিরাপত্তা ও পাসওয়ার্ড",
      desc: "নিজের ID ও পাসওয়ার্ড",
      href: "/admin/account",
      icon: KeyRound,
      tone: "bg-[#006A4E]/10 text-[#004D38]",
      allowed: true,
    },
  ].filter((t) => t.allowed);

  const maxDailyView = Math.max(
    1,
    ...stats.dailyViews.map((d) => d.views)
  );
  const maxCategoryCount = Math.max(
    1,
    ...stats.categoryCounts.map((c) => c.count)
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      {resolvedSearchParams?.error === "forbidden" && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#E63946]/30 bg-red-50 px-3.5 py-3 text-xs text-red-900 sm:px-5 sm:py-4 sm:text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946] sm:h-5 sm:w-5" />
          <div className="min-w-0">
            <p className="font-bold">এই বিভাগে প্রবেশের অনুমতি নেই</p>
            <p className="mt-0.5 text-[11px] text-red-800 sm:text-xs">
              আপনার বর্তমান পদবি ও টিক করা অনুমতি অনুযায়ী নিচের কাজের শর্টকাট
              ও মেনু ব্যবহার করুন।
            </p>
          </div>
        </div>
      )}

      {/* Lightweight Modern Hero Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl border-t-[3px] border-[#E63946] bg-gradient-to-br from-[#002B1F] via-[#004D38] to-[#006A4E] p-3.5 text-white shadow-md sm:rounded-3xl sm:p-5">
        <div className="relative z-10 flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:gap-2 sm:text-xs">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 font-bold text-amber-200">
                <ShieldCheck className="h-3.5 w-3.5 text-[#FF6B74]" />
                <span>{displayDesignation}</span>
              </span>
              <span className="rounded-full bg-black/25 px-2.5 py-0.5 font-semibold text-emerald-100">
                {getRoleLabelBn(role)}
              </span>
              {todayBn && (
                <span className="hidden rounded-full bg-white/10 px-2.5 py-0.5 text-emerald-100 sm:inline-block">
                  {todayBn}
                </span>
              )}
            </div>

            <h2 className="text-base font-extrabold tracking-tight text-white sm:text-2xl">
              স্বাগতম, {profile.full_name}
            </h2>

            {/* Primary CTA Buttons (Balanced 2x2 grid on mobile) */}
            <div className="grid grid-cols-2 gap-2 pt-0.5 sm:flex sm:flex-wrap">
              {canAccessNews(profile) && (
                <Link
                  href="/admin/news"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#004D38] shadow-xs transition active:scale-[0.98] hover:bg-emerald-50 sm:px-3.5 sm:py-2"
                >
                  <span>+ নতুন সংবাদ</span>
                </Link>
              )}
              {canAccessNoticesPrograms(profile) && (
                <Link
                  href="/admin/notices"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#E63946] px-3 py-1.5 text-xs font-bold text-white shadow-xs transition active:scale-[0.98] hover:bg-[#C81E2B] sm:px-3.5 sm:py-2"
                >
                  <span>+ নতুন নোটিশ</span>
                </Link>
              )}
              {canManageMembers(profile) && (
                <Link
                  href="/admin/members"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/12 px-3 py-1.5 text-xs font-bold text-white transition active:scale-[0.98] hover:bg-white/20 sm:px-3.5 sm:py-2"
                >
                  <span>+ সদস্য ও ছবি</span>
                </Link>
              )}
              <Link
                href="/admin/photocard"
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-amber-300 px-3 py-1.5 text-xs font-extrabold text-[#002B1F] shadow-xs transition active:scale-[0.98] hover:bg-amber-200 sm:px-3.5 sm:py-2"
              >
                <FileImage className="h-3.5 w-3.5" />
                <span>+ ফটোকার্ড</span>
              </Link>
              <Link
                href="/admin/account"
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-black/25 px-3 py-1.5 text-xs font-bold text-emerald-100 transition active:scale-[0.98] hover:bg-black/35 sm:px-3.5 sm:py-2"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>পাসওয়ার্ড / ID</span>
              </Link>
            </div>
          </div>

          {/* Right Quick Summary Pill Strip */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:w-64 lg:shrink-0">
            <div className="rounded-xl border border-white/15 bg-white/10 p-2.5 sm:rounded-2xl sm:p-3.5">
              <div className="text-[10.5px] font-semibold text-emerald-200 sm:text-[11px]">
                সক্রিয় কমিটি
              </div>
              <div className="mt-0.5 text-xl font-extrabold text-white sm:mt-1 sm:text-2xl">
                {toBengaliDigits(stats.totalMembers)}
              </div>
              <div className="text-[10px] text-emerald-100/80">জন সদস্য</div>
            </div>

            <div className="rounded-xl border border-white/15 bg-white/10 p-2.5 sm:rounded-2xl sm:p-3.5">
              <div className="text-[10.5px] font-semibold text-emerald-200 sm:text-[11px]">
                {isApprover ? "অনুমোদন বাকি" : "৭ দিনের ভিজিট"}
              </div>
              <div className="mt-0.5 text-xl font-extrabold text-white sm:mt-1 sm:text-2xl">
                {toBengaliDigits(
                  isApprover ? totalPendingAuthorizations : stats.recent7DaysViews
                )}
              </div>
              <div className="text-[10px] text-emerald-100/80">
                {isApprover ? "টি অনুমোদন বাকি" : "বার প্রদর্শিত"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {!isApprover && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/85 px-4 py-3.5 text-sm text-amber-950 sm:px-5 sm:py-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="min-w-0">
            <p className="font-bold">সুপার এডমিন অনুমোদন (Authorization) সক্রিয়</p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-900">
              আপনার পাঠানো প্রতিটি পোস্ট, পরিবর্তন ও মুছে ফেলার অনুরোধ সুপার
              এডমিনের চূড়ান্ত অনুমোদনের পরই মূল ওয়েবসাইট ও ডাটাবেসে কার্যকর হবে।
            </p>
          </div>
        </div>
      )}

      {isApprover && (
        <div id="pending-authorizations" className="space-y-3">
          {/* Unified Notification Dashboard Strip (Symmetrical 2x2 grid on mobile) */}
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
              <span>নোটিফিকেশন ড্যাশবোর্ড</span>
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
                <span className="truncate">অনুমোদন অনুরোধ</span>
                <span className="shrink-0">{toBengaliDigits(pendingAuthRequests.length)}</span>
              </a>

              <a
                href="#pending-authorizations"
                className={`inline-flex items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 font-bold transition sm:justify-start sm:rounded-full sm:py-1 ${
                  pendingItems.length > 0
                    ? "border border-amber-300 bg-amber-50 text-amber-900"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <span className="truncate">পোস্ট অনুমোদন</span>
                <span className="shrink-0">{toBengaliDigits(pendingItems.length)}</span>
              </a>

              <Link
                href="/admin/membership?status=pending"
                className={`inline-flex items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 font-bold transition sm:justify-start sm:rounded-full sm:py-1 ${
                  (stats.pendingMembershipApplications ?? 0) > 0
                    ? "border border-emerald-300 bg-emerald-50 text-[#004D38] hover:bg-emerald-100"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <span className="truncate">নতুন আবেদন</span>
                <span className="shrink-0">
                  {toBengaliDigits(stats.pendingMembershipApplications ?? 0)}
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
                <span className="truncate">অপঠিত বার্তা</span>
                <span className="shrink-0">{toBengaliDigits(stats.unreadMessages)}</span>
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
                    <span>কোষাধ্যক্ষ ও তহবিল সারসংক্ষেপ</span>
                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-extrabold text-sky-800">
                      শুধুমাত্র দেখুন
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                    <span>
                      মোট তহবিল:{" "}
                      <strong className="font-mono text-[#004D38]">
                        {formatBdt(treasurySnapshot.totalBalance)}
                      </strong>
                    </span>
                    <span>
                      মাসিক আয়:{" "}
                      <strong className="font-mono text-emerald-700">
                        +{formatBdt(treasurySnapshot.monthIncome)}
                      </strong>
                    </span>
                    <span>
                      মাসিক ব্যয়:{" "}
                      <strong className="font-mono text-rose-700">
                        −{formatBdt(treasurySnapshot.monthExpense)}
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
                  <span>কোষাধ্যক্ষ প্যানেল দেখুন</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/admin/treasury/report?autoprint=1"
                  target="_blank"
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-[#004D38] transition hover:bg-emerald-50"
                >
                  <span>অডিট PDF</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modern KPI Stat Cards (Compact 2-column grid even on small 320px phones) */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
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
              দ্রুত কাজের শর্টকাট
            </h3>
            <p className="truncate text-[11px] text-slate-500 sm:text-xs">
              আপনার অনুমোদিত বিভাগসমূহে সরাসরি প্রবেশ করুন
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[#F4F8F6] px-2.5 py-1 text-[10.5px] font-bold text-[#006A4E] sm:text-[11px]">
            {toBengaliDigits(workspaceTiles.length)} টি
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
                  সাম্প্রতিক ৭ দিনের ভিজিটর প্রবণতা
                </h3>
                <p className="text-xs text-slate-500">
                  দৈনিক ওয়েবসাইট পেজ ভিউ চিত্র
                </p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#006A4E]">
              মোট: {toBengaliDigits(stats.recent7DaysViews)}
            </span>
          </div>

          {stats.dailyViews.length === 0 ? (
            <div className="rounded-xl bg-[#F4F8F6] p-6 text-center text-xs text-slate-500">
              দৈনিক ভিজিটর তথ্য সংগৃহীত হচ্ছে।
            </div>
          ) : (
            <div className="grid grid-cols-7 items-end gap-1.5 pt-2 sm:gap-3">
              {stats.dailyViews.map((day) => {
                const heightPct =
                  day.views > 0
                    ? Math.max(14, Math.round((day.views / maxDailyView) * 100))
                    : 6;
                const { day: bnDay, month: bnMonth } = getDayMonthPartsBn(
                  `${day.date}T12:00:00Z`
                );
                return (
                  <div
                    key={day.date}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <span className="text-[10px] font-bold text-[#004D38] tabular-nums sm:text-xs">
                      {toBengaliDigits(day.views)}
                    </span>
                    <div className="flex h-28 w-full items-end justify-center rounded-xl bg-[#F4F8F6] p-1 sm:h-32">
                      <div
                        className="w-full rounded-lg bg-gradient-to-t from-[#004D38] to-[#008C66] transition-all"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-center text-[10px] font-semibold text-slate-500">
                      {bnDay}
                      <span className="hidden sm:inline">
                        {" "}
                        {bnMonth.slice(0, 3)}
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
              label: "মোট প্রকাশিত ও খসড়া নোটিশ",
              value: `${toBengaliDigits(stats.totalNotices)} টি`,
              href: canAccessNoticesPrograms(profile) ? "/admin/notices" : "/admin",
              icon: Bell,
              tone: "bg-red-50 text-[#E63946]",
            },
            {
              label: "মোট সাংগঠনিক কর্মসূচি",
              value: `${toBengaliDigits(stats.totalPrograms)} টি`,
              href: canAccessNoticesPrograms(profile) ? "/admin/notices" : "/admin",
              icon: Calendar,
              tone: "bg-emerald-50 text-[#006A4E]",
            },
            {
              label: "ফটো গ্যালারি সংরক্ষণ",
              value: `${toBengaliDigits(stats.totalGallery)} টি ছবি`,
              href: canAccessGallery(profile) ? "/admin/gallery" : "/admin",
              icon: ImageIcon,
              tone: "bg-teal-50 text-teal-700",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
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
              সর্বাধিক পঠিত সংবাদসমূহ
            </h3>
          </div>
          {stats.topNews.length === 0 ? (
            <p className="rounded-xl bg-[#F4F8F6] p-5 text-sm text-slate-500">
              এখনো কোনো সংবাদ প্রকাশিত হয়নি।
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
                      {toBengaliDigits(idx + 1)}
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
                    {toBengaliDigits(item.views_count)} ভিউ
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
                বিভাগভিত্তিক সংবাদ
              </h3>
            </div>
            {stats.categoryCounts.length === 0 ? (
              <p className="text-sm text-slate-500">কোনো তথ্য নেই।</p>
            ) : (
              <div className="space-y-3">
                {stats.categoryCounts.map((c) => (
                  <div key={c.category} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="truncate pr-2">{c.category}</span>
                      <span className="shrink-0 font-bold text-[#004D38]">
                        {toBengaliDigits(c.count)}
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
              জনপ্রিয় পাতাসমূহ (সাম্প্রতিক ভিজিট)
            </h3>
            {stats.topPages.length === 0 ? (
              <p className="text-sm text-slate-500">
                ভিজিটর তথ্য সংগৃহীত হচ্ছে।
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
                      {toBengaliDigits(p.count)}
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

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-4 sm:space-y-6">
      <div className="h-36 rounded-2xl bg-[#004D38]/20 sm:h-40 sm:rounded-3xl" />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        <div className="h-24 rounded-2xl bg-slate-200/80 sm:h-32" />
        <div className="h-24 rounded-2xl bg-slate-200/80 sm:h-32" />
        <div className="h-24 rounded-2xl bg-slate-200/80 sm:h-32" />
        <div className="h-24 rounded-2xl bg-slate-200/80 sm:h-32" />
      </div>
      <div className="h-44 rounded-2xl bg-slate-200/70" />
    </div>
  );
}

export default function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardOverviewContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
