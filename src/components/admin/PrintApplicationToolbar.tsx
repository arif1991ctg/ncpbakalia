"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { downloadMembershipDossierFile } from "@/lib/membership/export-file";
import type { MembershipApplication } from "@/types/database";

export function PrintApplicationToolbar({
  application,
  autoPrint = false,
}: {
  application: MembershipApplication;
  autoPrint?: boolean;
}) {
  useEffect(() => {
    if (!autoPrint) return;
    const timer = window.setTimeout(() => {
      window.print();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [autoPrint]);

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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadMembershipDossierFile(application)}
            data-testid="download-dossier-btn"
            className="inline-flex items-center gap-2 rounded-xl border border-[#006A4E]/35 bg-white px-4 py-2 text-xs font-extrabold text-[#004D38] shadow-2xs transition hover:bg-emerald-50 sm:text-sm"
          >
            <Download className="h-4 w-4" />
            <span>ডাউনলোড (ফাইল)</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            data-testid="print-dossier-btn"
            className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#004D38] sm:text-sm"
          >
            <Printer className="h-4 w-4" />
            <span>প্রিন্ট / PDF সংরক্ষণ</span>
          </button>
        </div>
      </div>
    </div>
  );
}
