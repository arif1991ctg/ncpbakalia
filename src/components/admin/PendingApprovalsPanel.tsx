"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  XCircle,
  Clock,
  ExternalLink,
  Loader2,
} from "lucide-react";
import type { PendingReviewItem } from "@/types/database";
import { reviewPendingContentAction } from "@/app/actions/admin";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";

export function PendingApprovalsPanel({
  items,
}: {
  items: PendingReviewItem[];
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  if (items.length === 0) {
    return null;
  }

  const handleDecision = (
    item: PendingReviewItem,
    decision: "approve" | "reject"
  ) => {
    startTransition(async () => {
      const res = await reviewPendingContentAction(
        item.collection,
        item.id,
        decision
      );
      setFeedback({ ok: res.success, msg: res.message });
    });
  };

  return (
    <section className="rounded-2xl border border-amber-300 bg-amber-50/70 p-3 shadow-xs sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white">
            <Clock className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-extrabold text-amber-950 sm:text-base">
            {isEn
              ? `Pending Content Approvals (${items.length})`
              : `পোস্ট / কন্টেন্ট অনুমোদন অপেক্ষমাণ (${toBengaliDigits(items.length)})`}
          </h3>
        </div>
      </div>

      {feedback && (
        <div
          className={`mb-2.5 rounded-xl border px-3 py-2 text-xs font-medium ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/30 bg-red-50 text-red-900"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="divide-y divide-amber-200/70 rounded-xl border border-amber-200 bg-white">
        {items.map((item) => (
          <div
            key={`${item.collection}-${item.id}`}
            className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-[#006A4E]/10 px-2 py-0.5 text-[11px] font-bold text-[#006A4E]">
                  {item.typeLabel}
                </span>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                  {item.submittedByName} ({item.submittedByDesignation})
                </span>
                <span className="text-[11px] text-slate-400">
                  {isEn
                    ? new Date(item.createdAt).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    : formatBengaliDate(item.createdAt, { includeTime: true })}
                </span>
              </div>

              <div className="line-clamp-1 break-words text-sm font-bold text-[#0D1B16]">
                {item.title}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <Link
                href={item.adminHref}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{isEn ? "View" : "দেখুন"}</span>
              </Link>

              <button
                type="button"
                disabled={isPending}
                onClick={() => handleDecision(item, "approve")}
                className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E] px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#004D38] disabled:opacity-50"
              >
                {isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>{isEn ? "Publish" : "প্রকাশ করুন"}</span>
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={() => handleDecision(item, "reject")}
                className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-bold text-[#E63946] transition hover:bg-[#E63946] hover:text-white disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>{isEn ? "Reject" : "বাতিল"}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
