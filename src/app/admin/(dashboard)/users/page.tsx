import React, { Suspense } from "react";
import { requireAdmin } from "@/lib/data/admin-auth";
import { getAdminProfilesList } from "@/lib/data/admin-queries";
import { UsersManagerClient } from "@/components/admin/UsersManagerClient";

async function UsersAdminContent() {
  const session = await requireAdmin(["super_admin"]);
  const users = await getAdminProfilesList();
  return <UsersManagerClient users={users} currentUserId={session.userId} />;
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <UsersAdminContent />
    </Suspense>
  );
}
