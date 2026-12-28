import React, { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { hasPermission } from "@/lib/auth/permissions";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getEmailDeliveryStatus } from "@/lib/auth/mailer";
import { requireAdmin } from "@/lib/data/admin-auth";
import { getAdminShellBadges } from "@/lib/data/admin-queries";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "এডমিন ড্যাশবোর্ড",
  robots: { index: false, follow: false },
};

async function AuthenticatedAdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const session = await requireAdmin();
  const db = getAdminFirestore();
  const [badges, emailStatus] = await Promise.all([
    getAdminShellBadges({
      includePending: hasPermission(session.profile, "approve_publish"),
      includeMessages: hasPermission(session.profile, "messages"),
      includeMembership: hasPermission(session.profile, "membership"),
      includeTreasuryApproval: false,
      includeBlood:
        hasPermission(session.profile, "membership") ||
        hasPermission(session.profile, "messages"),
    }),
    getEmailDeliveryStatus(db),
  ]);

  return (
    <AdminShell
      profile={session.profile}
      badges={badges}
      emailDeliveryConfigured={emailStatus.configured}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F4F8F6]">
          <div className="h-14 border-b-2 border-[#E63946] bg-[#004D38]" />
          <div className="mx-auto w-full max-w-7xl flex-1 animate-pulse space-y-4 px-3 py-4 sm:px-6 sm:py-6">
            <div className="h-36 rounded-2xl bg-[#004D38]/15 sm:rounded-3xl" />
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
              <div className="h-24 rounded-2xl bg-slate-200/80" />
              <div className="h-24 rounded-2xl bg-slate-200/80" />
              <div className="h-24 rounded-2xl bg-slate-200/80" />
              <div className="h-24 rounded-2xl bg-slate-200/80" />
            </div>
          </div>
        </div>
      }
    >
      <AuthenticatedAdminShell>{children}</AuthenticatedAdminShell>
    </Suspense>
  );
}
