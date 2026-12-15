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
    <Suspense
      fallback={
        <div className="animate-pulse space-y-3">
          <div className="h-10 rounded-xl bg-slate-200/80" />
          <div className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white">
            <div className="h-16 border-b border-slate-100 bg-slate-100/70" />
            <div className="h-16 border-b border-slate-100 bg-slate-100/50" />
            <div className="h-16 bg-slate-100/70" />
          </div>
        </div>
      }
    >
      <UsersAdminContent />
    </Suspense>
  );
}
