"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";

export interface HeroSlideItem {
  url: string;
  caption?: string;
}

interface HeroCarouselClientProps {
  slides: HeroSlideItem[];
  autoPlayEnabled?: boolean;
  autoPlayMs?: number;
}

/**
 * Lightweight 16:10 hero carousel: renders only the active slide upfront
 * so extra slides do not waste mobile bandwidth during initial load.
 */
export function HeroCarouselClient({
  slides,
  autoPlayEnabled = true,
  autoPlayMs = 5000,
}: HeroCarouselClientProps) {
  const safeSlides = slides.filter((s) => Boolean(s.url));
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const count = safeSlides.length;
  const currentIndex = count > 0 ? activeIndex % count : 0;
  const currentSlide = safeSlides[currentIndex] ?? safeSlides[0];
  const nextSlideUrl =
    count > 1 ? safeSlides[(currentIndex + 1) % count]?.url : undefined;

  useEffect(() => {
    if (count <= 1 || !autoPlayEnabled || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, autoPlayMs);
    return () => window.clearInterval(timer);
  }, [count, autoPlayEnabled, isPaused, autoPlayMs]);

  useEffect(() => {
    if (!nextSlideUrl) return;
    const conn = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    if (
      conn?.saveData ||
      conn?.effectiveType === "slow-2g" ||
      conn?.effectiveType === "2g" ||
      conn?.effectiveType === "3g"
    ) {
      return;
    }
    const warmTimer = window.setTimeout(() => {
      const preload = new window.Image();
      preload.src = optimizeCloudinaryUrl(
        nextSlideUrl,
        window.innerWidth < 640 ? 480 : 800,
        window.innerWidth < 640 ? "auto:eco" : "auto:good"
      );
    }, 2500);
    return () => window.clearTimeout(warmTimer);
  }, [nextSlideUrl]);

  if (count === 0 || !currentSlide) return null;

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % count);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null || count <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    touchStartX.current = null;
    if (Math.abs(diff) < 38) return;
    if (diff > 0) goNext();
    else goPrev();
  };

  const mobileUrl = optimizeCloudinaryUrl(currentSlide.url, 480, "auto:eco");
  const desktopUrl = optimizeCloudinaryUrl(currentSlide.url, 800, "auto:good");
  const srcSet =
    mobileUrl !== desktopUrl ? `${mobileUrl} 480w, ${desktopUrl} 800w` : undefined;

  return (
    <div
      data-testid="hero-carousel"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="group relative overflow-hidden rounded-2xl border border-white/15 bg-[#02231a] shadow-lg sm:rounded-3xl"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden sm:aspect-[16/9] lg:aspect-[16/10]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={currentSlide.url}
          src={desktopUrl}
          srcSet={srcSet}
          sizes="(max-width: 640px) 94vw, (max-width: 1024px) 90vw, 50vw"
          alt={
            currentSlide.caption ||
            `এনসিপি বাকলিয়া হিরো ছবি ${toBengaliDigits(currentIndex + 1)}`
          }
          loading={currentIndex === 0 ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={currentIndex === 0 ? "high" : "auto"}
          className="h-full w-full object-cover object-center transition-opacity duration-300"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-24 bg-gradient-to-t from-black/75 via-black/25 to-transparent"
        />

        {/* Top badge bar */}
        <div className="absolute inset-x-3 top-3 z-30 flex items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white">
            <Sparkles className="h-3 w-3 text-amber-300" />
            <span className="ncp-shimmer-text font-black tracking-wider">NCP</span>
            <span className="text-white/90">বাকলিয়া</span>
          </span>

          {count > 1 && (
            <span
              data-testid="hero-slide-counter"
              className="rounded-full border border-white/20 bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white"
            >
              {toBengaliDigits(currentIndex + 1)} / {toBengaliDigits(count)}
            </span>
          )}
        </div>

        {/* Prev / Next arrows */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="পূর্ববর্তী ছবি"
              data-testid="hero-prev-btn"
              className="absolute left-2.5 top-1/2 z-30 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white transition hover:bg-[#05513A] sm:left-3 sm:h-9 sm:w-9"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="পরবর্তী ছবি"
              data-testid="hero-next-btn"
              className="absolute right-2.5 top-1/2 z-30 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white transition hover:bg-[#05513A] sm:right-3 sm:h-9 sm:w-9"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </>
        )}

        {/* Bottom caption + indicator pills */}
        <div className="absolute inset-x-3 bottom-3 z-30 flex items-center justify-between gap-3 sm:inset-x-4 sm:bottom-3.5">
          <div className="min-w-0 max-w-[75%] rounded-lg bg-black/55 px-2.5 py-1">
            <p className="truncate text-[11px] font-semibold leading-normal text-white/95 sm:text-xs">
              {currentSlide.caption || "জাতীয় নাগরিক পার্টি • বাকলিয়া থানা"}
            </p>
          </div>

          {count > 1 && (
            <div className="flex shrink-0 items-center gap-1.5" role="tablist" aria-label="হিরো স্লাইডসমূহ">
              {safeSlides.map((_, idx) => {
                const isActive = idx === currentIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`স্লাইড ${toBengaliDigits(idx + 1)}`}
                    onClick={() => setActiveIndex(idx)}
                    className={`h-2 rounded-full transition-all duration-200 ${
                      isActive ? "w-5 bg-white" : "w-2 bg-white/55 hover:bg-white/85"
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
