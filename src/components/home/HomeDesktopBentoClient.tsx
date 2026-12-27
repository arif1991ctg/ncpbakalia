"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Calendar,
  CalendarCheck,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Eye,
  FileImage,
  FileText,
  Images,
  MapPin,
  Paperclip,
  Wrench,
} from "lucide-react";
import type { GalleryImage, NoticeItem, ProgramItem } from "@/types/database";
import {
  CITIZEN_ISSUE_STATUS_META,
  getIssueWardLabelBn,
  type PublicCitizenIssue,
} from "@/lib/issues/constants";
import {
  BAKALIA_DEMOGRAPHIC_WARDS,
  formatIsoDateBnEn,
  type VoterDemographicsPayload,
} from "@/lib/voters/demographics";
import {
  formatBengaliDate,
  getDayMonthPartsBn,
  getPriorityMeta,
  getProgramStatusMeta,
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

const LazyIssueDetailModal = dynamic(
  () =>
    import("@/components/issues/IssueDetailModal").then(
      (m) => m.IssueDetailModal
    ),
  { ssr: false }
);

const INITIAL_VISIBLE_NOTICES = 4;

function SafeMediaThumb({
  src,
  alt,
  width,
  fallbackIcon = "gallery",
}: {
  src: string | null | undefined;
  alt: string;
  width: number;
  fallbackIcon?: "gallery" | "issue";
}) {
  const [failed, setFailed] = useState(false);
  const url = src?.trim() ? optimizeCloudinaryUrl(src, width) : "";

  if (!url || failed) {
    return (
      <div className="ncp-civic-pattern flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#044532] to-[#02261C] text-white/85">
        {fallbackIcon === "issue" ? (
          <Wrench className="h-7 w-7 opacity-80" />
        ) : (
          <Images className="h-9 w-9 opacity-80" />
        )}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
    />
  );
}

export function HomeDesktopBentoClient({
  notices,
  totalNoticesCount,
  programs,
  voterStats,
  issues,
  totalIssuesCount,
  gallery,
}: {
  notices: NoticeItem[];
  totalNoticesCount: number;
  programs: ProgramItem[];
  voterStats: VoterDemographicsPayload | null;
  issues: PublicCitizenIssue[];
  totalIssuesCount: number;
  gallery: GalleryImage[];
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";

  const [activeNotice, setActiveNotice] = useState<NoticeItem | null>(null);
  const [activeIssue, setActiveIssue] = useState<PublicCitizenIssue | null>(
    null
  );
  const [expandedNotices, setExpandedNotices] = useState(false);

  const hasNotices = notices.length > 0;
  const hasPrograms = programs.length > 0;
  const hasVoterStats = Boolean(voterStats && voterStats.official_total > 0);
  const hasIssues = issues.length > 0;
  const hasGallery = gallery.length > 0;

  const visibleNotices = expandedNotices
    ? notices
    : notices.slice(0, INITIAL_VISIBLE_NOTICES);
  const hiddenNoticesCount = Math.max(0, notices.length - INITIAL_VISIBLE_NOTICES);

  const wardTotals = useMemo(() => {
    const map: Record<number, number> = {};
    if (!voterStats?.areas) return map;
    for (const area of voterStats.areas) {
      map[area.ward] = (map[area.ward] ?? 0) + (area.official_total ?? 0);
    }
    return map;
  }, [voterStats]);

  const malePct = voterStats
    ? Math.round((voterStats.official_male / voterStats.official_total) * 1000) /
      10
    : 0;
  const femalePct = voterStats
    ? Math.round(
        (voterStats.official_female / voterStats.official_total) * 1000
      ) / 10
    : 0;

  const noticesCard = hasNotices ? (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-[#D4E3DC] bg-white shadow-xs">
      <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#033628] via-[#05513A] to-[#044532] px-5 py-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
            <Bell className="h-4 w-4 text-emerald-100" />
          </span>
          <h2 className="text-lg font-extrabold tracking-tight">
            {isEn ? "Organizational Notices" : "সাংগঠনিক নোটিশ"}
          </h2>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-50 ring-1 ring-white/20 tabular-nums">
            {isEn
              ? totalNoticesCount
              : `${toBengaliDigits(totalNoticesCount)}টি`}
          </span>
        </div>

        <Link
          href="/notices"
          prefetch={false}
          className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#033F2D] transition hover:bg-emerald-50"
        >
          <span>{isEn ? "All Notices" : "সব নোটিশ"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <ul className="flex-1 divide-y divide-[#E7F0EC]">
        {visibleNotices.map((item, idx) => {
          const pMeta = getPriorityMeta(item.priority);
          const isAlert =
            item.priority === "urgent" || item.priority === "important";
          const hasFile = Boolean(item.attachment_url);
          const isPdf = isPdfAttachment(item.attachment_url);
          const serial = isEn
            ? String(idx + 1).padStart(2, "0")
            : toBengaliDigits(String(idx + 1).padStart(2, "0"));

          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setActiveNotice(item)}
                className={`group flex w-full items-center justify-between gap-3 border-l-4 px-5 py-3.5 text-left transition hover:bg-[#F3F8F5] focus:outline-hidden ${
                  item.priority === "urgent"
                    ? "border-l-[#C82834]"
                    : item.priority === "important"
                      ? "border-l-[#E63946]/80"
                      : "border-l-[#05513A]/45"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF6F2] font-mono text-xs font-black text-[#044532] tabular-nums">
                    {serial}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="line-clamp-1 text-[14.5px] font-extrabold text-[#0D1B16] transition group-hover:text-[#05513A]">
                      {item.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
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
                        <Calendar className="h-3 w-3 text-[#05513A]" />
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
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#D4E3DC] bg-[#F6FAF8] px-2.5 py-1 text-xs font-bold text-[#044532] transition group-hover:border-[#05513A] group-hover:bg-[#05513A] group-hover:text-white">
                    {hasFile && <Paperclip className="h-3 w-3" />}
                    <span>{isEn ? "View" : "দেখুন"}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#05513A]" />
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#E7F0EC] bg-[#F6FAF8] px-5 py-2.5 text-xs">
        {hiddenNoticesCount > 0 ? (
          <button
            type="button"
            onClick={() => setExpandedNotices((p) => !p)}
            className="inline-flex items-center gap-1 font-extrabold text-[#05513A] hover:text-[#033628]"
          >
            {expandedNotices ? (
              <>
                <ChevronUp className="h-4 w-4" />
                <span>{isEn ? "Show less" : "সংক্ষিপ্ত করুন"}</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" />
                <span>
                  {isEn
                    ? `Show ${hiddenNoticesCount} more`
                    : `আরও ${toBengaliDigits(hiddenNoticesCount)}টি নোটিশ`}
                </span>
              </>
            )}
          </button>
        ) : (
          <span className="font-medium text-slate-500">
            {isEn
              ? `${visibleNotices.length} of ${totalNoticesCount} official notices`
              : `মোট ${toBengaliDigits(totalNoticesCount)}টি দাপ্তরিক নোটিশ`}
          </span>
        )}
        <Link
          href="/notices"
          prefetch={false}
          className="inline-flex items-center gap-1 font-bold text-[#006A4E] hover:underline"
        >
          <span>{isEn ? "Full Archive" : "পূর্ণ তালিকা"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  ) : null;

  const programsCard = hasPrograms ? (
    <div className="overflow-hidden rounded-3xl border border-[#D4E3DC] bg-white shadow-xs">
      <div className="flex items-center justify-between gap-2 border-b border-[#E7F0EC] bg-[#F4F8F6] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#C82834] text-white">
            <CalendarCheck className="h-4 w-4" />
          </span>
          <h2 className="text-lg font-extrabold tracking-tight text-[#0D1B16]">
            {isEn ? "Field Programs" : "আসন্ন ও সাম্প্রতিক কর্মসূচি"}
          </h2>
        </div>
        <Link
          href="/programs"
          prefetch={false}
          className="inline-flex items-center gap-1 rounded-full border border-[#05513A]/25 bg-white px-3 py-1 text-xs font-extrabold text-[#05513A] transition hover:bg-[#05513A] hover:text-white"
        >
          <span>{isEn ? "All" : "সব কর্মসূচি"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="divide-y divide-[#E7F0EC]">
        {programs.map((program) => {
          const dateParts = getDayMonthPartsBn(program.program_date);
          const statusMeta = getProgramStatusMeta(program.status);
          return (
            <Link
              key={program.id}
              href={`/programs/${encodeURIComponent(program.id)}`}
              prefetch={false}
              className="group flex items-start gap-3.5 p-4 transition hover:bg-[#F6FAF8]"
            >
              <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[#05513A] text-white">
                <span className="text-sm font-extrabold leading-none">
                  {dateParts.day}
                </span>
                <span className="mt-1 text-[10px] font-semibold text-emerald-100">
                  {dateParts.month}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {program.category}
                    </span>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#05513A]" />
                </div>
                <h3 className="mt-1 line-clamp-1 text-sm font-extrabold text-[#0D1B16] group-hover:text-[#05513A]">
                  {program.title}
                </h3>
                <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-600">
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0 text-[#C82834]" />
                    <span className="truncate">{program.venue}</span>
                  </span>
                  {program.time_label && (
                    <span className="inline-flex shrink-0 items-center gap-1">
                      <Clock className="h-3 w-3 text-[#05513A]" />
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

  const voterWidget = hasVoterStats && voterStats ? (
    <div className="flex h-full flex-col justify-between rounded-3xl border border-[#CBE0D6] bg-white p-5 shadow-xs">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF7F3] px-2.5 py-1 text-[11px] font-extrabold text-[#004D38]">
            <BarChart3 className="h-3.5 w-3.5 text-[#006A4E]" />
            <span>{isEn ? "Voter Demographics" : "ভোটার পরিসংখ্যান"}</span>
          </span>
          <span className="text-[11px] font-semibold text-slate-500">
            {formatIsoDateBnEn(voterStats.published_date, isEn ? "en" : "bn")}
          </span>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-slate-500">
              {isEn ? "Registered Voters (4 Wards)" : "মোট নিবন্ধিত ভোটার"}
            </p>
            <p className="mt-0.5 text-[32px] font-black leading-none tracking-tight text-[#033628] tabular-nums">
              {isEn
                ? voterStats.official_total.toLocaleString("en-US")
                : toBengaliDigits(
                    voterStats.official_total.toLocaleString("en-IN")
                  )}
            </p>
          </div>
          <Link
            href="/voters"
            prefetch={false}
            className="inline-flex items-center gap-1 rounded-xl bg-[#05513A] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#033F2D]"
          >
            <span>{isEn ? "Full Report" : "বিস্তারিত"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Sleek Visual Split Ratio Meter */}
        <div className="space-y-2 rounded-2xl border border-[#E5EFEA] bg-[#F8FBFA] p-3.5">
          <div className="flex items-center justify-between text-xs font-bold tabular-nums">
            <span className="text-sky-700">
              {isEn
                ? `Male ${malePct.toFixed(1)}% (${voterStats.official_male.toLocaleString("en-US")})`
                : `পুরুষ ${toBengaliDigits(malePct.toFixed(1))}% (${toBengaliDigits(
                    voterStats.official_male.toLocaleString("en-IN")
                  )})`}
            </span>
            <span className="text-rose-600">
              {isEn
                ? `Female ${femalePct.toFixed(1)}% (${voterStats.official_female.toLocaleString("en-US")})`
                : `নারী ${toBengaliDigits(femalePct.toFixed(1))}% (${toBengaliDigits(
                    voterStats.official_female.toLocaleString("en-IN")
                  )})`}
            </span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="bg-sky-600"
              style={{ width: `${Math.max(5, Math.min(95, malePct))}%` }}
            />
            <div
              className="bg-rose-500"
              style={{ width: `${Math.max(5, Math.min(95, femalePct))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Direct Ward Quick Links */}
      <div className="mt-4 border-t border-slate-100 pt-3.5">
        <div className="grid grid-cols-4 gap-2">
          {BAKALIA_DEMOGRAPHIC_WARDS.map((ward) => {
            const count = wardTotals[ward];
            return (
              <Link
                key={ward}
                href={`/ward/${ward}`}
                prefetch={false}
                className="group rounded-xl border border-[#DCE8E2] bg-[#FAFDFB] px-2.5 py-2 text-center transition hover:border-[#05513A]/50 hover:bg-[#EFF8F3]"
              >
                <div className="text-[11px] font-extrabold text-[#033628] group-hover:text-[#05513A]">
                  {isEn ? `Ward ${ward}` : `ওয়ার্ড ${toBengaliDigits(ward)}`}
                </div>
                {count ? (
                  <div className="mt-0.5 text-[10px] font-semibold text-slate-500 tabular-nums">
                    {isEn
                      ? count.toLocaleString("en-US")
                      : toBengaliDigits(count.toLocaleString("en-IN"))}
                  </div>
                ) : (
                  <div className="mt-0.5 text-[10px] font-semibold text-[#05513A]">
                    {isEn ? "View →" : "দেখুন →"}
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  ) : null;

  const renderIssueCard = (issue: PublicCitizenIssue, spotlight = false) => {
    const st =
      CITIZEN_ISSUE_STATUS_META[issue.status] ??
      CITIZEN_ISSUE_STATUS_META.received;
    const thumb = issue.after_photo_url || issue.before_photo_url;
    const snippet = issue.resolution_note?.trim() || issue.description;

    return (
      <article
        key={issue.id}
        role="button"
        tabIndex={0}
        onClick={() => setActiveIssue(issue)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setActiveIssue(issue);
          }
        }}
        className={`group flex h-full cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border border-[#D4E3DC] bg-[#FAFDFB] transition hover:-translate-y-0.5 hover:border-[#05513A]/45 hover:bg-white hover:shadow-md focus:outline-hidden ${
          spotlight ? "p-6" : "p-4"
        }`}
      >
        <div className="space-y-3">
          {thumb && !spotlight && (
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-slate-100">
              <SafeMediaThumb
                key={thumb}
                src={thumb}
                alt={issue.title}
                width={600}
                fallbackIcon="issue"
              />
            </div>
          )}

          <div className={spotlight && thumb ? "flex items-start gap-4" : ""}>
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-bold ${st.badgeClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${st.dotClass}`} />
                  {st.labelBn}
                </span>
                <span className="rounded-full bg-[#05513A]/10 px-2.5 py-0.5 font-bold text-[#044532]">
                  {getIssueWardLabelBn(issue.ward)}
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-slate-600 ring-1 ring-slate-200/80">
                  {issue.category}
                </span>
              </div>

              <h3
                className={`font-extrabold leading-snug text-[#0D1B16] group-hover:text-[#05513A] ${
                  spotlight ? "text-xl" : "line-clamp-2 text-base"
                }`}
              >
                {issue.title}
              </h3>

              <p
                className={`text-slate-600 ${
                  spotlight
                    ? "line-clamp-3 text-sm leading-relaxed"
                    : "line-clamp-2 text-xs leading-relaxed"
                }`}
              >
                {snippet}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C82834]" />
                  <span>{issue.area_name}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-[#05513A]" />
                  <span>{formatBengaliDate(issue.created_at)}</span>
                </span>
              </div>
            </div>

            {spotlight && thumb && (
              <div className="relative h-28 w-36 shrink-0 overflow-hidden rounded-2xl border border-[#DCE8E2] bg-slate-100">
                <SafeMediaThumb
                  key={thumb}
                  src={thumb}
                  alt={issue.title}
                  width={360}
                  fallbackIcon="issue"
                />
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-[#E4EFEA] pt-3.5 text-xs">
          <span className="font-mono font-bold text-slate-500">
            {isEn ? `ID: ${issue.tracking_id}` : `ট্র্যাকিং: ${issue.tracking_id}`}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#05513A] px-3.5 py-2 font-bold text-white transition group-hover:bg-[#033F2D]">
            <Eye className="h-3.5 w-3.5" />
            <span>{isEn ? "View Details" : "বিস্তারিত দেখুন"}</span>
          </span>
        </div>
      </article>
    );
  };

  const renderGalleryShowcaseCard = (img: GalleryImage, large = true) => (
    <Link
      key={img.id}
      href={`/gallery/${encodeURIComponent(img.id)}`}
      prefetch={false}
      className={`group relative block overflow-hidden rounded-3xl border border-[#D4E3DC] bg-[#022A1E] shadow-xs transition hover:-translate-y-0.5 hover:border-[#05513A]/50 hover:shadow-lg ${
        large ? "h-full min-h-[290px]" : "aspect-[4/3]"
      }`}
    >
      <SafeMediaThumb
        key={img.image_url}
        src={img.image_url}
        alt={img.title}
        width={large ? 960 : 540}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#022017]/95 via-[#022017]/35 to-transparent transition group-hover:from-[#022017]"
      />

      <div className="absolute inset-x-5 top-4 flex items-center justify-between gap-2">
        {img.category ? (
          <span className="rounded-full border border-white/25 bg-black/45 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
            {img.category}
          </span>
        ) : (
          <span />
        )}
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white transition group-hover:scale-105 group-hover:bg-[#05513A]">
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>

      <div className="absolute inset-x-0 bottom-0 p-5 text-white">
        <h3
          className={`font-extrabold leading-snug ${
            large ? "line-clamp-2 text-xl" : "line-clamp-1 text-sm"
          }`}
        >
          {img.title}
        </h3>
        {large && img.caption && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-emerald-50/85">
            {img.caption}
          </p>
        )}
        {large && (
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#033F2D] shadow-xs transition group-hover:bg-emerald-50">
            <span>{isEn ? "View Photo" : "ছবি দেখুন"}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </Link>
  );

  const showBand2 = hasNotices || hasPrograms || hasVoterStats;
  const compactBottomPair =
    hasIssues && hasGallery && issues.length <= 2 && gallery.length <= 2;

  return (
    <>
      {/* Band 2: Official Notices, Field Programs & Voter Demographics Bento */}
      {showBand2 && (
        <section
          aria-label={isEn ? "Notices & Civic Data" : "নোটিশ ও নাগরিক পরিসংখ্যান"}
          className="border-y border-[#DCE8E2] bg-[#F4F8F6] py-9"
        >
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="grid grid-cols-12 items-stretch gap-6">
              {(hasNotices || hasPrograms) && (
                <div
                  className={`flex flex-col gap-5 ${
                    hasVoterStats ? "col-span-7" : "col-span-12"
                  }`}
                >
                  {noticesCard}
                  {programsCard}
                </div>
              )}

              {hasVoterStats && (
                <div
                  className={
                    hasNotices || hasPrograms ? "col-span-5" : "col-span-12"
                  }
                >
                  {voterWidget}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Band 3: Citizen Help & Visual Showcase (Pairs cleanly when compact, expands cleanly when 3+) */}
      {(hasIssues || hasGallery) && (
        <section
          aria-label={
            isEn ? "Citizen Issues & Photo Gallery" : "নাগরিক সমস্যা ও ফটো গ্যালারি"
          }
          className="bg-white py-9 pb-12"
        >
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            {compactBottomPair ? (
              <div className="grid grid-cols-12 items-stretch gap-6">
                {/* Left: Citizen Issues Spotlight */}
                <div className="col-span-6 flex flex-col">
                  <div className="mb-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#05513A] text-white">
                        <Wrench className="h-4 w-4" />
                      </span>
                      <h2 className="text-xl font-extrabold text-[#0D1B16]">
                        {isEn
                          ? "Citizen Issues & Action"
                          : "নাগরিক সমস্যা ও সমাধান"}
                      </h2>
                      {totalIssuesCount > 1 && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-[#044532]">
                          {toBengaliDigits(totalIssuesCount)}টি
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Link
                        href="/issues?report=1"
                        prefetch={false}
                        className="rounded-full bg-[#05513A] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#033F2D]"
                      >
                        {isEn ? "Report" : "সমস্যা জানান"}
                      </Link>
                      <Link
                        href="/issues"
                        prefetch={false}
                        className="inline-flex items-center gap-1 rounded-full border border-[#05513A]/25 bg-white px-3 py-1.5 text-xs font-bold text-[#05513A] transition hover:bg-[#05513A] hover:text-white"
                      >
                        <span>{isEn ? "All" : "সব দেখুন"}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col gap-4">
                    {issues.map((issue) =>
                      renderIssueCard(issue, issues.length === 1)
                    )}
                  </div>
                </div>

                {/* Right: Photo Gallery Showcase */}
                <div className="col-span-6 flex flex-col">
                  <div className="mb-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#C82834] text-white">
                        <Images className="h-4 w-4" />
                      </span>
                      <h2 className="text-xl font-extrabold text-[#0D1B16]">
                        {isEn ? "Photo Gallery" : "ফটো গ্যালারি"}
                      </h2>
                    </div>
                    <Link
                      href="/gallery"
                      prefetch={false}
                      className="inline-flex items-center gap-1 rounded-full border border-[#05513A]/25 bg-white px-3 py-1.5 text-xs font-bold text-[#05513A] transition hover:bg-[#05513A] hover:text-white"
                    >
                      <span>{isEn ? "Full Gallery" : "সম্পূর্ণ গ্যালারি"}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div
                    className={
                      gallery.length === 1
                        ? "flex-1"
                        : "grid flex-1 grid-cols-2 gap-4"
                    }
                  >
                    {gallery.map((img) =>
                      renderGalleryShowcaseCard(img, gallery.length === 1)
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-10">
                {hasIssues && (
                  <div>
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#05513A] text-white">
                          <Wrench className="h-4 w-4" />
                        </span>
                        <h2 className="text-2xl font-extrabold text-[#0D1B16]">
                          {isEn
                            ? "Citizen Issues & Updates"
                            : "নাগরিক সমস্যা ও সমাধান আপডেট"}
                        </h2>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          href="/issues?report=1"
                          prefetch={false}
                          className="rounded-full bg-[#05513A] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#033F2D]"
                        >
                          {isEn ? "Report Issue" : "সমস্যা জানান"}
                        </Link>
                        <Link
                          href="/issues"
                          prefetch={false}
                          className="inline-flex items-center gap-1 rounded-full border border-[#05513A]/25 bg-white px-3.5 py-1.5 text-xs font-bold text-[#05513A] transition hover:bg-[#05513A] hover:text-white"
                        >
                          <span>{isEn ? "All Issues" : "সব দেখুন"}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                    <div
                      className={`grid gap-5 ${
                        issues.length === 1
                          ? "grid-cols-1"
                          : issues.length === 2
                            ? "grid-cols-2"
                            : "grid-cols-3"
                      }`}
                    >
                      {issues.map((issue) =>
                        renderIssueCard(issue, issues.length === 1)
                      )}
                    </div>
                  </div>
                )}

                {hasGallery && (
                  <div>
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#C82834] text-white">
                          <Images className="h-4 w-4" />
                        </span>
                        <h2 className="text-2xl font-extrabold text-[#0D1B16]">
                          {isEn ? "Photo Gallery" : "ফটো গ্যালারি"}
                        </h2>
                      </div>
                      <Link
                        href="/gallery"
                        prefetch={false}
                        className="inline-flex items-center gap-1 rounded-full border border-[#05513A]/25 bg-white px-3.5 py-1.5 text-xs font-bold text-[#05513A] transition hover:bg-[#05513A] hover:text-white"
                      >
                        <span>{isEn ? "Full Gallery" : "সম্পূর্ণ গ্যালারি"}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <div
                      className={`grid gap-4 ${
                        gallery.length === 1
                          ? "grid-cols-1"
                          : gallery.length === 2
                            ? "grid-cols-2"
                            : gallery.length === 3
                              ? "grid-cols-3"
                              : "grid-cols-4"
                      }`}
                    >
                      {gallery.map((img) =>
                        renderGalleryShowcaseCard(img, gallery.length === 1)
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {activeNotice && (
        <LazyNoticeDetailModal
          notice={activeNotice}
          onClose={() => setActiveNotice(null)}
        />
      )}

      {activeIssue && (
        <LazyIssueDetailModal
          issue={activeIssue}
          onClose={() => setActiveIssue(null)}
        />
      )}
    </>
  );
}
