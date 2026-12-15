import React, { Suspense } from "react";
import { connection } from "next/server";
import { requirePermission } from "@/lib/data/admin-auth";
import { getAdminProfilesList } from "@/lib/data/admin-queries";
import { UsersManagerClient } from "@/components/admin/UsersManagerClient";

async function UsersAdminContent() {
  await connection();
  const session = await requirePermission("users");
  const users = await getAdminProfilesList({
    includeViewablePassword: session.profile.role === "super_admin",
  });
  return (
    <UsersManagerClient
      users={users}
      currentUserId={session.userId}
      currentUserRole={session.profile.role}
    />
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <UsersAdminContent />
    </Suspense>
  );
}
