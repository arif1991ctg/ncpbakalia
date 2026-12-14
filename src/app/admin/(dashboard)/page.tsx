import React, { Suspense } from "react";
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
  UserCog,
  KeyRound,
} from "lucide-react";
import {
  canAccessGallery,
  canAccessMessages,
  canAccessNews,
  canAccessNoticesPrograms,
  canAccessTicker,
  canApproveContent,
  canManageMembers,
  canManageUsers,
  getRoleLabelBn,
  requireAdmin,
} from "@/lib/data/admin-auth";
import {
  getAdminAnalyticsSummary,
  getPendingApprovalsList,
} from "@/lib/data/admin-queries";
import { PendingApprovalsPanel } from "@/components/admin/PendingApprovalsPanel";
import { toBengaliDigits } from "@/lib/utils/bengali";

async function DashboardOverviewContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ error?: string }>;
}) {
  const session = await requireAdmin();
  const profile = session.profile;
  const role = profile.role;
  const isApprover = canApproveContent(profile);
  const displayDesignation =
    profile.designation?.trim() || getRoleLabelBn(role);

  const [stats, pendingItems, resolvedSearchParams] = await Promise.all([
    getAdminAnalyticsSummary(),
    isApprover ? getPendingApprovalsList() : Promise.resolve([]),
    searchParamsPromise,
  ]);

  const statCards = [
    {
      label: "মোট পেজ ভিউ",
      value: toBengaliDigits(stats.totalViews),
      sub: `গত ৭ দিনে: ${toBengaliDigits(stats.recent7DaysViews)}`,
      icon: Eye,
      color: "bg-[#006A4E]/10 text-[#006A4E]",
      href: "/admin",
    },
    {
      label: "প্রকাশিত সংবাদ",
      value: toBengaliDigits(stats.publishedNews),
      sub: `মোট সংবাদ: ${toBengaliDigits(stats.totalNews)}`,
      icon: Newspaper,
      color: "bg-emerald-50 text-emerald-700",
      href: canAccessNews(profile) ? "/admin/news" : "/admin",
    },
    {
      label: "কমিটি সদস্য",
      value: toBengaliDigits(stats.totalMembers),
      sub: "সক্রিয় প্রোফাইল",
      icon: Users,
      color: "bg-teal-50 text-teal-700",
      href: canManageMembers(profile) ? "/admin/members" : "/admin",
    },
    {
      label: "অপঠিত নাগরিক বার্তা",
      value: toBengaliDigits(stats.unreadMessages),
      sub: "যোগাযোগ ইনবক্স",
      icon: Mail,
      color: "bg-[#E63946]/10 text-[#E63946]",
      href: canAccessMessages(profile) ? "/admin/messages" : "/admin",
    },
  ];

  const maxCategoryCount = Math.max(
    1,
    ...stats.categoryCounts.map((c) => c.count)
  );

  return (
    <div className="space-y-7">
      {resolvedSearchParams?.error === "forbidden" && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#E63946]/30 bg-red-50 px-5 py-4 text-sm text-red-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#E63946]" />
          <div>
            <p className="font-bold">এই বিভাগে প্রবেশের অনুমতি নেই</p>
            <p className="mt-0.5 text-xs text-red-800">
              আপনার বর্তমান পদবি ও রোল অনুযায়ী অনুমোদিত বিভাগগুলো বাম পাশের মেনু
              থেকে ব্যবহার করুন।
            </p>
          </div>
        </div>
      )}

      {/* Logged-in User Identity Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#DBE7E1] bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#006A4E]/10 px-3 py-1 text-xs font-bold text-[#006A4E]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{displayDesignation}</span>
            </span>
            {session.profile.designation &&
              session.profile.designation !== getRoleLabelBn(role) && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  সিস্টেম রোল: {getRoleLabelBn(role)}
                </span>
              )}
          </div>
          <h2 className="text-2xl font-bold text-[#0D1B16]">
            স্বাগতম, {session.profile.full_name}
          </h2>
          <p className="text-sm text-slate-600">
            নাম ও পদবি: <span className="font-semibold text-[#004D38]">{session.profile.full_name}</span> —{" "}
            <span className="font-semibold text-[#004D38]">{displayDesignation}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canAccessNews(profile) && (
            <Link
              href="/admin/news"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white hover:bg-[#004D38]"
            >
              <span>+ নতুন সংবাদ</span>
            </Link>
          )}
          {canAccessNoticesPrograms(profile) && (
            <Link
              href="/admin/notices"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#006A4E] bg-white px-4 py-2 text-xs font-bold text-[#006A4E] hover:bg-[#006A4E] hover:text-white"
            >
              <span>+ নতুন নোটিশ ও কর্মসূচি</span>
            </Link>
          )}
          {canManageMembers(profile) && (
            <Link
              href="/admin/members"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#006A4E] bg-white px-4 py-2 text-xs font-bold text-[#006A4E] hover:bg-[#006A4E] hover:text-white"
            >
              <span>+ কমিটি সদস্য ও ছবি</span>
            </Link>
          )}
          {canAccessGallery(profile) && !canAccessNoticesPrograms(profile) && (
            <Link
              href="/admin/gallery"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#006A4E] bg-white px-4 py-2 text-xs font-bold text-[#006A4E] hover:bg-[#006A4E] hover:text-white"
            >
              <span>+ গ্যালারি ছবি</span>
            </Link>
          )}
          {canAccessTicker(profile) &&
            !canAccessNews(profile) &&
            canAccessNoticesPrograms(profile) && (
              <Link
                href="/admin/ticker"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <span>ব্রেকিং নিউজ</span>
              </Link>
            )}
          {canManageUsers(profile) && (
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <UserCog className="h-3.5 w-3.5 text-[#006A4E]" />
              <span>ইউজার ও রোল টিক</span>
            </Link>
          )}
          <Link
            href="/admin/account"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#006A4E]/30 bg-[#F4F8F6] px-4 py-2 text-xs font-bold text-[#004D38] hover:border-[#006A4E]"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#006A4E]" />
            <span>ইউজারনেম ও পাসওয়ার্ড</span>
          </Link>
        </div>
      </div>

      {!isApprover && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-4 text-sm text-amber-950">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">অনুমোদন প্রক্রিয়া সক্রিয়</p>
            <p className="mt-0.5 text-xs text-amber-900">
              আপনার পাঠানো প্রতিটি কন্টেন্ট (সংবাদ, নোটিশ, কর্মসূচি, গ্যালারি বা
              ব্রেকিং নিউজ) এডমিন বা সুপার এডমিনের অনুমোদনের পর মূল ওয়েবসাইটে
              প্রকাশিত হবে।
            </p>
          </div>
        </div>
      )}

      {isApprover && <PendingApprovalsPanel items={pendingItems} />}

      {/* KPI Cards */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="rounded-2xl border border-[#DBE7E1] bg-white p-5 shadow-xs transition hover:border-[#006A4E]/45 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">
                  {card.label}
                </span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.color}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-3xl font-bold text-[#0D1B16]">
                {card.value}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-500">
                {card.sub}
              </div>
            </Link>
          );
        })}
      </div>

      {/* Secondary Stats Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/admin/notices"
          className="flex items-center justify-between rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs hover:border-[#006A4E]/40"
        >
          <div className="flex items-center gap-3">
            <Bell className="h-5 w-5 text-[#E63946]" />
            <div>
              <div className="text-xs text-slate-500">মোট নোটিশ</div>
              <div className="text-lg font-bold text-[#0D1B16]">
                {toBengaliDigits(stats.totalNotices)} টি
              </div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </Link>

        <Link
          href="/admin/notices"
          className="flex items-center justify-between rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs hover:border-[#006A4E]/40"
        >
          <div className="flex items-center gap-3">
            <Calendar className="h-5 w-5 text-[#006A4E]" />
            <div>
              <div className="text-xs text-slate-500">মোট কর্মসূচি</div>
              <div className="text-lg font-bold text-[#0D1B16]">
                {toBengaliDigits(stats.totalPrograms)} টি
              </div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </Link>

        <Link
          href="/admin/gallery"
          className="flex items-center justify-between rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs hover:border-[#006A4E]/40"
        >
          <div className="flex items-center gap-3">
            <ImageIcon className="h-5 w-5 text-[#006A4E]" />
            <div>
              <div className="text-xs text-slate-500">গ্যালারি ছবি</div>
              <div className="text-lg font-bold text-[#0D1B16]">
                {toBengaliDigits(stats.totalGallery)} টি
              </div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </Link>
      </div>

      {/* Analytics Panels */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Top Viewed News */}
        <div className="rounded-2xl border border-[#DBE7E1] bg-white p-6 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-[#E63946]" />
            <h3 className="text-base font-bold text-[#0D1B16]">
              সর্বাধিক পঠিত সংবাদসমূহ
            </h3>
          </div>
          {stats.topNews.length === 0 ? (
            <p className="text-sm text-slate-500">
              এখনো কোনো সংবাদ প্রকাশিত হয়নি।
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.topNews.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-[#0D1B16]">
                      {item.title}
                    </div>
                    <div className="text-xs text-[#006A4E]">
                      {item.category}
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

        {/* Category & Page Breakdown */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[#DBE7E1] bg-white p-6 shadow-xs">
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
                      <span>{c.category}</span>
                      <span>{toBengaliDigits(c.count)}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#006A4E]"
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

          <div className="rounded-2xl border border-[#DBE7E1] bg-white p-6 shadow-xs">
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
                    className="flex items-center justify-between rounded-lg bg-[#F4F8F6] px-3 py-2"
                  >
                    <span className="truncate font-mono text-slate-700">
                      {p.page_path}
                    </span>
                    <span className="font-bold text-[#006A4E]">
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

export default function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <DashboardOverviewContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
