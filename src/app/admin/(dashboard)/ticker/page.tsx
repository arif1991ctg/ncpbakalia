import React, { Suspense } from "react";
import { canApproveContent, requirePermission } from "@/lib/data/admin-auth";
import { getAdminTickerList } from "@/lib/data/admin-queries";
import { TickerManagerClient } from "@/components/admin/TickerManagerClient";

async function TickerAdminContent() {
  const session = await requirePermission("ticker");
  const messages = await getAdminTickerList();
  return (
    <TickerManagerClient
      messages={messages}
      canPublishDirectly={canApproveContent(session.profile)}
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
