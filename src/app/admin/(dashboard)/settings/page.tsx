import React, { Suspense } from "react";
import { canManageUsers, requireAdmin } from "@/lib/data/admin-auth";
import {
  getAdminProfilesList,
  getAdminSiteSettings,
} from "@/lib/data/admin-queries";
import { SettingsManagerClient } from "@/components/admin/SettingsManagerClient";

async function SettingsAdminContent() {
  const session = await requireAdmin(["super_admin", "admin"]);
  const isSuper = canManageUsers(session.profile.role);
  const [settings, profiles] = await Promise.all([
    getAdminSiteSettings(),
    isSuper ? getAdminProfilesList() : Promise.resolve([]),
  ]);

  return (
    <SettingsManagerClient
      settings={settings}
      adminProfiles={profiles}
      isSuperAdmin={isSuper}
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
