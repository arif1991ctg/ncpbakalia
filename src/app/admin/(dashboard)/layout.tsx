import React, { Suspense } from "react";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/data/admin-auth";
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
  const session = await requireAdmin();
  return <AdminShell profile={session.profile}>{children}</AdminShell>;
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
