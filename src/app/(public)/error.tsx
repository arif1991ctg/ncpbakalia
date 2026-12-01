"use client";

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function PublicError({
  reset,
}: {
  error: unknown;
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-[#E63946]">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h2 className="text-2xl font-bold text-[#0D1B16]">
        দুঃখিত, পাতাটি লোড করতে সমস্যা হয়েছে
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        সার্ভার বা নেটওয়ার্ক সংযোগে সাময়িক ত্রুটি দেখা দিয়েছে। অনুগ্রহ করে আবার
        চেষ্টা করুন।
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#004D38]"
      >
        <RotateCcw className="h-4 w-4" />
        <span>আবার চেষ্টা করুন</span>
      </button>
    </div>
  );
}
