"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  X,
  FileText,
  Calendar,
  Paperclip,
  Share2,
} from "lucide-react";
import type { NoticeItem } from "@/types/database";
import { formatBengaliDate, getPriorityMeta } from "@/lib/utils/bengali";
import { isPdfAttachment } from "@/lib/utils/attachments";

export function NoticeDetailModal({
  notice,
  onClose,
}: {
  notice: NoticeItem | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!notice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [notice, onClose]);

  if (!notice || typeof document === "undefined") return null;

  const pMeta = getPriorityMeta(notice.priority);
  const attachmentUrl = notice.attachment_url;
  const isPdf = isPdfAttachment(attachmentUrl);
  const pdfViewerUrl =
    attachmentUrl && isPdf
      ? `${attachmentUrl.split("#")[0]}#toolbar=0&navpanes=0`
      : null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notice-modal-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-2 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#F4F8F6] via-white to-white px-4 py-3.5 sm:gap-4 sm:px-7 sm:py-5">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold sm:px-3 sm:text-xs ${pMeta.badgeClass}`}
              >
                {pMeta.label}
              </span>
              <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#006A4E] sm:text-xs">
                {notice.category}
              </span>
              {notice.notice_number && (
                <span className="break-words rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 sm:text-xs">
                  স্মারক নং: {notice.notice_number}
                </span>
              )}
            </div>

            <h3
              id="notice-modal-title"
              className="break-words text-lg font-bold leading-snug text-[#0D1B16] sm:text-2xl"
            >
              {notice.title}
            </h3>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-[#006A4E]" />
              <span>
                প্রকাশিত:{" "}
                {formatBengaliDate(notice.published_at, {
                  includeWeekday: true,
                })}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="shrink-0 rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body + Inline File Viewer */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {notice.content && (
            <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700 sm:text-base">
              {notice.content}
            </div>
          )}

          {attachmentUrl && (
            <div className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6]/70">
              {/* Attachment Header (view-only, no download options) */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBE7E1] bg-white px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#004D38] sm:text-sm">
                  <Paperclip className="h-4 w-4 text-[#E63946]" />
                  <span>
                    {isPdf
                      ? "সংযুক্ত দাপ্তরিক নথি (PDF — শুধুমাত্র প্রদর্শন)"
                      : "সংযুক্ত দাপ্তরিক নোটিশ কপি (শুধুমাত্র প্রদর্শন)"}
                  </span>
                </div>
              </div>

              {/* Inline File Render (view-only) */}
              <div
                className="p-3 sm:p-4"
                onContextMenu={(e) => e.preventDefault()}
              >
                {isPdf && pdfViewerUrl ? (
                  <div className="space-y-3">
                    <iframe
                      src={pdfViewerUrl}
                      title={`${notice.title} — দাপ্তরিক নথি`}
                      className="h-[60vh] w-full rounded-xl border border-[#DBE7E1] bg-white"
                    />
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[#006A4E]" />
                      <span>
                        এই দাপ্তরিক নোটিশটি শুধুমাত্র অনলাইনে দেখার জন্য প্রদর্শিত।
                      </span>
                    </p>
                  </div>
                ) : (
                  <div className="relative overflow-hidden rounded-xl border border-[#DBE7E1] bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={attachmentUrl}
                      alt={`${notice.title} — সংযুক্ত দাপ্তরিক নোটিশ`}
                      draggable={false}
                      onContextMenu={(e) => e.preventDefault()}
                      className="mx-auto max-h-[72vh] w-full select-none object-contain"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/80 px-5 py-3.5 sm:px-7">
          <div className="text-xs text-slate-500">
            জাতীয় নাগরিক পার্টি (এনসিপি) • বাকলিয়া থানা কমিটি
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/notices/${encodeURIComponent(notice.id)}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#006A4E]/30 bg-[#006A4E]/10 px-3.5 py-2 text-xs font-bold text-[#004D38] transition hover:bg-[#006A4E] hover:text-white sm:text-sm"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>লিংক ও শেয়ার</span>
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 sm:text-sm"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
