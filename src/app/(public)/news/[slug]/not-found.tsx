import React from "react";
import Link from "next/link";
import { Newspaper, ArrowLeft } from "lucide-react";

export default function NewsNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#006A4E]/10 text-[#006A4E]">
        <Newspaper className="h-7 w-7" />
      </div>
      <h1 className="text-2xl font-bold text-[#0D1B16]">
        সংবাদটি খুঁজে পাওয়া যায়নি
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        আপনার অনুসন্ধানকৃত সংবাদটি মুছে ফেলা হয়েছে অথবা এখনো প্রকাশিত হয়নি।
      </p>
      <Link
        href="/news"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#004D38]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>সংবাদ তালিকায় ফিরে যান</span>
      </Link>
    </div>
  );
}
