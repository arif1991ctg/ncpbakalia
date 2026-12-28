import React from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Droplets } from "lucide-react";
import { requireAdmin } from "@/lib/data/admin-auth";
import {
  canManageBloodNetwork,
  getAdminBloodDirectoryData,
} from "@/lib/data/blood-queries";
import { BloodManagerClient } from "@/components/admin/BloodManagerClient";
import { SetupRequiredBanner } from "@/components/ui/StateBlocks";

export const metadata: Metadata = {
  title: "রক্তদান ও ডোনার নেটওয়ার্ক",
  robots: { index: false, follow: false },
};

export default async function AdminBloodPage() {
  await connection();
  const session = await requireAdmin();
  if (!canManageBloodNetwork(session.profile)) {
    redirect("/admin?error=forbidden");
  }

  const res = await getAdminBloodDirectoryData();

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-[#D7E4DE] bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[#C82834] ring-1 ring-rose-200">
            <Droplets className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[#05513A] uppercase">
              জরুরি মানবিক সমন্বয় ডেস্ক
            </p>
            <h1 className="mt-0.5 text-xl font-black text-[#033F2D] sm:text-2xl">
              জরুরি রক্তদান ও ডোনার নেটওয়ার্ক
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              জরুরি রক্তের আবেদন সমন্বয়, প্রস্তুত ডোনার তালিকা (এনসিপি সদস্য + স্বেচ্ছাসেবী) এবং ৯০ দিনের বিশ্রাম ট্র্যাকিং।
            </p>
          </div>
        </div>
      </div>

      {!res.isConfigured ? (
        <SetupRequiredBanner context="জরুরি রক্তদান নেটওয়ার্ক" />
      ) : res.error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {res.error}
        </div>
      ) : (
        <BloodManagerClient
          donors={res.data.donors}
          requests={res.data.requests}
        />
      )}
    </div>
  );
}
