import React, { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { canApproveContent, requirePermission } from "@/lib/data/admin-auth";
import {
  getAdminNewsById,
  getAdminNewsCategories,
} from "@/lib/data/admin-queries";
import { NewsEditorClient } from "@/components/admin/NewsEditorClient";

async function EditNewsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const session = await requirePermission("news");
  const canPublish = canApproveContent(session.profile);
  const { id } = await params;
  const article = await getAdminNewsById(id);

  if (!article) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[#DBE7E1] bg-white p-8 text-center shadow-2xs">
        <h2 className="text-lg font-extrabold text-[#0D1B16]">
          সংবাদটি খুঁজে পাওয়া যায়নি
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          সম্ভবত সংবাদটি মুছে ফেলা হয়েছে অথবা লিংকটি সঠিক নয়।
        </p>
        <Link
          href="/admin/news"
          className="mt-5 inline-flex items-center rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white hover:bg-[#004D38]"
        >
          সংবাদ তালিকায় ফিরুন
        </Link>
      </div>
    );
  }

  const savedCategories = await getAdminNewsCategories([article]);

  return (
    <NewsEditorClient
      initialArticle={article}
      defaultAuthor={session.profile.full_name}
      canPublishDirectly={canPublish}
      savedCategories={savedCategories}
    />
  );
}

export default function AdminEditNewsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-6 text-sm">সংবাদ লোড হচ্ছে...</div>}>
      <EditNewsContent params={params} />
    </Suspense>
  );
}
