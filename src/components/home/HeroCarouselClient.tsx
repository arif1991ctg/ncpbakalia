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
 * Bright, responsive 16:10 hero showcase carousel with touch swipe,
 * previous/next controls, Bengali slide counter, and clear subject visibility.
 */
export function HeroCarouselClient({
  slides,
  autoPlayEnabled = true,
  autoPlayMs = 4500,
}: HeroCarouselClientProps) {
  const safeSlides = slides.filter((s) => Boolean(s.url));
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const count = safeSlides.length;
  const currentIndex = count > 0 ? activeIndex % count : 0;
  const slideUrlsKey = safeSlides.map((s) => s.url).join("|");

  useEffect(() => {
    if (count <= 1 || !autoPlayEnabled || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, autoPlayMs);
    return () => window.clearInterval(timer);
  }, [count, autoPlayEnabled, isPaused, autoPlayMs]);

  useEffect(() => {
    if (count <= 1) return;
    const conn = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    if (
      conn?.saveData ||
      conn?.effectiveType === "slow-2g" ||
      conn?.effectiveType === "2g"
    ) {
      return;
    }
    const urls = slideUrlsKey.split("|").slice(1).filter(Boolean);
    if (urls.length === 0) return;
    const warmTimer = window.setTimeout(() => {
      urls.forEach((u) => {
        const preload = new window.Image();
        preload.src = optimizeCloudinaryUrl(
          u,
          window.innerWidth < 640 ? 640 : 960
        );
      });
    }, 1500);
    return () => window.clearTimeout(warmTimer);
  }, [count, slideUrlsKey]);

  if (count === 0) return null;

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

  const currentSlide = safeSlides[currentIndex] ?? safeSlides[0];

  return (
    <div
      data-testid="hero-carousel"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="group relative overflow-hidden rounded-2xl border border-white/20 bg-[#02231a] shadow-[0_20px_50px_rgba(0,0,0,0.4)] sm:rounded-3xl"
    >
      {/* 16:10 bright picture viewport so wide rally/civic visuals never crop subjects */}
      <div className="relative aspect-[16/10] w-full overflow-hidden sm:aspect-[16/9] lg:aspect-[16/10]">
        {safeSlides.map((slide, idx) => {
          const isCurrent = idx === currentIndex;
          const mobileUrl = optimizeCloudinaryUrl(slide.url, 640);
          const desktopUrl = optimizeCloudinaryUrl(slide.url, 960);
          const srcSet =
            mobileUrl !== desktopUrl
              ? `${mobileUrl} 640w, ${desktopUrl} 960w`
              : undefined;
          return (
            <div
              key={`${slide.url}-${idx}`}
              aria-hidden={!isCurrent}
              className={`absolute inset-0 transition-all duration-700 ease-out ${
                isCurrent
                  ? "z-10 scale-100 opacity-100"
                  : "pointer-events-none z-0 scale-[1.03] opacity-0"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={desktopUrl}
                srcSet={srcSet}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 92vw, 50vw"
                alt={slide.caption || `এনসিপি বাকলিয়া হিরো ছবি ${toBengaliDigits(idx + 1)}`}
                loading={idx === 0 ? "eager" : "lazy"}
                decoding="async"
                fetchPriority={idx === 0 ? "high" : "auto"}
                className="h-full w-full object-cover object-center"
              />
            </div>
          );
        })}

        {/* Light bottom-only scrim so faces/scenes stay bright while captions stay crisp */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-28 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
        />

        {/* Top badge bar */}
        <div className="absolute inset-x-3 top-3 z-30 flex items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/45 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md">
            <Sparkles className="h-3 w-3 text-amber-300" />
            <span className="ncp-shimmer-text font-black tracking-wider">NCP</span>
            <span className="text-white/90">বাকলিয়া</span>
          </span>

          {count > 1 && (
            <span
              data-testid="hero-slide-counter"
              className="rounded-full border border-white/20 bg-black/50 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md"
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
              className="absolute left-2.5 top-1/2 z-30 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white backdrop-blur-md transition hover:bg-[#006A4E] sm:left-3 sm:h-9 sm:w-9"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="পরবর্তী ছবি"
              data-testid="hero-next-btn"
              className="absolute right-2.5 top-1/2 z-30 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white backdrop-blur-md transition hover:bg-[#006A4E] sm:right-3 sm:h-9 sm:w-9"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </>
        )}

        {/* Bottom caption + indicator pills */}
        <div className="absolute inset-x-3 bottom-3 z-30 flex items-center justify-between gap-3 sm:inset-x-4 sm:bottom-3.5">
          <div className="min-w-0 max-w-[75%] rounded-lg bg-black/45 px-2.5 py-1 backdrop-blur-sm">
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
                    className={`h-2 rounded-full transition-all duration-300 ${
                      isActive
                        ? "w-6 bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]"
                        : "w-2 bg-white/50 hover:bg-white/80"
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
