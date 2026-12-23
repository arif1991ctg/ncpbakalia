import React, { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import {
  getRoleLabelBn,
  isTreasurerRole,
  requirePermission,
} from "@/lib/data/admin-auth";
import { getAdminTreasuryBundle } from "@/lib/data/treasury-queries";
import { TreasuryManagerClient } from "@/components/admin/TreasuryManagerClient";

export const metadata: Metadata = {
  title: "কোষাধ্যক্ষ ও তহবিল",
  robots: { index: false, follow: false },
};

async function TreasuryAdminContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ tab?: string; mode?: string }>;
}) {
  await connection();
  const [session, sp] = await Promise.all([
    requirePermission("treasury"),
    searchParamsPromise,
  ]);
  const bundle = await getAdminTreasuryBundle();
  const canEdit = isTreasurerRole(session.profile);

  return (
    <TreasuryManagerClient
      bundle={bundle}
      canEdit={canEdit}
      viewerRoleLabel={
        session.profile.designation?.trim() || getRoleLabelBn(session.profile.role)
      }
      currentUserName={session.profile.full_name}
      initialTab={sp?.tab}
      initialEntryMode={sp?.mode}
    />
  );
}

export default function AdminTreasuryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; mode?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-3xl bg-[#044E3B]/15" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
          </div>
        </div>
      }
    >
      <TreasuryAdminContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
