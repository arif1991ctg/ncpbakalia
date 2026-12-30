import React, { Suspense } from "react";
import { connection } from "next/server";
import { canApproveContent, requirePermission } from "@/lib/data/admin-auth";
import { getAdminNewsCategories } from "@/lib/data/admin-queries";
import { NewsEditorClient } from "@/components/admin/NewsEditorClient";

async function NewNewsContent() {
  await connection();
  const session = await requirePermission("news");
  const canPublish = canApproveContent(session.profile);
  const savedCategories = await getAdminNewsCategories();

  return (
    <NewsEditorClient
      defaultAuthor={session.profile.full_name}
      canPublishDirectly={canPublish}
      savedCategories={savedCategories}
    />
  );
}

export default function AdminNewNewsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">সংবাদ এডিটর লোড হচ্ছে...</div>}>
      <NewNewsContent />
    </Suspense>
  );
}
