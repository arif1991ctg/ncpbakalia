"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bell,
  Calendar,
  Download,
  Eye,
  FileText,
  ArrowRight,
  Loader2,
  Paperclip,
} from "lucide-react";
import type { NoticeItem } from "@/types/database";
import { formatBengaliDate, getPriorityMeta } from "@/lib/utils/bengali";
import {
  buildNoticeDownloadFilename,
  isPdfAttachment,
  triggerAttachmentDownload,
} from "@/lib/utils/attachments";
import { NoticeDetailModal } from "@/components/notices/NoticeDetailModal";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

export function HomeNoticeSpotlight({
  notices,
}: {
  notices: NoticeItem[];
}) {
  const [lang] = useSiteLanguage();
  const [activeNotice, setActiveNotice] = useState<NoticeItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  if (notices.length === 0) return null;

  const primary = notices[0];
  const secondary = notices.slice(1, 4);
  const pMeta = getPriorityMeta(primary.priority);
  const primaryHasImage =
    Boolean(primary.attachment_url) && !isPdfAttachment(primary.attachment_url);
  const snippet =
    primary.summary?.trim() ||
    primary.content
      .split(/\r?\n/)
      .find((line) => line.trim().length > 0)
      ?.trim() ||
    "";

  const handleQuickDownload = async (
    e: React.MouseEvent,
    notice: NoticeItem
  ) => {
    e.stopPropagation();
    if (!notice.attachment_url || downloadingId) return;
    setDownloadingId(notice.id);
    try {
      await triggerAttachmentDownload(
        notice.attachment_url,
        buildNoticeDownloadFilename(notice, notice.attachment_url)
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <section
      aria-label="সাংগঠনিক নোটিশ"
      className="relative border-b border-[#DBE7E1] bg-gradient-to-b from-[#F4F8F6] via-[#FAFDFB] to-white py-5 sm:py-8"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Focused Notice Hub Header directly below Hero */}
        <div className="mb-3.5 flex items-center justify-between gap-2 sm:mb-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#006A4E] text-white shadow-2xs sm:h-8 sm:w-8">
              <Bell className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-base font-extrabold text-[#0D1B16] sm:text-xl">
                {lang === "en" ? "Organizational Notices" : "সাংগঠনিক নোটিশ"}
              </h2>
            </div>
          </div>

          <Link
            href="/notices"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#006A4E]/25 bg-white px-3 py-1 text-xs font-bold text-[#006A4E] shadow-2xs transition hover:border-[#006A4E] hover:bg-[#006A4E] hover:text-white"
          >
            <span>{lang === "en" ? "All Notices" : "সব নোটিশ"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Highlighted Official Notice Card */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setActiveNotice(primary)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setActiveNotice(primary);
            }
          }}
          className="group relative cursor-pointer overflow-hidden rounded-2xl border border-[#006A4E]/25 bg-white shadow-md transition hover:-translate-y-0.5 hover:border-[#006A4E]/55 hover:shadow-xl focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#006A4E]"
        >
          <div className="h-1 w-full bg-gradient-to-r from-[#E63946] via-[#006A4E] to-[#004D38]" />

          <div className="flex flex-col gap-4 p-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
              {primaryHasImage && primary.attachment_url && (
                <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-[#DBE7E1] bg-slate-50 shadow-xs sm:h-24 sm:w-20">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={optimizeCloudinaryUrl(primary.attachment_url, 240)}
                    alt={`${primary.title} প্রিভিউ`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-top transition group-hover:scale-105"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-[#004D38]/90 py-0.5 text-center text-[9px] font-bold text-white">
                    ফাইল
                  </span>
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1.5 sm:space-y-2">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E63946] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs sm:text-xs">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                    <span>{pMeta.label}</span>
                  </span>

                  {primary.notice_number && (
                    <span className="rounded-full border border-[#DBE7E1] bg-[#F4F8F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#004D38]">
                      স্মারক: {primary.notice_number}
                    </span>
                  )}

                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 sm:text-xs">
                    <Calendar className="h-3 w-3 text-[#006A4E]" />
                    <span>{formatBengaliDate(primary.published_at)}</span>
                  </span>
                </div>

                <h3 className="text-base font-bold leading-snug text-[#0D1B16] transition group-hover:text-[#006A4E] sm:text-xl">
                  {primary.title}
                </h3>

                {snippet && (
                  <p className="line-clamp-2 max-w-3xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                    {snippet}
                  </p>
                )}
              </div>
            </div>

            {/* Smart Single-Row Action Buttons */}
            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveNotice(primary);
                }}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#006A4E] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#004D38] sm:flex-initial sm:px-4 sm:text-sm"
              >
                {primary.attachment_url ? (
                  <Eye className="h-4 w-4 shrink-0" />
                ) : (
                  <FileText className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {primary.attachment_url
                    ? lang === "en"
                      ? "View File"
                      : "ফাইল দেখুন"
                    : lang === "en"
                      ? "View Details"
                      : "বিস্তারিত দেখুন"}
                </span>
              </button>

              {primary.attachment_url && (
                <button
                  type="button"
                  onClick={(e) => handleQuickDownload(e, primary)}
                  disabled={downloadingId === primary.id}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#006A4E] bg-[#F4F8F6] px-3.5 py-2 text-xs font-bold text-[#004D38] transition hover:bg-[#006A4E] hover:text-white disabled:opacity-60 sm:flex-initial sm:px-4 sm:text-sm"
                >
                  {downloadingId === primary.id ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4 shrink-0" />
                  )}
                  <span>{lang === "en" ? "Download" : "ডাউনলোড"}</span>
                </button>
              )}
            </div>
          </div>

          {/* Secondary Recent Circulars in Compact List */}
          {secondary.length > 0 && (
            <div className="divide-y divide-[#DBE7E1]/70 border-t border-[#DBE7E1] bg-[#F4F8F6]/70">
              {secondary.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveNotice(item);
                  }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-emerald-50/70 sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#006A4E]" />
                    <span className="truncate text-xs font-semibold text-[#0D1B16] sm:text-sm">
                      {item.title}
                    </span>
                    {item.attachment_url && (
                      <Paperclip className="h-3.5 w-3.5 shrink-0 text-[#E63946]" />
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] font-bold text-[#006A4E]">
                    {lang === "en" ? "View →" : "দেখুন →"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <NoticeDetailModal
        notice={activeNotice}
        onClose={() => setActiveNotice(null)}
      />
    </section>
  );
}
