"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Calendar,
  ChevronRight,
  FileImage,
  FileText,
  Paperclip,
} from "lucide-react";
import type { NoticeItem } from "@/types/database";
import {
  formatBengaliDate,
  getPriorityMeta,
  toBengaliDigits,
} from "@/lib/utils/bengali";
import { isPdfAttachment } from "@/lib/utils/attachments";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

const LazyNoticeDetailModal = dynamic(
  () =>
    import("@/components/notices/NoticeDetailModal").then(
      (m) => m.NoticeDetailModal
    ),
  { ssr: false }
);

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
  const hasMore = displayCount > notices.length;

  return (
    <section
      aria-label="সাংগঠনিক নোটিশ"
      className="border-b border-[#E1ECE7] bg-white py-5 sm:py-8"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Single Modern Notice Ledger Box (Latest 10) */}
        <div className="overflow-hidden rounded-2xl border border-[#D7E4DE] bg-white shadow-sm sm:rounded-3xl">
          {/* Integrated Sleek Emerald Header */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-gradient-to-r from-[#033628] via-[#05513A] to-[#044532] px-4 py-3 text-white sm:px-6 sm:py-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                <Bell className="h-4 w-4 text-emerald-100" />
              </span>
              <div className="flex min-w-0 items-center gap-2">
                <h2 className="truncate text-base font-extrabold tracking-tight sm:text-lg">
                  {lang === "en" ? "Organizational Notices" : "সাংগঠনিক নোটিশ"}
                </h2>
                <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-50 ring-1 ring-white/20">
                  {lang === "en"
                    ? displayCount
                    : `${toBengaliDigits(displayCount)}টি`}
                </span>
              </div>
            </div>

            <Link
              href="/notices"
              prefetch={false}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#033F2D] shadow-2xs transition hover:bg-emerald-50 active:scale-95"
            >
              <span>
                {lang === "en" ? "All Notices" : "সব সাংগঠনিক নোটিশ"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Crisp Priority-Accented List Rows */}
          <ul className="divide-y divide-[#E7F0EC]">
            {notices.map((item, idx) => {
              const pMeta = getPriorityMeta(item.priority);
              const isAlert =
                item.priority === "urgent" || item.priority === "important";
              const hasFile = Boolean(item.attachment_url);
              const isPdf = isPdfAttachment(item.attachment_url);
              const serial =
                lang === "en"
                  ? String(idx + 1).padStart(2, "0")
                  : toBengaliDigits(String(idx + 1).padStart(2, "0"));

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setActiveNotice(item)}
                    className={`group flex w-full items-center justify-between gap-3 border-l-4 px-3.5 py-3 text-left transition hover:bg-[#F3F8F5] focus:outline-hidden focus-visible:bg-[#F3F8F5] sm:px-5 sm:py-3.5 ${
                      item.priority === "urgent"
                        ? "border-l-[#C82834]"
                        : item.priority === "important"
                          ? "border-l-[#E63946]/80"
                          : "border-l-[#05513A]/45"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center sm:gap-3.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EFF6F2] font-mono text-[11px] font-black text-[#044532] tabular-nums sm:mt-0 sm:h-8 sm:w-8 sm:text-xs">
                        {serial}
                      </span>

                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="line-clamp-2 text-[13.5px] font-extrabold leading-snug text-[#0D1B16] transition group-hover:text-[#05513A] sm:line-clamp-1 sm:text-[15px]">
                          {item.title}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] sm:text-[11.5px]">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${
                              isAlert
                                ? "bg-rose-50 text-[#B21F2A] ring-1 ring-rose-200/80"
                                : pMeta.badgeClass
                            }`}
                          >
                            {isAlert && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#C82834]" />
                            )}
                            <span>{pMeta.label}</span>
                          </span>

                          {item.notice_number && (
                            <span className="truncate font-semibold text-slate-600">
                              স্মারক: {item.notice_number}
                            </span>
                          )}

                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Calendar className="h-3 w-3 shrink-0 text-[#05513A]" />
                            <span>{formatBengaliDate(item.published_at)}</span>
                          </span>

                          {hasFile && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 font-bold text-[#044532]">
                              {isPdf ? (
                                <FileText className="h-3 w-3 text-[#C82834]" />
                              ) : (
                                <FileImage className="h-3 w-3 text-[#05513A]" />
                              )}
                              <span>{isPdf ? "PDF" : "ফাইল"}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="hidden items-center gap-1 rounded-lg border border-[#D4E3DC] bg-[#F6FAF8] px-2.5 py-1.5 text-xs font-bold text-[#044532] transition group-hover:border-[#05513A] group-hover:bg-[#05513A] group-hover:text-white sm:inline-flex">
                        {hasFile && <Paperclip className="h-3 w-3" />}
                        <span>{lang === "en" ? "View" : "দেখুন"}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#05513A]" />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Show footer CTA strip only when more notices exist beyond top 10 */}
          {hasMore && (
            <div className="flex items-center justify-between border-t border-[#E7F0EC] bg-[#F6FAF8] px-4 py-2.5 sm:px-6">
              <span className="text-[11px] font-medium text-slate-600">
                {lang === "en"
                  ? `Showing latest ${notices.length} of ${displayCount}`
                  : `সর্বশেষ ${toBengaliDigits(notices.length)}টি প্রদর্শিত • মোট ${toBengaliDigits(displayCount)}টি`}
              </span>
              <Link
                href="/notices"
                prefetch={false}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#05513A] hover:underline"
              >
                <span>
                  {lang === "en"
                    ? `View all (${displayCount})`
                    : `বাকি সব নোটিশ দেখুন`}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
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
