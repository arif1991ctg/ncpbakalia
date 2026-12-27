import React, { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getEmailDeliveryStatus } from "@/lib/auth/mailer";
import { getAdminSession } from "@/lib/data/admin-auth";
import { AdminLoginClient } from "@/components/admin/AdminLoginClient";

export const metadata: Metadata = {
  title: "এডমিন লগইন ও নিরাপত্তা",
  robots: { index: false, follow: false },
};

async function LoginGate({
  searchParams,
}: {
  searchParams: Promise<{
    reason?: string;
    mode?: string;
    token?: string;
    uid?: string;
  }>;
}) {
  await connection();
  const sp = await searchParams;
  const auth = await getAdminSession();

  if (auth.session) {
    redirect("/admin");
  }

  const db = getAdminFirestore();
  const emailStatus = await getEmailDeliveryStatus(db);

  return (
    <AdminLoginClient
      isConfigured={auth.isConfigured}
      reason={
        sp.reason ||
        (auth.reason !== "unauthenticated" ? auth.reason : undefined)
      }
      initialMode={sp.mode === "reset" ? "reset" : "login"}
      initialResetToken={sp.token}
      initialResetUid={sp.uid}
      initialEmailResetConfigured={emailStatus.configured}
    />
  );
}

export default function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    reason?: string;
    mode?: string;
    token?: string;
    uid?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#04110D] font-mono text-sm text-emerald-300">
          INITIALIZING SECURITY CONSOLE...
        </div>
      }
    >
      <LoginGate searchParams={searchParams} />
    </Suspense>
  );
}
