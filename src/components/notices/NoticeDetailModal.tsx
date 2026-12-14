"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Download,
  ExternalLink,
  FileText,
  Calendar,
  Loader2,
  Paperclip,
  ZoomIn,
} from "lucide-react";
import type { NoticeItem } from "@/types/database";
import { formatBengaliDate, getPriorityMeta } from "@/lib/utils/bengali";
import {
  buildNoticeDownloadFilename,
  isPdfAttachment,
  triggerAttachmentDownload,
} from "@/lib/utils/attachments";

export function NoticeDetailModal({
  notice,
  onClose,
}: {
  notice: NoticeItem | null;
  onClose: () => void;
}) {
  const [downloading, setDownloading] = useState(false);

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

  const handleDownload = async () => {
    if (!attachmentUrl || downloading) return;
    setDownloading(true);
    try {
      const filename = buildNoticeDownloadFilename(notice, attachmentUrl);
      await triggerAttachmentDownload(attachmentUrl, filename);
    } finally {
      setDownloading(false);
    }
  };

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
              {/* Attachment Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBE7E1] bg-white px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#004D38] sm:text-sm">
                  <Paperclip className="h-4 w-4 text-[#E63946]" />
                  <span>
                    {isPdf
                      ? "সংযুক্ত দাপ্তরিক নথি (PDF)"
                      : "সংযুক্ত দাপ্তরিক নোটিশ কপি"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#006A4E] hover:text-[#006A4E]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>পূর্ণ মাপে দেখুন</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={downloading}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#004D38] disabled:opacity-60"
                  >
                    {downloading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>{downloading ? "ডাউনলোড হচ্ছে..." : "ডাউনলোড করুন"}</span>
                  </button>
                </div>
              </div>

              {/* Inline File Render */}
              <div className="p-3 sm:p-4">
                {isPdf ? (
                  <div className="space-y-3">
                    <iframe
                      src={attachmentUrl}
                      title={`${notice.title} — দাপ্তরিক নথি`}
                      className="h-[60vh] w-full rounded-xl border border-[#DBE7E1] bg-white"
                    />
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <FileText className="h-3.5 w-3.5 text-[#006A4E]" />
                      <span>
                        মোবাইল ব্রাউজারে PDF প্রিভিউ না দেখালে উপরের &ldquo;ডাউনলোড
                        করুন&rdquo; বা &ldquo;পূর্ণ মাপে দেখুন&rdquo; বাটন ব্যবহার
                        করুন।
                      </span>
                    </p>
                  </div>
                ) : (
                  <a
                    href={attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="পূর্ণ আকারে দেখতে ক্লিক করুন"
                    className="group relative block overflow-hidden rounded-xl border border-[#DBE7E1] bg-white"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={attachmentUrl}
                      alt={`${notice.title} — সংযুক্ত দাপ্তরিক নোটিশ`}
                      className="mx-auto max-h-[72vh] w-full object-contain"
                    />
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white opacity-90 transition group-hover:bg-[#006A4E]">
                      <ZoomIn className="h-3.5 w-3.5" />
                      <span>বড় করে দেখুন</span>
                    </span>
                  </a>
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
            {attachmentUrl && (
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#004D38] disabled:opacity-60 sm:text-sm"
              >
                {downloading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>{downloading ? "ডাউনলোড হচ্ছে..." : "ফাইল ডাউনলোড"}</span>
              </button>
            )}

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
