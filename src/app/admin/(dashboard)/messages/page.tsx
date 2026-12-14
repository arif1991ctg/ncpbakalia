import React, { Suspense } from "react";
import {
  canApproveContent,
  canManageSiteConfig,
  requirePermission,
} from "@/lib/data/admin-auth";
import { getAdminContactMessages } from "@/lib/data/admin-queries";
import { MessagesManagerClient } from "@/components/admin/MessagesManagerClient";

async function MessagesAdminContent() {
  const session = await requirePermission("messages");
  const messages = await getAdminContactMessages();
  return (
    <MessagesManagerClient
      messages={messages}
      canDelete={
        canApproveContent(session.profile) ||
        canManageSiteConfig(session.profile)
      }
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
