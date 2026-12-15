import React, { Suspense } from "react";
import { connection } from "next/server";
import {
  canViewSensitiveMembershipIdentity,
  requirePermission,
} from "@/lib/data/admin-auth";
import {
  getAdminMembershipApplications,
  getAdminMembershipAuditLogs,
} from "@/lib/data/membership-queries";
import { MembershipManagerClient } from "@/components/admin/MembershipManagerClient";

async function MembershipAdminContent() {
  await connection();
  const session = await requirePermission("membership");
  const [applications, auditLogs] = await Promise.all([
    getAdminMembershipApplications(),
    getAdminMembershipAuditLogs(150),
  ]);

  return (
    <MembershipManagerClient
      applications={applications}
      auditLogs={auditLogs}
      canViewSensitive={canViewSensitiveMembershipIdentity(session.profile)}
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
