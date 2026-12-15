import React, { Suspense } from "react";
import { connection } from "next/server";
import { canManageUsers, requirePermission } from "@/lib/data/admin-auth";
import {
  getAdminProfilesList,
  getAdminSiteSettings,
} from "@/lib/data/admin-queries";
import { SettingsManagerClient } from "@/components/admin/SettingsManagerClient";

async function SettingsAdminContent() {
  await connection();
  const session = await requirePermission("settings");
  const allowUserMgmt = canManageUsers(session.profile);
  const [settings, profiles] = await Promise.all([
    getAdminSiteSettings(),
    allowUserMgmt ? getAdminProfilesList() : Promise.resolve([]),
  ]);

  return (
    <SettingsManagerClient
      settings={settings}
      adminProfiles={profiles}
      canManageUsers={allowUserMgmt}
      currentUserRole={session.profile.role}
    />
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <SettingsAdminContent />
    </Suspense>
  );
}
