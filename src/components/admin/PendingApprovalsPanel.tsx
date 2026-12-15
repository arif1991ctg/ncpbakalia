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
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";

export function PendingApprovalsPanel({
  items,
}: {
  items: PendingReviewItem[];
}) {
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
    <section className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 pb-4">
        <div className="flex items-start gap-2.5 sm:items-center">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white sm:h-10 sm:w-10">
            <Clock className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-amber-950 sm:text-lg">
              পোস্ট / কন্টেন্ট অনুমোদন অপেক্ষমাণ ({toBengaliDigits(items.length)})
            </h3>
            <p className="text-xs leading-relaxed text-amber-900/80">
              অন্যান্য লগইন ব্যবহারকারীর পাঠানো প্রতিটি কন্টেন্ট শুধুমাত্র সুপার
              এডমিনের অনুমোদনের পরই মূল ওয়েবসাইটে প্রকাশিত হবে
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`mt-4 rounded-xl border px-4 py-2.5 text-sm font-medium ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/30 bg-red-50 text-red-900"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="mt-4 divide-y divide-amber-200/70 rounded-xl border border-amber-200 bg-white">
        {items.map((item) => (
          <div
            key={`${item.collection}-${item.id}`}
            className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 font-bold text-[#006A4E]">
                  {item.typeLabel}
                </span>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
                  {item.submittedByName} ({item.submittedByDesignation})
                </span>
                <span className="text-slate-400">
                  {formatBengaliDate(item.createdAt)}
                </span>
              </div>

              <div className="line-clamp-2 break-words text-sm font-bold text-[#0D1B16] sm:truncate sm:text-base">
                {item.title}
              </div>
              <div className="text-xs text-slate-500">{item.subtitle}</div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Link
                href={item.adminHref}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>বিস্তারিত</span>
              </Link>

              <button
                type="button"
                disabled={isPending}
                onClick={() => handleDecision(item, "approve")}
                className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#004D38] disabled:opacity-50"
              >
                {isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>নিশ্চিত ও প্রকাশ করুন</span>
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={() => handleDecision(item, "reject")}
                className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-[#E63946] transition hover:bg-[#E63946] hover:text-white disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>প্রত্যাখ্যান</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
