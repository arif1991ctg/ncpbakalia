"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Calendar,
  CalendarCheck,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  FileImage,
  FileText,
  MapPin,
  Paperclip,
} from "lucide-react";
import type { NoticeItem, ProgramItem } from "@/types/database";
import {
  formatBengaliDate,
  getDayMonthPartsBn,
  getPriorityMeta,
  getProgramStatusMeta,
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

const INITIAL_VISIBLE_NOTICES = 4;

export function HomeNoticesAndProgramsHub({
  notices,
  totalNoticesCount,
  programs,
}: {
  notices: NoticeItem[];
  totalNoticesCount?: number;
  programs: ProgramItem[];
}) {
  const [lang] = useSiteLanguage();
  const [activeNotice, setActiveNotice] = useState<NoticeItem | null>(null);
  const [expandedNotices, setExpandedNotices] = useState(false);
  const [mobileTab, setMobileTab] = useState<"notices" | "programs">(() =>
    notices.length > 0 ? "notices" : "programs"
  );

  const hasNotices = notices.length > 0;
  const hasPrograms = programs.length > 0;
  if (!hasNotices && !hasPrograms) return null;

  const displayNoticesCount = totalNoticesCount ?? notices.length;
  const visibleNotices = expandedNotices
    ? notices
    : notices.slice(0, INITIAL_VISIBLE_NOTICES);
  const hiddenCount = Math.max(0, notices.length - INITIAL_VISIBLE_NOTICES);
  const hasExtraArchive = displayNoticesCount > notices.length;

  const noticesPanel = hasNotices ? (
    <div className="overflow-hidden rounded-2xl border border-[#D4E3DC] bg-white shadow-sm sm:rounded-3xl">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#033628] via-[#05513A] to-[#044532] px-4 py-3 text-white sm:px-5 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
            <Bell className="h-4 w-4 text-emerald-100" />
          </span>
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="truncate text-base font-extrabold tracking-tight sm:text-lg">
              {lang === "en" ? "Organizational Notices" : "সাংগঠনিক নোটিশ"}
            </h2>
            <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-50 ring-1 ring-white/20 tabular-nums">
              {lang === "en"
                ? displayNoticesCount
                : `${toBengaliDigits(displayNoticesCount)}টি`}
            </span>
          </div>
        </div>

        <Link
          href="/notices"
          prefetch={false}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#033F2D] shadow-2xs transition hover:bg-emerald-50 active:scale-95"
        >
          <span>{lang === "en" ? "All Notices" : "সব নোটিশ"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Compact Notice Rows (4 default + inline expand) */}
      <ul className="divide-y divide-[#E7F0EC]">
        {visibleNotices.map((item, idx) => {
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
                className={`group flex w-full items-center justify-between gap-2.5 border-l-4 px-3.5 py-3 text-left transition hover:bg-[#F3F8F5] focus:outline-hidden focus-visible:bg-[#F3F8F5] sm:px-5 sm:py-3.5 ${
                  item.priority === "urgent"
                    ? "border-l-[#C82834]"
                    : item.priority === "important"
                      ? "border-l-[#E63946]/80"
                      : "border-l-[#05513A]/45"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center sm:gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EFF6F2] font-mono text-[11px] font-black text-[#044532] tabular-nums sm:mt-0 sm:h-8 sm:w-8 sm:text-xs">
                    {serial}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="line-clamp-2 text-[13.5px] font-extrabold leading-snug text-[#0D1B16] transition group-hover:text-[#05513A] sm:line-clamp-1 sm:text-[14.5px]">
                      {item.title}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] sm:text-[11px]">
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

                <div className="flex shrink-0 items-center gap-1">
                  <span className="hidden items-center gap-1 rounded-lg border border-[#D4E3DC] bg-[#F6FAF8] px-2.5 py-1 text-xs font-bold text-[#044532] transition group-hover:border-[#05513A] group-hover:bg-[#05513A] group-hover:text-white sm:inline-flex">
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

      {/* Inline Expand Toggle & Archive Link */}
      {(hiddenCount > 0 || hasExtraArchive) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7F0EC] bg-[#F6FAF8] px-4 py-2.5 sm:px-5">
          {hiddenCount > 0 ? (
            <button
              type="button"
              onClick={() => setExpandedNotices((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#05513A] transition hover:text-[#033628]"
            >
              {expandedNotices ? (
                <>
                  <ChevronUp className="h-4 w-4" />
                  <span>
                    {lang === "en" ? "Show less" : "সংক্ষিপ্ত করুন"}
                  </span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" />
                  <span>
                    {lang === "en"
                      ? `Show ${hiddenCount} more notices`
                      : `আরও ${toBengaliDigits(hiddenCount)}টি নোটিশ দেখুন`}
                  </span>
                </>
              )}
            </button>
          ) : (
            <span className="text-[11px] font-medium text-slate-600">
              {lang === "en"
                ? `Showing ${visibleNotices.length} of ${displayNoticesCount}`
                : `মোট ${toBengaliDigits(displayNoticesCount)}টি নোটিশ`}
            </span>
          )}

          <Link
            href="/notices"
            prefetch={false}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#006A4E] hover:underline"
          >
            <span>{lang === "en" ? "Notice Archive" : "পূর্ণ তালিকা"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  ) : null;

  const programsPanel = hasPrograms ? (
    <div className="overflow-hidden rounded-2xl border border-[#D4E3DC] bg-white shadow-sm sm:rounded-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7F0EC] bg-[#F4F8F6] px-4 py-3 sm:px-5 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#C82834] text-white shadow-2xs">
            <CalendarCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold tracking-tight text-[#0D1B16] sm:text-lg">
              {lang === "en" ? "Field Programs" : "আসন্ন ও সাম্প্রতিক কর্মসূচি"}
            </h2>
          </div>
        </div>

        <Link
          href="/programs"
          prefetch={false}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#05513A]/25 bg-white px-3 py-1 text-xs font-extrabold text-[#05513A] transition hover:bg-[#05513A] hover:text-white"
        >
          <span>{lang === "en" ? "All Programs" : "সব কর্মসূচি"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div
        className={`divide-y divide-[#E7F0EC] ${
          !hasNotices ? "lg:grid lg:grid-cols-3 lg:divide-x lg:divide-y-0" : ""
        }`}
      >
        {programs.map((program) => {
          const dateParts = getDayMonthPartsBn(program.program_date);
          const statusMeta = getProgramStatusMeta(program.status);

          return (
            <Link
              key={program.id}
              href={`/programs/${encodeURIComponent(program.id)}`}
              prefetch={false}
              className="group flex items-start gap-3 p-3.5 transition hover:bg-[#F6FAF8] sm:gap-3.5 sm:p-4"
            >
              <div className="flex h-13 w-13 shrink-0 flex-col items-center justify-center rounded-xl bg-[#05513A] text-white shadow-2xs transition group-hover:bg-[#033628]">
                <span className="text-base font-extrabold leading-none">
                  {dateParts.day}
                </span>
                <span className="mt-1 text-[10px] font-semibold text-emerald-100">
                  {dateParts.month}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                    <span className="truncate text-[10.5px] font-medium text-slate-500">
                      {program.category}
                    </span>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#05513A]" />
                </div>

                <h3 className="mt-1 line-clamp-1 text-sm font-extrabold text-[#0D1B16] group-hover:text-[#05513A]">
                  {program.title}
                </h3>

                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0 text-[#C82834]" />
                    <span className="truncate">{program.venue}</span>
                  </span>
                  {program.time_label && (
                    <span className="inline-flex shrink-0 items-center gap-1">
                      <Clock className="h-3 w-3 shrink-0 text-[#05513A]" />
                      <span>{program.time_label}</span>
                    </span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  ) : null;

  return (
    <section
      aria-label="নোটিশ বোর্ড ও কর্মসূচি"
      className="border-y border-[#E1ECE7] bg-[#F6FAF8] py-6 sm:py-9"
    >
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
        {/* Mobile Tab Switcher when both Notices and Programs exist */}
        {hasNotices && hasPrograms && (
          <div className="mb-3.5 lg:hidden">
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#D4E3DC] bg-[#E8F1EC] p-1">
              <button
                type="button"
                onClick={() => setMobileTab("notices")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                  mobileTab === "notices"
                    ? "bg-[#033628] text-white shadow-xs"
                    : "text-[#29473B] hover:bg-white/60"
                }`}
              >
                <Bell className="h-3.5 w-3.5" />
                <span>
                  {lang === "en"
                    ? `Notices (${displayNoticesCount})`
                    : `নোটিশ (${toBengaliDigits(displayNoticesCount)})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab("programs")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                  mobileTab === "programs"
                    ? "bg-[#C82834] text-white shadow-xs"
                    : "text-[#29473B] hover:bg-white/60"
                }`}
              >
                <CalendarCheck className="h-3.5 w-3.5" />
                <span>
                  {lang === "en"
                    ? `Programs (${programs.length})`
                    : `কর্মসূচি (${toBengaliDigits(programs.length)})`}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Mobile View: active tab panel (or single panel if only one exists) */}
        <div className="lg:hidden">
          {hasNotices && hasPrograms
            ? mobileTab === "notices"
              ? noticesPanel
              : programsPanel
            : noticesPanel || programsPanel}
        </div>

        {/* Desktop View: sleek side-by-side 7 / 5 split (or full-width if only one exists) */}
        <div className="hidden lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
          {hasNotices && (
            <div className={hasPrograms ? "lg:col-span-7" : "lg:col-span-12"}>
              {noticesPanel}
            </div>
          )}
          {hasPrograms && (
            <div className={hasNotices ? "lg:col-span-5" : "lg:col-span-12"}>
              {programsPanel}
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
