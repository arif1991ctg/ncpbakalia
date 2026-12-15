"use client";

import React, { useState, useTransition } from "react";
import {
  CheckCircle2,
  Loader2,
  ShieldAlert,
  UserCheck,
  XCircle,
} from "lucide-react";
import { reviewAuthorizationRequestAction } from "@/app/actions/authorization";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import type { AdminAuthorizationRequest } from "@/types/database";

export function PendingAuthRequestsPanel({
  items,
}: {
  items: AdminAuthorizationRequest[];
}) {
  const [rows, setRows] = useState<AdminAuthorizationRequest[]>(items);
  const [isPending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    msg: string;
  } | null>(null);

  if (rows.length === 0) {
    return null;
  }

  const handleDecision = (
    req: AdminAuthorizationRequest,
    decision: "approve" | "reject"
  ) => {
    setBusyId(req.id);
    setFeedback(null);
    startTransition(async () => {
      try {
        const res = await reviewAuthorizationRequestAction(req.id, decision);
        setFeedback({ ok: res.success, msg: res.message });
        if (res.success) {
          setRows((prev) => prev.filter((item) => item.id !== req.id));
        }
      } finally {
        setBusyId(null);
      }
    });
  };

  return (
    <section
      data-testid="pending-auth-requests-panel"
      className="rounded-2xl border-2 border-[#E63946]/35 bg-red-50/45 p-4 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-200/80 pb-4">
        <div className="flex items-start gap-2.5 sm:items-center">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E63946] text-white sm:h-10 sm:w-10">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-extrabold text-[#7F1D1D] sm:text-lg">
              অ্যাডমিন অনুমোদন অনুরোধ ({toBengaliDigits(rows.length)})
            </h3>
            <p className="text-xs leading-relaxed text-red-900/80">
              অন্যান্য লগইন ব্যবহারকারীর তথ্য পরিবর্তন, সদস্যপদ ডিলিট ও অন্যান্য
              গুরুত্বপূর্ণ কাজের অনুমোদন (সুপার এডমিন অনুমোদন করলে কার্যকর হবে)
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`mt-4 rounded-xl border px-4 py-2.5 text-sm font-semibold ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/35 bg-red-50 text-red-900"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="mt-4 divide-y divide-red-100 rounded-xl border border-red-200/70 bg-white">
        {rows.map((req) => {
          const itemBusy = isPending && busyId === req.id;
          return (
            <div
              key={req.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 font-bold text-[#006A4E]">
                    {req.module_label}
                  </span>
                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-bold text-[#C81E2B]">
                    {req.action_label}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                    <UserCheck className="h-3 w-3" />
                    <span>
                      {req.requested_by_name} ({req.requested_by_designation})
                    </span>
                  </span>
                </div>

                <div className="break-words text-sm font-extrabold text-[#0D1B16] sm:text-base">
                  {req.target_title}
                </div>
                <div className="text-[11px] text-slate-500">
                  অনুরোধের সময়: {formatBengaliDate(req.created_at)}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleDecision(req, "approve")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-3.5 py-2 text-xs font-extrabold text-white shadow-2xs transition hover:bg-[#004D38] disabled:opacity-50"
                >
                  {itemBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  <span>অনুমোদন ও কার্যকর করুন</span>
                </button>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleDecision(req, "reject")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E63946]/30 bg-red-50 px-3.5 py-2 text-xs font-bold text-[#E63946] transition hover:bg-[#E63946] hover:text-white disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>প্রত্যাখ্যান</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
