import React, { Suspense } from "react";
import { requireAdmin } from "@/lib/data/admin-auth";
import {
  getAdminNoticesList,
  getAdminProgramsList,
} from "@/lib/data/admin-queries";
import { NoticesProgramsManagerClient } from "@/components/admin/NoticesProgramsManagerClient";

async function NoticesAdminContent() {
  await requireAdmin();
  const [notices, programs] = await Promise.all([
    getAdminNoticesList(),
    getAdminProgramsList(),
  ]);
  return <NoticesProgramsManagerClient notices={notices} programs={programs} />;
}

export default function AdminNoticesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <NoticesAdminContent />
    </Suspense>
  );
}
