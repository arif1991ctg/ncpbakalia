"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  ScrollText,
  Sparkles,
  X,
} from "lucide-react";
import type {
  DailyWisdomBundle,
  WisdomType,
} from "@/lib/wisdom/daily-wisdom";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

function getClientDhakaDateKey(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return "";
  }
}

function getMsUntilNextDhakaMidnight(): number {
  try {
    const now = new Date();
    const dhakaParts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Dhaka",
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(now);

    const h = Number(dhakaParts.find((p) => p.type === "hour")?.value ?? 0) % 24;
    const m = Number(dhakaParts.find((p) => p.type === "minute")?.value ?? 0);
    const s = Number(dhakaParts.find((p) => p.type === "second")?.value ?? 0);
    const elapsedMs = (h * 3600 + m * 60 + s) * 1000 + now.getMilliseconds();
    return Math.max(2000, 86400_000 - elapsedMs + 1500);
  } catch {
    return 60 * 60 * 1000;
  }
}

export function DailyWisdomBanner({
  initialBundle,
}: {
  initialBundle: DailyWisdomBundle;
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";

  const [bundle, setBundle] = useState<DailyWisdomBundle>(initialBundle);
  const [activeTab, setActiveTab] = useState<WisdomType>("quran");
  const [copied, setCopied] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);

  const textRef = useRef<HTMLParagraphElement | null>(null);
  const current = bundle[activeTab];

  // Auto-sync daily Quran & Hadith after 12:00 AM (Asia/Dhaka)
  useEffect(() => {
    let cancelled = false;
    let midnightTimer: number | undefined;

    const syncIfNewDay = async () => {
      const todayDhaka = getClientDhakaDateKey();
      if (!todayDhaka || todayDhaka === bundle.dateKey) return;
      try {
        const res = await fetch("/api/wisdom");
        if (!res.ok) return;
        const fresh = (await res.json()) as DailyWisdomBundle;
        if (!cancelled && fresh?.quran && fresh?.hadith) {
          setBundle(fresh);
        }
      } catch {
        // Keep current entry on transient network drop
      }
    };

    void syncIfNewDay();

    const scheduleMidnightRefresh = () => {
      const delay = getMsUntilNextDhakaMidnight();
      midnightTimer = window.setTimeout(async () => {
        if (cancelled) return;
        try {
          const res = await fetch("/api/wisdom");
          if (res.ok) {
            const fresh = (await res.json()) as DailyWisdomBundle;
            if (!cancelled && fresh?.quran && fresh?.hadith) {
              setBundle(fresh);
            }
          }
        } catch {
          // Ignore network glitches
        }
        if (!cancelled) scheduleMidnightRefresh();
      }, delay);
    };

    scheduleMidnightRefresh();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncIfNewDay();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      if (midnightTimer !== undefined) window.clearTimeout(midnightTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [bundle.dateKey]);

  // Measure whether the 3-line clamped text overflows in the current viewport
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;

    const measure = () => {
      setIsOverflowing(el.scrollHeight > el.clientHeight + 2);
    };

    measure();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => measure())
        : null;
    observer?.observe(el);

    return () => observer?.disconnect();
  }, [current.id, current.bangla, activeTab]);

  // Escape key & body scroll lock when detail modal is open
  useEffect(() => {
    if (!detailOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDetailOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [detailOpen]);

  async function handleCopy() {
    const refText = isEn ? current.referenceEn : current.referenceBn;
    const textToCopy = `${current.bangla}\n\n— ${refText}${
      current.gradeBn ? ` (${current.gradeBn})` : ""
    }`;

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <section
      aria-label={
        isEn ? "Daily Quran & Hadith Reflection" : "দৈনিক কুরআন ও হাদিসের বাণী"
      }
      className="py-2 sm:py-3 lg:py-3"
    >
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl border border-[#CFE3D9] bg-gradient-to-br from-[#F4FBF7] via-white to-[#FFFDF4] p-3.5 shadow-[0_12px_32px_-16px_rgba(3,42,31,0.14)] sm:rounded-3xl sm:p-5 lg:px-6 lg:py-5">
          {/* Subtle Top Accent Bar */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#006A4E] via-[#D97706] to-[#006A4E]"
          />

          {/* Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3EFE9] pb-2.5 sm:pb-3">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#033F2D] px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs sm:px-3 sm:text-xs">
                <Sparkles className="h-3 w-3 text-amber-300" />
                <span>{isEn ? "Daily Guidance" : "আজকের বাণী"}</span>
              </span>

              <span className="inline-flex items-center rounded-full border border-amber-200/90 bg-amber-50/90 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 sm:text-xs">
                {isEn ? current.topicEn : current.topicBn}
              </span>
            </div>

            <div className="flex w-full items-center justify-between gap-2 pt-0.5 sm:w-auto sm:justify-end sm:pt-0">
              {/* Source Switcher Pills (Al-Quran always selected first) */}
              <div
                role="tablist"
                aria-label={isEn ? "Source selector" : "বাণীর ধরন"}
                className="inline-flex rounded-xl border border-[#D4E4DC] bg-[#F1F7F4] p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "quran"}
                  onClick={() => {
                    setActiveTab("quran");
                    setCopied(false);
                    setDetailOpen(false);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-extrabold transition sm:px-3 sm:text-xs ${
                    activeTab === "quran"
                      ? "bg-[#006A4E] text-white shadow-xs"
                      : "text-[#0D4A36] hover:bg-white/75"
                  }`}
                >
                  <BookOpen className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>{isEn ? "Al-Quran" : "আল-কুরআন"}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "hadith"}
                  onClick={() => {
                    setActiveTab("hadith");
                    setCopied(false);
                    setDetailOpen(false);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-extrabold transition sm:px-3 sm:text-xs ${
                    activeTab === "hadith"
                      ? "bg-[#006A4E] text-white shadow-xs"
                      : "text-[#0D4A36] hover:bg-white/75"
                  }`}
                >
                  <ScrollText className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>{isEn ? "Sahih Hadith" : "সহীহ হাদিস"}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopy}
                title={isEn ? "Copy with reference" : "রেফারেন্সসহ কপি করুন"}
                aria-label={isEn ? "Copy quote" : "কপি করুন"}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#D4E4DC] bg-white px-2.5 text-[11px] font-bold text-[#0D4A36] transition hover:border-[#006A4E]/45 hover:bg-[#F3FAF6] active:scale-95 sm:h-8 sm:px-3 sm:text-xs"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{isEn ? "Copied" : "কপি হয়েছে"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{isEn ? "Copy" : "কপি"}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 2–3 Line Clamped Bangla Text (click text or Details pill to open popup) */}
          <div className="mt-3 sm:mt-3.5">
            <div className="border-l-[3px] border-[#006A4E] pl-3 sm:pl-3.5">
              <button
                type="button"
                onClick={() => setDetailOpen(true)}
                aria-label={
                  isEn ? "Open full text" : "বিস্তারিত পড়তে ক্লিক করুন"
                }
                className="group block w-full cursor-pointer rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#006A4E]/40"
              >
                <p
                  ref={textRef}
                  className="line-clamp-3 text-[13.5px] leading-[1.7] font-semibold text-[#13261F] transition group-hover:text-[#004D38] sm:text-[15px] lg:text-[15.5px] lg:leading-[1.75]"
                >
                  {current.bangla}
                </p>

                {isOverflowing && (
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#E9F6EF] px-2.5 py-1 text-[11.5px] font-extrabold text-[#00573F] transition group-hover:bg-[#006A4E] group-hover:text-white sm:text-xs">
                    <span>{isEn ? "Read full" : "বিস্তারিত পড়ুন"}</span>
                    <span aria-hidden="true">→</span>
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Reference Footer */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E7F1EC] pt-2.5 text-[11px] sm:text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-extrabold text-[#004D38]">
                — {isEn ? current.referenceEn : current.referenceBn}
              </span>
              {current.gradeBn && (
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                  {current.gradeBn}
                </span>
              )}
            </div>

            <a
              href={current.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-slate-500 transition hover:text-[#006A4E]"
            >
              <span>{current.sourceName}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Full Text Detail Popup Modal (backdrop click or X button closes) */}
      {detailOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="wisdom-detail-modal-title"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
            onClick={() => setDetailOpen(false)}
          >
            <div
              className="relative flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#CFE3D9] bg-white shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#E5EFEA] bg-gradient-to-r from-[#F4FBF7] via-white to-[#FFFDF4] px-4 py-3.5 sm:px-6 sm:py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    id="wisdom-detail-modal-title"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#033F2D] px-3 py-1 text-xs font-extrabold text-white"
                  >
                    {activeTab === "quran" ? (
                      <BookOpen className="h-3.5 w-3.5 text-amber-300" />
                    ) : (
                      <ScrollText className="h-3.5 w-3.5 text-amber-300" />
                    )}
                    <span>
                      {activeTab === "quran"
                        ? isEn
                          ? "Al-Quran"
                          : "আল-কুরআন"
                        : isEn
                          ? "Sahih Hadith"
                          : "সহীহ হাদিস"}
                    </span>
                  </span>

                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                    {isEn ? current.topicEn : current.topicBn}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setDetailOpen(false)}
                  aria-label={isEn ? "Close" : "বন্ধ করুন"}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
                <div className="border-l-[3px] border-[#006A4E] pl-3.5 sm:pl-4">
                  <p className="whitespace-pre-line text-[15px] leading-[1.82] font-semibold text-[#13261F] sm:text-base sm:leading-[1.85]">
                    {current.bangla}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl border border-[#E3EFE9] bg-[#F7FBF9] px-3.5 py-2.5 text-xs sm:text-sm">
                  <span className="font-extrabold text-[#004D38]">
                    — {isEn ? current.referenceEn : current.referenceBn}
                  </span>
                  {current.gradeBn && (
                    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-extrabold text-emerald-800">
                      {current.gradeBn}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-6">
                <a
                  href={current.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#006A4E] hover:underline"
                >
                  <span>{current.sourceName}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4E4DC] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#0D4A36] transition hover:border-[#006A4E]/45 hover:bg-[#F3FAF6]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{isEn ? "Copied" : "কপি হয়েছে"}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>{isEn ? "Copy" : "কপি করুন"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
