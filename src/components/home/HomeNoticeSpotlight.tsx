"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Calendar,
  Eye,
  FileText,
} from "lucide-react";
import type { NoticeItem } from "@/types/database";
import {
  formatBengaliDate,
  getPriorityMeta,
  toBengaliDigits,
} from "@/lib/utils/bengali";
import { isPdfAttachment } from "@/lib/utils/attachments";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

const LazyNoticeDetailModal = dynamic(
  () =>
    import("@/components/notices/NoticeDetailModal").then(
      (m) => m.NoticeDetailModal
    ),
  { ssr: false }
);

function getNoticeSnippet(notice: NoticeItem): string {
  return (
    notice.summary?.trim() ||
    notice.content
      .split(/\r?\n/)
      .find((line) => line.trim().length > 0)
      ?.trim() ||
    ""
  );
}

function NoticeCard({
  notice,
  featured = false,
  lang,
  onOpen,
}: {
  notice: NoticeItem;
  featured?: boolean;
  lang: "bn" | "en";
  onOpen: (n: NoticeItem) => void;
}) {
  const pMeta = getPriorityMeta(notice.priority);
  const hasImage =
    Boolean(notice.attachment_url) && !isPdfAttachment(notice.attachment_url);
  const snippet = getNoticeSnippet(notice);
  const accentBar =
    notice.priority === "urgent"
      ? "from-[#C82834] via-[#E63946] to-[#05513A]"
      : notice.priority === "important"
        ? "from-[#E63946] via-[#05513A] to-[#033F2D]"
        : "from-[#05513A] via-[#0B7A58] to-[#033F2D]";

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(notice)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(notice);
        }
      }}
      className={`group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border bg-white shadow-2xs transition hover:-translate-y-0.5 hover:shadow-lg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#05513A] ${
        featured
          ? "border-[#05513A]/30 shadow-sm hover:border-[#05513A]/55"
          : "border-[#DBE7E1] hover:border-[#05513A]/45"
      }`}
    >
      <div className={`h-1 w-full bg-gradient-to-r ${accentBar}`} />

      <div
        className={`flex flex-1 flex-col justify-between gap-3.5 p-4 ${
          featured ? "sm:p-5 lg:flex-row lg:items-center lg:gap-5" : "sm:p-4"
        }`}
      >
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-3.5">
          {hasImage && notice.attachment_url && (
            <div
              className={`relative shrink-0 overflow-hidden rounded-xl border border-[#DBE7E1] bg-slate-50 shadow-2xs ${
                featured ? "h-20 w-16 sm:h-24 sm:w-20" : "h-18 w-14 sm:h-20 sm:w-16"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={optimizeCloudinaryUrl(notice.attachment_url, 220)}
                alt={`${notice.title} প্রিভিউ`}
                loading="lazy"
                decoding="async"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                className="h-full w-full select-none object-cover object-top transition group-hover:scale-105"
              />
              <span className="absolute inset-x-0 bottom-0 bg-[#033F2D]/90 py-0.5 text-center text-[9px] font-bold text-white">
                {lang === "en" ? "FILE" : "ফাইল"}
              </span>
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold sm:text-[11px] ${
                  notice.priority === "urgent" || notice.priority === "important"
                    ? "bg-[#C82834] text-white"
                    : pMeta.badgeClass
                }`}
              >
                {(notice.priority === "urgent" ||
                  notice.priority === "important") && (
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                )}
                <span>{pMeta.label}</span>
              </span>

              {notice.notice_number && (
                <span className="rounded-full border border-[#DBE7E1] bg-[#F4F8F6] px-2 py-0.5 text-[10.5px] font-semibold text-[#044532]">
                  স্মারক: {notice.notice_number}
                </span>
              )}

              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                <Calendar className="h-3 w-3 text-[#05513A]" />
                <span>{formatBengaliDate(notice.published_at)}</span>
              </span>
            </div>

            <h3
              className={`font-extrabold leading-snug text-[#0D1B16] transition group-hover:text-[#05513A] ${
                featured
                  ? "text-base sm:text-xl"
                  : "line-clamp-2 text-sm sm:text-base"
              }`}
            >
              {notice.title}
            </h3>

            {snippet && (
              <p
                className={`line-clamp-2 text-xs leading-relaxed text-slate-600 ${
                  featured ? "max-w-3xl sm:text-sm" : ""
                }`}
              >
                {snippet}
              </p>
            )}
          </div>
        </div>

        <div
          className={`flex shrink-0 items-center ${
            featured ? "lg:pl-2" : "justify-end border-t border-slate-100 pt-2.5"
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(notice);
            }}
            className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-bold transition ${
              featured
                ? "min-h-[38px] w-full bg-[#05513A] px-4 py-2 text-xs text-white shadow-xs hover:bg-[#033F2D] sm:w-auto sm:text-sm"
                : "border border-[#05513A]/25 bg-[#F4F8F6] px-3 py-1.5 text-xs text-[#044532] hover:bg-[#05513A] hover:text-white"
            }`}
          >
            {notice.attachment_url ? (
              <Eye className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <FileText className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>
              {notice.attachment_url
                ? lang === "en"
                  ? "View File"
                  : "ফাইল দেখুন"
                : lang === "en"
                  ? "Details"
                  : "বিস্তারিত দেখুন"}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}

export function HomeNoticeSpotlight({
  notices,
  totalCount,
}: {
  notices: NoticeItem[];
  totalCount?: number;
}) {
  const [lang] = useSiteLanguage();
  const [activeNotice, setActiveNotice] = useState<NoticeItem | null>(null);

  if (notices.length === 0) return null;

  const displayCount = totalCount ?? notices.length;
  const gridClass =
    notices.length === 1
      ? "grid grid-cols-1"
      : notices.length === 2
        ? "grid gap-3.5 md:grid-cols-2"
        : "grid gap-3.5 md:grid-cols-2 lg:grid-cols-2";

  return (
    <section
      aria-label="সাংগঠনিক নোটিশ"
      className="relative border-b border-[#DBE7E1] bg-gradient-to-b from-[#F4F8F6] via-[#FAFDFB] to-white py-5 sm:py-8"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header with live count badge */}
        <div className="mb-3.5 flex items-center justify-between gap-2 sm:mb-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#05513A] text-white shadow-2xs sm:h-8 sm:w-8">
              <Bell className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </span>
            <h2 className="truncate text-base font-extrabold text-[#0D1B16] sm:text-xl">
              {lang === "en" ? "Organizational Notices" : "সাংগঠনিক নোটিশ"}
            </h2>
            {displayCount > 1 && (
              <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-[#044532]">
                {lang === "en" ? displayCount : `${toBengaliDigits(displayCount)}টি`}
              </span>
            )}
          </div>

          <Link
            href="/notices"
            prefetch={false}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#05513A]/25 bg-white px-3 py-1 text-xs font-bold text-[#05513A] shadow-2xs transition hover:border-[#05513A] hover:bg-[#05513A] hover:text-white"
          >
            <span>{lang === "en" ? "All Notices" : "সব নোটিশ"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Every notice rendered as its own clear, clickable card */}
        {notices.length === 3 ? (
          <div className="space-y-3.5">
            <NoticeCard
              notice={notices[0]!}
              featured
              lang={lang}
              onOpen={setActiveNotice}
            />
            <div className="grid gap-3.5 md:grid-cols-2">
              {notices.slice(1).map((item) => (
                <NoticeCard
                  key={item.id}
                  notice={item}
                  lang={lang}
                  onOpen={setActiveNotice}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className={gridClass}>
            {notices.map((item, idx) => (
              <NoticeCard
                key={item.id}
                notice={item}
                featured={notices.length === 1 || (notices.length === 2 && idx === 0 && item.priority !== "normal")}
                lang={lang}
                onOpen={setActiveNotice}
              />
            ))}
          </div>
        )}
      </div>

      {activeNotice && (
        <LazyNoticeDetailModal
          notice={activeNotice}
          onClose={() => setActiveNotice(null)}
        />
      )}
    </section>
  );
}
