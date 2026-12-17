"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { Clock, MapPin, X } from "lucide-react";
import {
  CITIZEN_ISSUE_STATUS_META,
  getIssueWardLabelBn,
  type PublicCitizenIssue,
} from "@/lib/issues/constants";
import { formatBengaliDate } from "@/lib/utils/bengali";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";

export function IssueDetailModal({
  issue,
  onClose,
}: {
  issue: PublicCitizenIssue | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!issue) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [issue, onClose]);

  if (!issue || typeof document === "undefined") return null;

  const statusMeta =
    CITIZEN_ISSUE_STATUS_META[issue.status] ?? CITIZEN_ISSUE_STATUS_META.received;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-2.5 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#DBE7E1] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 bg-[#F4F8F6] px-5 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span
                className={`rounded-full border px-2.5 py-0.5 font-bold ${statusMeta.badgeClass}`}
              >
                {statusMeta.labelBn}
              </span>
              <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 font-bold text-[#004D38]">
                {getIssueWardLabelBn(issue.ward)}
              </span>
              <span className="font-mono text-slate-500">{issue.tracking_id}</span>
            </div>
            <h3 className="text-base font-extrabold text-[#0D1B16] sm:text-xl">
              {issue.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="shrink-0 rounded-full bg-white p-1.5 text-slate-600 transition hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-semibold text-[#004D38]">
              <MapPin className="h-3.5 w-3.5 text-[#E63946]" />
              {issue.area_name}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-[#006A4E]" />
              {formatBengaliDate(issue.created_at)}
            </span>
            <span>{issue.category}</span>
          </div>

          <p className="whitespace-pre-line leading-relaxed text-slate-700">
            {issue.description}
          </p>

          {(issue.before_photo_url || issue.after_photo_url) && (
            <div
              className={`grid gap-3 ${
                issue.before_photo_url && issue.after_photo_url ? "sm:grid-cols-2" : ""
              }`}
            >
              {issue.before_photo_url && (
                <div className="overflow-hidden rounded-2xl border border-[#DBE7E1]">
                  <div className="bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800">
                    পূর্বের অবস্থা
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={optimizeCloudinaryUrl(issue.before_photo_url, 900)}
                    alt="পূর্বের অবস্থা"
                    className="max-h-72 w-full object-cover"
                  />
                </div>
              )}
              {issue.after_photo_url && (
                <div className="overflow-hidden rounded-2xl border border-emerald-200">
                  <div className="bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
                    উদ্যোগ / সমাধানের পর
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={optimizeCloudinaryUrl(issue.after_photo_url, 900)}
                    alt="সমাধানের পর"
                    className="max-h-72 w-full object-cover"
                  />
                </div>
              )}
            </div>
          )}

          {issue.resolution_note && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs leading-relaxed text-[#003B2A] sm:text-sm">
              <div className="mb-1 font-extrabold text-[#006A4E]">
                এনসিপি বাকলিয়া থানা কমিটির উদ্যোগ / আপডেট
              </div>
              <p className="whitespace-pre-line">{issue.resolution_note}</p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
