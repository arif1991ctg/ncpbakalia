import React, { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/data/admin-auth";
import { AdminLoginClient } from "@/components/admin/AdminLoginClient";

export const metadata: Metadata = {
  title: "এডমিন লগইন",
  robots: { index: false, follow: false },
};

async function LoginGate({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  await connection();
  const sp = await searchParams;
  const auth = await getAdminSession();

  if (auth.session) {
    redirect("/admin");
  }

  return (
    <AdminLoginClient
      isConfigured={auth.isConfigured}
      reason={sp.reason || (auth.reason !== "unauthenticated" ? auth.reason : undefined)}
    />
  );
}

export default function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#003325] text-white">
          লোড হচ্ছে...
        </div>
      }
    >
      <LoginGate searchParams={searchParams} />
    </Suspense>
  );
}
