"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";

export function PrintApplicationToolbar() {
  return (
    <div className="print:hidden sticky top-0 z-30 border-b border-[#DBE7E1] bg-white/95 px-4 py-3 shadow-xs backdrop-blur-md">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/membership"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-2 text-xs font-bold text-[#004D38] transition hover:bg-emerald-50 sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>ফিরে যান</span>
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          data-testid="print-dossier-btn"
          className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#004D38] sm:text-sm"
        >
          <Printer className="h-4 w-4" />
          <span>প্রিন্ট করুন / PDF হিসেবে সংরক্ষণ</span>
        </button>
      </div>
    </div>
  );
}
