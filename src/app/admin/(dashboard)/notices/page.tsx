import React, { Suspense } from "react";
import { connection } from "next/server";
import { canApproveContent, requirePermission } from "@/lib/data/admin-auth";
import {
  getAdminNoticesList,
  getAdminProgramsList,
} from "@/lib/data/admin-queries";
import { NoticesProgramsManagerClient } from "@/components/admin/NoticesProgramsManagerClient";

async function NoticesAdminContent() {
  await connection();
  const session = await requirePermission("notices_programs");
  const [notices, programs] = await Promise.all([
    getAdminNoticesList(),
    getAdminProgramsList(),
  ]);
  return (
    <NoticesProgramsManagerClient
      notices={notices}
      programs={programs}
      canPublishDirectly={canApproveContent(session.profile)}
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
