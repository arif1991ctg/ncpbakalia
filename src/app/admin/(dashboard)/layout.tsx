import React, { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { hasPermission } from "@/lib/auth/permissions";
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
  const badges = await getAdminShellBadges({
    includePending: hasPermission(session.profile, "approve_publish"),
    includeMessages: hasPermission(session.profile, "messages"),
    includeMembership: hasPermission(session.profile, "membership"),
  });

  return (
    <AdminShell profile={session.profile} badges={badges}>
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
        <div className="flex min-h-screen items-center justify-center bg-[#F4F8F6] text-sm font-semibold text-[#004D38]">
          এডমিন ড্যাশবোর্ড লোড হচ্ছে...
        </div>
      }
    >
      <AuthenticatedAdminShell>{children}</AuthenticatedAdminShell>
    </Suspense>
  );
}
