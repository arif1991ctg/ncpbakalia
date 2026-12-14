import React, { Suspense } from "react";
import { canApproveContent, requirePermission } from "@/lib/data/admin-auth";
import { getAdminNewsList } from "@/lib/data/admin-queries";
import { NewsManagerClient } from "@/components/admin/NewsManagerClient";

async function NewsAdminContent() {
  const session = await requirePermission("news");
  const articles = await getAdminNewsList();
  return (
    <NewsManagerClient
      articles={articles}
      defaultAuthor={session.profile.full_name}
      canPublishDirectly={canApproveContent(session.profile)}
    />
  );
}

export default function AdminNewsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <NewsAdminContent />
    </Suspense>
  );
}
