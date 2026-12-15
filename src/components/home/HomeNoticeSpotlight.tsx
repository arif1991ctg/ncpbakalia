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

export function HomeNoticeSpotlight({
  notices,
}: {
  notices: NoticeItem[];
}) {
  const [activeNotice, setActiveNotice] = useState<NoticeItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  if (notices.length === 0) return null;

  const primary = notices[0];
  const secondary = notices.slice(1, 3);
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
      aria-label="গুরুত্বপূর্ণ সাংগঠনিক নোটিশ"
      className="relative border-b border-[#DBE7E1] bg-gradient-to-b from-[#F4F8F6] to-white py-5 sm:py-7"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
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
          className="group relative cursor-pointer overflow-hidden rounded-2xl border-2 border-[#006A4E]/25 bg-white shadow-md transition hover:-translate-y-0.5 hover:border-[#006A4E]/55 hover:shadow-xl focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#006A4E]"
        >
          {/* Top Accent Bar */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#E63946] via-[#006A4E] to-[#004D38]" />

          <div className="flex flex-col gap-5 p-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            {/* Left Content */}
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E63946] px-3 py-1 text-xs font-bold text-white shadow-xs">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                  <span>{pMeta.label}</span>
                </span>

                <span className="inline-flex items-center gap-1 rounded-full bg-[#006A4E]/10 px-3 py-1 text-xs font-bold text-[#006A4E]">
                  <Bell className="h-3.5 w-3.5" />
                  <span>{primary.category}</span>
                </span>

                {primary.notice_number && (
                  <span className="rounded-full border border-[#DBE7E1] bg-[#F4F8F6] px-3 py-1 text-xs font-semibold text-[#004D38]">
                    স্মারক নং: {primary.notice_number}
                  </span>
                )}

                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5 text-[#006A4E]" />
                  <span>{formatBengaliDate(primary.published_at)}</span>
                </span>
              </div>

              <h2 className="text-xl font-bold leading-snug text-[#0D1B16] transition group-hover:text-[#006A4E] sm:text-2xl">
                {primary.title}
              </h2>

              {snippet && (
                <p className="line-clamp-2 max-w-3xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {snippet}
                </p>
              )}
            </div>

            {/* Right Document Thumbnail + Smart Actions */}
            <div className="flex shrink-0 flex-wrap items-center gap-3 sm:gap-4">
              {primaryHasImage && primary.attachment_url && (
                <div className="relative hidden h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-[#DBE7E1] bg-slate-50 shadow-xs sm:block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={optimizeCloudinaryUrl(primary.attachment_url, 240)}
                    alt={`${primary.title} প্রিভিউ`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-top transition group-hover:scale-105"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-[#004D38]/85 py-0.5 text-center text-[9px] font-bold text-white">
                    ফাইল দেখুন
                  </span>
                </div>
              )}

              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveNotice(primary);
                  }}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#004D38] sm:flex-initial sm:text-sm"
                >
                  {primary.attachment_url ? (
                    <Eye className="h-4 w-4 shrink-0" />
                  ) : (
                    <FileText className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {primary.attachment_url
                      ? "নোটিশ ও ফাইল দেখুন"
                      : "বিস্তারিত দেখুন"}
                  </span>
                </button>

                {primary.attachment_url && (
                  <button
                    type="button"
                    onClick={(e) => handleQuickDownload(e, primary)}
                    disabled={downloadingId === primary.id}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#006A4E] bg-[#F4F8F6] px-4 py-2.5 text-xs font-bold text-[#004D38] transition hover:bg-[#006A4E] hover:text-white disabled:opacity-60 sm:flex-initial sm:text-sm"
                  >
                    {downloadingId === primary.id ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4 shrink-0" />
                    )}
                    <span>ডাউনলোড</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Optional Compact Secondary Important Notices Strip */}
          {secondary.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DBE7E1] bg-[#F4F8F6]/70 px-4 py-2.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-slate-500">
                  আরও নোটিশ:
                </span>
                {secondary.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveNotice(item);
                    }}
                    className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border border-[#DBE7E1] bg-white px-3 py-1 text-xs font-semibold text-[#0D1B16] transition hover:border-[#006A4E] hover:text-[#006A4E]"
                  >
                    {item.attachment_url && (
                      <Paperclip className="h-3 w-3 shrink-0 text-[#E63946]" />
                    )}
                    <span className="truncate sm:max-w-[230px]">{item.title}</span>
                  </button>
                ))}
              </div>

              <Link
                href="/notices"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#006A4E] hover:underline"
              >
                <span>সকল নোটিশ</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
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
