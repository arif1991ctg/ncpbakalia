import React, { Suspense } from "react";
import { connection } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getEmailDeliveryStatus } from "@/lib/auth/mailer";
import { requirePermission } from "@/lib/data/admin-auth";
import { getAdminContactMessages } from "@/lib/data/admin-queries";
import { MessagesManagerClient } from "@/components/admin/MessagesManagerClient";

async function MessagesAdminContent() {
  await connection();
  await requirePermission("messages");
  const db = getAdminFirestore();
  const [messages, emailStatus] = await Promise.all([
    getAdminContactMessages(),
    getEmailDeliveryStatus(db),
  ]);
  return (
    <MessagesManagerClient
      messages={messages}
      canDelete
      emailConfigured={emailStatus.configured}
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
