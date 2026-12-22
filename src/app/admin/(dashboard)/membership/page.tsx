import React, { Suspense } from "react";
import { connection } from "next/server";
import {
  canAccessVoterList,
  isSuperAdmin,
  requirePermission,
} from "@/lib/data/admin-auth";
import { getPendingMembershipDeleteIds } from "@/lib/data/authorization-requests";
import {
  getAdminMembershipApplications,
  getAdminMembershipAuditLogs,
} from "@/lib/data/membership-queries";
import { MembershipManagerClient } from "@/components/admin/MembershipManagerClient";

async function MembershipAdminContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ open?: string; status?: string }>;
}) {
  await connection();
  const [session, sp] = await Promise.all([
    requirePermission("membership"),
    searchParamsPromise,
  ]);
  const superAdmin = isSuperAdmin(session.profile);
  const canVoterList = canAccessVoterList(session.profile);
  const [applications, auditLogs, pendingDeleteIds] = await Promise.all([
    getAdminMembershipApplications({ includeDeleted: superAdmin }),
    getAdminMembershipAuditLogs(400),
    getPendingMembershipDeleteIds(),
  ]);

  return (
    <MembershipManagerClient
      applications={applications}
      auditLogs={auditLogs}
      canViewSensitive={superAdmin}
      canUseVoterList={canVoterList}
      isSuperAdmin={superAdmin}
      pendingDeleteIds={pendingDeleteIds}
      initialSelectedId={sp?.open ?? null}
      initialStatusFilter={sp?.status ?? "all"}
    />
  );
}

export default function AdminMembershipPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string; status?: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <MembershipAdminContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
