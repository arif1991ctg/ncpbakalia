import React, { Suspense } from "react";
import { connection } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getEmailDeliveryStatus } from "@/lib/auth/mailer";
import { getRecentSecurityEvents } from "@/lib/auth/rate-limit";
import { isSuperAdmin, requireAdmin } from "@/lib/data/admin-auth";
import { AccountSecurityClient } from "@/components/admin/AccountSecurityClient";

async function AccountSecurityContent() {
  await connection();
  const session = await requireAdmin();
  const db = getAdminFirestore();
  const superAdmin = isSuperAdmin(session.profile);

  const [emailStatus, securityEvents] = await Promise.all([
    superAdmin ? getEmailDeliveryStatus(db) : Promise.resolve(undefined),
    superAdmin && db ? getRecentSecurityEvents(db, 12) : Promise.resolve([]),
  ]);

  return (
    <AccountSecurityClient
      profile={session.profile}
      emailDeliveryStatus={emailStatus}
      securityEvents={securityEvents}
    />
  );
}

export default function AdminAccountPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <AccountSecurityContent />
    </Suspense>
  );
}
