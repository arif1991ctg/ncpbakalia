"use client";

import React, { useEffect } from "react";
import { Printer, X } from "lucide-react";

export function VoterPrintToolbar({
  title,
  countLabel,
  autoPrint = false,
}: {
  title: string;
  countLabel: string;
  autoPrint?: boolean;
}) {
  useEffect(() => {
    if (!autoPrint) return;
    const t = window.setTimeout(() => {
      try {
        window.print();
      } catch {
        // Ignore print blocked
      }
    }, 450);
    return () => window.clearTimeout(t);
  }, [autoPrint]);

  return (
    <div className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 shadow-xs backdrop-blur-xs print:hidden">
      <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold text-[#004D38]">
            {title}
          </div>
          <div className="text-[11px] text-slate-500">
            {countLabel} • PDF সেভ করতে প্রিন্ট ডায়ালগে &ldquo;Save as PDF&rdquo; নির্বাচন করুন
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#004D38]"
          >
            <Printer className="h-4 w-4" />
            <span>প্রিন্ট / PDF সংরক্ষণ</span>
          </button>
          <button
            type="button"
            onClick={() => window.close()}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
            <span>বন্ধ করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
}
