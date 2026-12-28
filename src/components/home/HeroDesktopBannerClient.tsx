"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Sparkles } from "lucide-react";
import type { HeroSlideItem } from "@/components/home/HeroCarouselClient";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

interface HeroDesktopBannerClientProps {
  slides: HeroSlideItem[];
  autoPlayEnabled?: boolean;
  autoPlayMs?: number;
}

/**
 * Wide cinematic showcase banner exclusively rendered on Desktop (1024px+).
 * Zero left-side text clutter: spotlights full photography with ambient backdrop
 * and interactive slide filmstrip thumbnails when multiple slides exist.
 */
export function HeroDesktopBannerClient({
  slides,
  autoPlayEnabled = true,
  autoPlayMs = 5500,
}: HeroDesktopBannerClientProps) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";

  const safeSlides = slides.filter((s) => Boolean(s.url));
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [manualPaused, setManualPaused] = useState(false);

  const count = safeSlides.length;
  const currentIndex = count > 0 ? activeIndex % count : 0;
  const currentSlide = safeSlides[currentIndex] ?? safeSlides[0];
  const isPlaying = autoPlayEnabled && !hoverPaused && !manualPaused && count > 1;

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, autoPlayMs);
    return () => window.clearInterval(timer);
  }, [count, isPlaying, autoPlayMs]);

  if (count === 0 || !currentSlide) return null;

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % count);
  const mainUrl = optimizeCloudinaryUrl(currentSlide.url, 1280, "auto:good");

  return (
    <div
      data-testid="hero-desktop-cinema"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      className="relative overflow-hidden rounded-[26px] border border-white/15 bg-[#021C14] shadow-[0_28px_72px_-16px_rgba(0,0,0,0.58)] ring-1 ring-white/10"
    >
      {count === 1 ? (
        /* Single-Slide Ambient Cinema Stage (zero aspect stretch or head clipping) */
        <div className="relative flex h-[400px] w-full items-center justify-center overflow-hidden xl:h-[450px]">
          {/* Soft ambient blurred fill from active photo */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mainUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#022017]/85 via-transparent to-[#022017]/85"
          />

          {/* Centered razor-sharp focal showcase frame */}
          <div className="relative z-10 h-full w-full max-w-[840px] overflow-hidden shadow-2xl ring-1 ring-white/15">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mainUrl}
              alt={currentSlide.caption || "জাতীয় নাগরিক পার্টি — বাকলিয়া থানা"}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="h-full w-full object-cover object-[center_28%]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/30 to-transparent"
            />
          </div>

          {/* Minimal Top Brand Chip */}
          <div className="absolute left-5 top-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/50 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-md">
            <Sparkles className="ncp-sparkle-dot h-3.5 w-3.5 text-amber-300" />
            <span className="ncp-shimmer-text font-black tracking-wider">NCP</span>
            <span className="text-white/90">
              {isEn ? "Bakalia Thana" : "বাকলিয়া থানা"}
            </span>
          </div>

          {/* Clean Bottom Caption Pill */}
          <div className="absolute inset-x-5 bottom-4 z-20 flex items-center justify-center">
            <div className="rounded-full border border-white/15 bg-black/55 px-4 py-1.5 text-xs font-semibold text-white/95 backdrop-blur-md">
              {currentSlide.caption || "জাতীয় নাগরিক পার্টি (এনসিপি) • বাকলিয়া থানা কমিটি"}
            </div>
          </div>
        </div>
      ) : (
        /* Multi-Slide Cinema Stage + Vertical Visual Filmstrip Rail */
        <div className="grid h-[410px] grid-cols-12 xl:h-[455px]">
          {/* Left-Center Wide Photo Stage (9 columns ~ 16:9 focal stage) */}
          <div className="group relative col-span-9 h-full overflow-hidden bg-[#011610]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={currentSlide.url}
              src={mainUrl}
              alt={
                currentSlide.caption ||
                `এনসিপি বাকলিয়া হিরো ছবি ${toBengaliDigits(currentIndex + 1)}`
              }
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="h-full w-full object-cover object-[center_26%] transition duration-500"
            />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25"
            />

            {/* Top Floating Minimal Emblem Pill */}
            <div className="absolute inset-x-5 top-4 z-20 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/50 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur-md">
                <Sparkles className="ncp-sparkle-dot h-3.5 w-3.5 text-amber-300" />
                <span className="ncp-shimmer-text font-black tracking-[0.14em]">
                  NCP
                </span>
                <span className="h-3 w-px bg-white/25" aria-hidden="true" />
                <span className="text-white/95">
                  {isEn ? "Bakalia • Chattogram" : "বাকলিয়া • চট্টগ্রাম"}
                </span>
              </span>

              <div className="flex items-center gap-2">
                {autoPlayEnabled && (
                  <button
                    type="button"
                    onClick={() => setManualPaused((p) => !p)}
                    aria-label={
                      manualPaused
                        ? isEn
                          ? "Play slideshow"
                          : "স্লাইড চালু করুন"
                        : isEn
                          ? "Pause slideshow"
                          : "স্লাইড থামান"
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-md transition hover:bg-[#05513A]"
                  >
                    {manualPaused ? (
                      <Play className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Pause className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
                <span
                  data-testid="hero-desktop-counter"
                  className="rounded-full border border-white/20 bg-black/55 px-3 py-1 text-xs font-bold text-white backdrop-blur-md tabular-nums"
                >
                  {isEn
                    ? `${currentIndex + 1} / ${count}`
                    : `${toBengaliDigits(currentIndex + 1)} / ${toBengaliDigits(count)}`}
                </span>
              </div>
            </div>

            {/* Sleek Arrows */}
            <button
              type="button"
              onClick={goPrev}
              aria-label={isEn ? "Previous slide" : "পূর্ববর্তী ছবি"}
              className="absolute left-4 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white opacity-85 backdrop-blur-md transition hover:scale-105 hover:bg-[#05513A] hover:opacity-100"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={isEn ? "Next slide" : "পরবর্তী ছবি"}
              className="absolute right-4 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white opacity-85 backdrop-blur-md transition hover:scale-105 hover:bg-[#05513A] hover:opacity-100"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            {/* Bottom Caption Strip */}
            <div className="absolute inset-x-5 bottom-4 z-20 flex items-center justify-between gap-4">
              <div className="min-w-0 rounded-xl border border-white/15 bg-black/55 px-3.5 py-2 backdrop-blur-md">
                <p className="truncate text-xs font-semibold text-white/95 xl:text-[13px]">
                  {currentSlide.caption || "জাতীয় নাগরিক পার্টি • বাকলিয়া থানা কমিটি"}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5" role="tablist">
                {safeSlides.map((_, idx) => {
                  const active = idx === currentIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`স্লাইড ${toBengaliDigits(idx + 1)}`}
                      onClick={() => setActiveIndex(idx)}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        active ? "w-7 bg-white" : "w-2 bg-white/50 hover:bg-white/85"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Vertical Interactive Filmstrip Selector (3 columns, crisp photo cards) */}
          <div className="col-span-3 flex h-full flex-col gap-2.5 border-l border-white/15 bg-[#02241A]/95 p-3">
            {safeSlides.slice(0, 4).map((slide, idx) => {
              const active = idx === currentIndex;
              const thumbUrl = optimizeCloudinaryUrl(slide.url, 480, "auto:eco");
              return (
                <button
                  key={`${slide.url}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={
                    slide.caption ||
                    `হিরো ছবি ${toBengaliDigits(idx + 1)} দেখুন`
                  }
                  className={`group/thumb relative flex-1 min-h-0 overflow-hidden rounded-2xl border-2 text-left transition duration-200 ${
                    active
                      ? "border-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.28)]"
                      : "border-white/10 opacity-65 hover:border-white/35 hover:opacity-95"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={thumbUrl}
                    alt={slide.caption || ""}
                    loading="eager"
                    decoding="async"
                    className="h-full w-full object-cover object-center transition duration-300 group-hover/thumb:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent"
                  />
                  <span
                    className={`absolute left-2.5 top-2.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-black ${
                      active
                        ? "bg-emerald-400 text-[#022319]"
                        : "bg-black/55 text-white/90 ring-1 ring-white/20"
                    }`}
                  >
                    {isEn
                      ? String(idx + 1).padStart(2, "0")
                      : toBengaliDigits(String(idx + 1).padStart(2, "0"))}
                  </span>
                  {slide.caption && (
                    <p className="absolute inset-x-2.5 bottom-2 line-clamp-1 text-[11px] font-semibold text-white/95">
                      {slide.caption}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
