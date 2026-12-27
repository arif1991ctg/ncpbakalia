import React, { Suspense } from "react";
import { connection } from "next/server";
import { AlertTriangle } from "lucide-react";
import {
  canAccessTreasury,
  canApproveContent,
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
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { TreasuryManagerClient } from "@/components/admin/TreasuryManagerClient";
import { T } from "@/components/i18n/LanguageProvider";
import { formatBengaliDate } from "@/lib/utils/bengali";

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
              <p className="font-bold">
                <T
                  bn="এই বিভাগে প্রবেশের অনুমতি নেই"
                  en="Access Denied to This Section"
                />
              </p>
              <p className="mt-0.5 text-[11px] text-red-800">
                <T
                  bn="আপনার অ্যাকাউন্টটি শুধুমাত্র কোষাধ্যক্ষ ও আর্থিক তহবিল ব্যবস্থাপনার জন্য নির্ধারিত।"
                  en="Your account is dedicated strictly to Treasury & Fund Management."
                />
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

  const now = new Date();
  const todayBn = formatBengaliDate(now, { includeWeekday: true });
  const todayEn = now.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Dhaka",
  });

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

  return (
    <AdminDashboardClient
      profile={profile}
      todayBn={todayBn}
      todayEn={todayEn}
      stats={stats}
      pendingItems={pendingItems}
      pendingAuthRequests={pendingAuthRequests}
      treasurySnapshot={treasurySnapshot}
      hasTreasuryAccess={hasTreasuryAccess}
      isApprover={isApprover}
      isForbidden={resolvedSearchParams?.error === "forbidden"}
    />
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
