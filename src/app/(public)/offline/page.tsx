import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff, RefreshCw, Home } from "lucide-react";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata({
  title: "ইন্টারনেট সংযোগ নেই",
  description: "অনুগ্রহ করে ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।",
  path: "/offline",
  noIndex: true,
});

export default function OfflinePage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-[#F4F8F6] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-[#DBE7E1] bg-white p-7 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#004D38]/10 text-[#004D38]">
          <WifiOff className="h-7 w-7 text-[#C81E2B]" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-[#0D1B16]">
          ইন্টারনেট সংযোগ নেই
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          আপনার ডিভাইসটি বর্তমানে অফলাইনে আছে। মোবাইল ডেটা বা Wi-Fi চালু করে
          পুনরায় চেষ্টা করুন।
        </p>
        <div className="mt-6 grid grid-cols-2 gap-2.5">
          <Link
            href="/"
            prefetch={false}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#004D38] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#003A2A]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>আবার চেষ্টা</span>
          </Link>
          <Link
            href="/"
            prefetch={false}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-white px-4 py-2.5 text-xs font-bold text-[#004D38] transition hover:bg-[#F4F8F6]"
          >
            <Home className="h-3.5 w-3.5" />
            <span>হোমপেজ</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
