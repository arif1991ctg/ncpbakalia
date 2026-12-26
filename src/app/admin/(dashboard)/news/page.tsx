import React, { Suspense } from "react";
import { connection } from "next/server";
import { canApproveContent, requirePermission } from "@/lib/data/admin-auth";
import {
  getAdminActiveTickerUrls,
  getAdminNewsCategories,
  getAdminNewsList,
} from "@/lib/data/admin-queries";
import { NewsManagerClient } from "@/components/admin/NewsManagerClient";

async function NewsAdminContent() {
  await connection();
  const session = await requirePermission("news");
  const canPublish = canApproveContent(session.profile);
  const [articles, activeTickerUrls] = await Promise.all([
    getAdminNewsList(),
    canPublish ? getAdminActiveTickerUrls() : Promise.resolve([]),
  ]);
  const savedCategories = await getAdminNewsCategories(articles);
  return (
    <NewsManagerClient
      articles={articles}
      defaultAuthor={session.profile.full_name}
      canPublishDirectly={canPublish}
      activeTickerUrls={activeTickerUrls}
      savedCategories={savedCategories}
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
