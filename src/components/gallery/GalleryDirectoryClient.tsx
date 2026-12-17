"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Calendar,
  Share2,
  X,
} from "lucide-react";
import type { GalleryImage } from "@/types/database";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";
import { EmptyStateCard } from "@/components/ui/StateBlocks";
import { SmartImage } from "@/components/ui/SmartImage";

export function GalleryDirectoryClient({ images }: { images: GalleryImage[] }) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const img of images) {
      if (img.category) set.add(img.category);
    }
    return Array.from(set);
  }, [images]);

  const filtered = useMemo(() => {
    if (selectedCategory === "all") return images;
    return images.filter((i) => i.category === selectedCategory);
  }, [images, selectedCategory]);

  // Keyboard navigation + body scroll lock while lightbox is open
  useEffect(() => {
    if (lightboxIndex === null) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight" && filtered.length > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % filtered.length
        );
      }
      if (e.key === "ArrowLeft" && filtered.length > 1) {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + filtered.length) % filtered.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxIndex, filtered.length]);

  const activeImage =
    lightboxIndex !== null ? filtered[lightboxIndex] ?? null : null;

  const goPrev = () => {
    if (filtered.length <= 1) return;
    setLightboxIndex((prev) =>
      ((prev ?? 0) - 1 + filtered.length) % filtered.length
    );
  };

  const goNext = () => {
    if (filtered.length <= 1) return;
    setLightboxIndex((prev) => ((prev ?? 0) + 1) % filtered.length);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    touchStartY.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      touchStartX.current === null ||
      touchStartY.current === null ||
      filtered.length <= 1
    ) {
      return;
    }
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
    const diffX = touchStartX.current - endX;
    const diffY = touchStartY.current - endY;
    touchStartX.current = null;
    touchStartY.current = null;
    // Only swipe horizontally when gesture is clearly horizontal (don't block vertical scrolling!)
    if (Math.abs(diffX) < 42 || Math.abs(diffX) <= Math.abs(diffY)) return;
    if (diffX > 0) goNext();
    else goPrev();
  };

  return (
    <div className="space-y-8">
      {categories.length > 0 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-3.5 sm:flex-wrap sm:overflow-visible sm:p-4">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("all");
              setLightboxIndex(null);
            }}
            className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:text-sm ${
              selectedCategory === "all"
                ? "bg-[#006A4E] text-white"
                : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E]"
            }`}
          >
            সকল ছবি ({toBengaliDigits(images.length)})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setLightboxIndex(null);
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:text-sm ${
                selectedCategory === cat
                  ? "bg-[#006A4E] text-white"
                  : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyStateCard
          icon={<ImageIcon className="h-6 w-6" />}
          title="গ্যালারিতে এখনো কোনো ছবি নেই"
          description="এডমিন ড্যাশবোর্ড থেকে ছবি আপলোড করলে এখানে প্রদর্শিত হবে।"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxIndex(idx)}
              className="group relative overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white text-left shadow-xs transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                <SmartImage
                  src={item.image_url}
                  alt={item.title}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-4">
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 font-semibold text-[#006A4E]">
                    {item.category}
                  </span>
                  {item.event_date && (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Calendar className="h-3 w-3" />
                      {formatBengaliDate(item.event_date)}
                    </span>
                  )}
                </div>
                <h3 className="line-clamp-1 text-base font-bold text-[#0D1B16] group-hover:text-[#006A4E]">
                  {item.title}
                </h3>
                {item.caption && (
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                    {item.caption}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Scrollable, Mobile-Friendly Lightbox Modal rendered in document.body portal */}
      {activeImage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeImage.title}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/88 p-2 sm:p-5"
            onClick={() => setLightboxIndex(null)}
          >
            <div
              className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0A1914] text-white shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Fixed Top Header Bar (Close button always reachable even while scrolling long captions) */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#07130F] px-3.5 py-2.5 sm:px-5">
                <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
                  <span className="truncate rounded-full bg-[#006A4E] px-2.5 py-0.5 font-bold text-white">
                    {activeImage.category}
                  </span>
                  {activeImage.event_date && (
                    <span className="inline-flex items-center gap-1 text-emerald-200/90">
                      <Calendar className="h-3 w-3 shrink-0" />
                      <span>{formatBengaliDate(activeImage.event_date)}</span>
                    </span>
                  )}
                  {filtered.length > 1 && lightboxIndex !== null && (
                    <span className="rounded-full bg-white/10 px-2 py-0.5 font-bold text-amber-200">
                      {toBengaliDigits(lightboxIndex + 1)} /{" "}
                      {toBengaliDigits(filtered.length)}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  aria-label="বন্ধ করুন"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-white transition active:scale-95 hover:bg-[#E63946]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Vertically Scrollable Body (Full image + Full caption) */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {/* Image Stage with Horizontal Touch Swipe + Prev/Next Buttons */}
                <div
                  className="relative flex w-full items-center justify-center bg-black"
                  onTouchStart={handleTouchStart}
                  onTouchEnd={handleTouchEnd}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={optimizeCloudinaryUrl(activeImage.image_url, 1200)}
                    alt={activeImage.title}
                    className="block max-h-[60dvh] w-full object-contain sm:max-h-[66dvh]"
                  />

                  {filtered.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={goPrev}
                        aria-label="পূর্ববর্তী ছবি"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-black/65 p-2 text-white shadow-md transition active:scale-95 hover:bg-[#006A4E] sm:left-3 sm:p-2.5"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={goNext}
                        aria-label="পরবর্তী ছবি"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-black/65 p-2 text-white shadow-md transition active:scale-95 hover:bg-[#006A4E] sm:right-3 sm:p-2.5"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    </>
                  )}
                </div>

                {/* Title & Full Caption */}
                <div className="space-y-2 p-4 sm:p-6">
                  <h3 className="break-words text-base font-extrabold leading-snug text-white sm:text-xl">
                    {activeImage.title}
                  </h3>
                  {activeImage.caption && (
                    <p className="whitespace-pre-line break-words text-xs leading-relaxed text-emerald-50/90 sm:text-sm">
                      {activeImage.caption}
                    </p>
                  )}
                  <div className="pt-2">
                    <Link
                      href={`/gallery/${encodeURIComponent(activeImage.id)}`}
                      onClick={() => setLightboxIndex(null)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#006A4E]"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>ছবির লিংক ও শেয়ার</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
