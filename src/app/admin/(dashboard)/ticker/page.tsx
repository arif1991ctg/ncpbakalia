import React, { Suspense } from "react";
import { requireAdmin } from "@/lib/data/admin-auth";
import { getAdminTickerList } from "@/lib/data/admin-queries";
import { TickerManagerClient } from "@/components/admin/TickerManagerClient";

async function TickerAdminContent() {
  await requireAdmin();
  const messages = await getAdminTickerList();
  return <TickerManagerClient messages={messages} />;
}

export default function AdminTickerPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <TickerAdminContent />
    </Suspense>
  );
}
