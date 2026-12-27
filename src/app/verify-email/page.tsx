import React, { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { VerifyEmailLinkClient } from "@/components/auth/VerifyEmailLinkClient";

export const metadata: Metadata = {
  title: "ইমেইল ভেরিফিকেশন | এনসিপি বাকলিয়া",
  robots: { index: false, follow: false },
};

async function VerifyEmailGate({
  searchParams,
}: {
  searchParams: Promise<{ uid?: string; token?: string }>;
}) {
  await connection();
  const sp = await searchParams;
  return <VerifyEmailLinkClient uid={sp.uid} token={sp.token} />;
}

export default function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ uid?: string; token?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#04110D] font-mono text-sm text-emerald-300">
          VERIFYING EMAIL...
        </div>
      }
    >
      <VerifyEmailGate searchParams={searchParams} />
    </Suspense>
  );
}
