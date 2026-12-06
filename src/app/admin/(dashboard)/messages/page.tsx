import React, { Suspense } from "react";
import { canManageSiteConfig, requireAdmin } from "@/lib/data/admin-auth";
import { getAdminContactMessages } from "@/lib/data/admin-queries";
import { MessagesManagerClient } from "@/components/admin/MessagesManagerClient";

async function MessagesAdminContent() {
  const session = await requireAdmin(["super_admin", "admin", "office_secretary"]);
  const messages = await getAdminContactMessages();
  return (
    <MessagesManagerClient
      messages={messages}
      canDelete={canManageSiteConfig(session.profile.role)}
    />
  );
}

export default function AdminMessagesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <MessagesAdminContent />
    </Suspense>
  );
}
