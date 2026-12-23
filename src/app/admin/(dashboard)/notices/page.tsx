import React, { Suspense } from "react";
import { connection } from "next/server";
import { canApproveContent, requirePermission } from "@/lib/data/admin-auth";
import {
  getAdminActiveTickerUrls,
  getAdminNoticesList,
  getAdminProgramsList,
} from "@/lib/data/admin-queries";
import { NoticesProgramsManagerClient } from "@/components/admin/NoticesProgramsManagerClient";

async function NoticesAdminContent() {
  await connection();
  const session = await requirePermission("notices_programs");
  const canPublish = canApproveContent(session.profile);
  const [notices, programs, activeTickerUrls] = await Promise.all([
    getAdminNoticesList(),
    getAdminProgramsList(),
    canPublish ? getAdminActiveTickerUrls() : Promise.resolve([]),
  ]);
  return (
    <NoticesProgramsManagerClient
      notices={notices}
      programs={programs}
      canPublishDirectly={canPublish}
      activeTickerUrls={activeTickerUrls}
    />
  );
}

export default function AdminNoticesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <NoticesAdminContent />
    </Suspense>
  );
}
