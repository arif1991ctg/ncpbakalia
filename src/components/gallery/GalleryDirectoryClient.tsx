"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Calendar,
  X,
} from "lucide-react";
import type { GalleryImage } from "@/types/database";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { EmptyStateCard } from "@/components/ui/StateBlocks";
import { SmartImage } from "@/components/ui/SmartImage";

export function GalleryDirectoryClient({ images }: { images: GalleryImage[] }) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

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

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % filtered.length
        );
      }
      if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + filtered.length) % filtered.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, filtered.length]);

  const activeImage =
    lightboxIndex !== null ? filtered[lightboxIndex] ?? null : null;

  return (
    <div className="space-y-8">
      {categories.length > 0 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-3.5 sm:flex-wrap sm:overflow-visible sm:p-4">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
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
              onClick={() => setSelectedCategory(cat)}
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

      {/* Lightbox Modal */}
      {activeImage && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 backdrop-blur-xs sm:p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative w-full max-w-4xl overflow-hidden rounded-2xl bg-[#0D1B16] text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="বন্ধ করুন"
              className="absolute right-3 top-3 z-20 rounded-full bg-black/60 p-2 text-white transition hover:bg-[#E63946]"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="relative aspect-[16/10] w-full bg-black">
              <SmartImage
                src={activeImage.image_url}
                alt={activeImage.title}
                fill
                sizes="100vw"
                className="object-contain"
              />

              {filtered.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(
                        (prev) =>
                          ((prev ?? 0) - 1 + filtered.length) % filtered.length
                      )
                    }
                    aria-label="পূর্ববর্তী ছবি"
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-white transition hover:bg-[#006A4E]"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(
                        (prev) => ((prev ?? 0) + 1) % filtered.length
                      )
                    }
                    aria-label="পরবর্তী ছবি"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-white transition hover:bg-[#006A4E]"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            <div className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded bg-[#006A4E] px-2.5 py-0.5 text-xs font-semibold">
                  {activeImage.category}
                </span>
                {activeImage.event_date && (
                  <span className="text-xs text-emerald-200">
                    {formatBengaliDate(activeImage.event_date)}
                  </span>
                )}
              </div>
              <h3 className="mt-2 text-lg font-bold">{activeImage.title}</h3>
              {activeImage.caption && (
                <p className="mt-1 text-sm text-emerald-100/85">
                  {activeImage.caption}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
