import React, { Suspense } from "react";
import { connection } from "next/server";
import {
  isSuperAdmin,
  requirePermission,
} from "@/lib/data/admin-auth";
import { getPendingMembershipDeleteIds } from "@/lib/data/authorization-requests";
import {
  getAdminMembershipApplications,
  getAdminMembershipAuditLogs,
} from "@/lib/data/membership-queries";
import { MembershipManagerClient } from "@/components/admin/MembershipManagerClient";

async function MembershipAdminContent() {
  await connection();
  const session = await requirePermission("membership");
  const superAdmin = isSuperAdmin(session.profile);
  const [applications, auditLogs, pendingDeleteIds] = await Promise.all([
    getAdminMembershipApplications(),
    getAdminMembershipAuditLogs(150),
    getPendingMembershipDeleteIds(),
  ]);

  return (
    <MembershipManagerClient
      applications={applications}
      auditLogs={auditLogs}
      canViewSensitive={superAdmin}
      isSuperAdmin={superAdmin}
      pendingDeleteIds={pendingDeleteIds}
    />
  );
}

export default function AdminMembershipPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <MembershipAdminContent />
    </Suspense>
  );
}
