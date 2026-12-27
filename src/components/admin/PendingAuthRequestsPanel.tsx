"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldAlert,
  UserCheck,
  XCircle,
} from "lucide-react";
import { reviewAuthorizationRequestAction } from "@/app/actions/authorization";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import type { AdminAuthorizationRequest } from "@/types/database";

function getAuthorizationTargetHref(req: AdminAuthorizationRequest): string {
  switch (req.action_type) {
    case "delete_membership":
      return req.target_id
        ? `/admin/membership?open=${encodeURIComponent(req.target_id)}`
        : "/admin/membership";
    case "upsert_member":
    case "bulk_import_members":
    case "update_member_photo":
    case "reorder_members":
    case "delete_member":
      return "/admin/members";
    case "save_hero":
      return "/admin/hero";
    case "save_settings":
      return "/admin/settings";
    case "delete_news":
    case "toggle_publish_news":
      return "/admin/news";
    case "delete_notice":
    case "delete_program":
      return "/admin/notices";
    case "delete_ticker":
    case "toggle_publish_ticker":
      return "/admin/ticker";
    case "delete_gallery":
    case "toggle_publish_gallery":
      return "/admin/gallery";
    case "delete_message":
      return "/admin/messages";
    default:
      return "/admin";
  }
}

export function PendingAuthRequestsPanel({
  items,
}: {
  items: AdminAuthorizationRequest[];
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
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
      className="rounded-2xl border border-[#E63946]/35 bg-red-50/40 p-3 shadow-xs sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E63946] text-white">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-extrabold text-[#7F1D1D] sm:text-base">
            {isEn
              ? `Admin Authorization Requests (${rows.length})`
              : `অ্যাডমিন অনুমোদন অনুরোধ (${toBengaliDigits(rows.length)})`}
          </h3>
        </div>
        <span className="text-[11px] font-semibold text-red-900/75">
          {isEn
            ? "Click title to inspect target record"
            : "ট্র্যাকিংয়ে ক্লিক করলে মূল আবেদনে যাবে"}
        </span>
      </div>

      {feedback && (
        <div
          className={`mb-2.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/35 bg-red-50 text-red-900"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="divide-y divide-red-100 rounded-xl border border-red-200/70 bg-white">
        {rows.map((req) => {
          const itemBusy = isPending && busyId === req.id;
          const targetHref = getAuthorizationTargetHref(req);
          const isMembershipDelete = req.action_type === "delete_membership";
          return (
            <div
              key={req.id}
              className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={targetHref}
                    className="inline-flex items-center gap-1 text-sm font-extrabold text-[#004D38] underline-offset-2 transition hover:text-[#006A4E] hover:underline"
                  >
                    <span>{req.target_title}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </Link>

                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    <UserCheck className="h-3 w-3 text-[#E63946]" />
                    <span>
                      {isEn ? "Requested by:" : "অনুরোধ:"} {req.requested_by_name} (
                      {req.requested_by_designation})
                    </span>
                  </span>

                  {!isMembershipDelete && (
                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-[#C81E2B]">
                      {req.action_label}
                    </span>
                  )}
                </div>

                <div className="text-[11px] text-slate-500">
                  {isEn
                    ? new Date(req.created_at).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    : formatBengaliDate(req.created_at, { includeTime: true })}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleDecision(req, "approve")}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E] px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:bg-[#004D38] disabled:opacity-50"
                >
                  {itemBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  <span>{isEn ? "Approve" : "অনুমোদন"}</span>
                </button>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleDecision(req, "reject")}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E63946]/30 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-[#E63946] transition hover:bg-[#E63946] hover:text-white disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>{isEn ? "Reject" : "বাতিল"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
