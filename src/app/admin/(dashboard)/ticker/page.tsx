import React, { Suspense } from "react";
import { canApproveContent, requireAdmin } from "@/lib/data/admin-auth";
import { getAdminTickerList } from "@/lib/data/admin-queries";
import { TickerManagerClient } from "@/components/admin/TickerManagerClient";

async function TickerAdminContent() {
  const session = await requireAdmin([
    "super_admin",
    "admin",
    "office_secretary",
    "press_secretary",
    "editor",
  ]);
  const messages = await getAdminTickerList();
  return (
    <TickerManagerClient
      messages={messages}
      canPublishDirectly={canApproveContent(session.profile.role)}
    />
  );
}

export default function AdminTickerPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <TickerAdminContent />
    </Suspense>
  );
}
