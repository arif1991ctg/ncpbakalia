import React, { Suspense } from "react";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/data/admin-auth";
import { AccountSecurityClient } from "@/components/admin/AccountSecurityClient";

async function AccountSecurityContent() {
  await connection();
  const session = await requireAdmin();
  return <AccountSecurityClient profile={session.profile} />;
}

export default function AdminAccountPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <AccountSecurityContent />
    </Suspense>
  );
}
