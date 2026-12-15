import React, { Suspense } from "react";
import { connection } from "next/server";
import { requirePermission } from "@/lib/data/admin-auth";
import { getAdminMembersList } from "@/lib/data/admin-queries";
import { MembersManagerClient } from "@/components/admin/MembersManagerClient";

async function MembersAdminContent() {
  await connection();
  await requirePermission("members");
  const members = await getAdminMembersList();
  return <MembersManagerClient members={members} />;
}

export default function AdminMembersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <MembersAdminContent />
    </Suspense>
  );
}
