"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Check,
  ChevronDown,
  Images,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Save,
  Sparkles,
  Trash2,
  Type,
  X,
} from "lucide-react";
import type {
  GalleryImage,
  HeroPopupConfig,
  HeroSettings,
  PopupFrequency,
  PopupMode,
} from "@/types/database";
import { saveHeroBannerAction } from "@/app/actions/admin";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

const DEFAULT_POPUP: HeroPopupConfig = {
  enabled: false,
  mode: "mixed",
  title: "",
  body: "",
  image_url: null,
  badge_label: "বিজ্ঞপ্তি",
  cta_label: "",
  cta_url: "",
  frequency: "once_per_session",
  delay_seconds: 1,
};

export function HeroManagerClient({
  initialHero,
  galleryImages = [],
}: {
  initialHero: HeroSettings | null;
  galleryImages?: GalleryImage[];
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<"hero" | "popup">("hero");
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  // Unified ordered slide list: slide 0 is primary (`background_image_url`), rest are `slider_images`
  const initialOrderedSlides = Array.from(
    new Set(
      [
        initialHero?.background_image_url?.trim() || "",
        ...(Array.isArray(initialHero?.slider_images)
          ? initialHero.slider_images.map((u) => u.trim())
          : []),
      ].filter(Boolean)
    )
  );

  const [form, setForm] = useState({
    id: initialHero?.id,
    badge_text:
      initialHero?.badge_text ??
      "জাতীয় নাগরিক পার্টি (এনসিপি) • চট্টগ্রাম মহানগর",
    title:
      initialHero?.title ??
      "নাগরিক মর্যাদা ও ন্যায়ভিত্তিক নতুন বাংলাদেশ গড়ার অঙ্গীকার",
    subtitle:
      initialHero?.subtitle ?? "বাকলিয়া থানা কমিটি — চট্টগ্রাম মহানগর",
    description:
      initialHero?.description ??
      "জনগণের ভোটাধিকার, স্বচ্ছ স্থানীয় নেতৃত্ব এবং বাকলিয়ার প্রতিটি ওয়ার্ডে নাগরিক অধিকার প্রতিষ্ঠায় ঐক্যবদ্ধ সাংগঠনিক প্রয়াস।",
    ordered_slides: initialOrderedSlides,
    hero_mode: (initialHero?.hero_mode === "single" ? "single" : "slider") as
      | "slider"
      | "single",
    slider_autoplay: initialHero?.slider_autoplay ?? true,
    include_default_slides: initialHero?.include_default_slides ?? true,
    overlay_opacity: initialHero?.overlay_opacity ?? 0.78,
    cta_about_label: initialHero?.cta_about_label ?? "আমাদের সম্পর্কে",
    cta_news_label: initialHero?.cta_news_label ?? "সর্বশেষ সংবাদ",
    cta_contact_label: initialHero?.cta_contact_label ?? "যোগাযোগ করুন",
  });

  const [popup, setPopup] = useState<HeroPopupConfig>({
    ...DEFAULT_POPUP,
    ...(initialHero?.popup ?? {}),
    image_url: initialHero?.popup?.image_url ?? null,
  });

  const [uploadSlideUrl, setUploadSlideUrl] = useState("");

  const addSlide = (rawUrl: string) => {
    const clean = rawUrl.trim();
    if (!clean) return;
    setForm((prev) => {
      if (prev.hero_mode === "single") {
        return { ...prev, ordered_slides: [clean] };
      }
      if (prev.ordered_slides.includes(clean)) return prev;
      return { ...prev, ordered_slides: [...prev.ordered_slides, clean] };
    });
    setUploadSlideUrl("");
  };

  const toggleGallerySlide = (rawUrl: string) => {
    const url = rawUrl.trim();
    if (!url) return;
    setForm((prev) => {
      if (prev.hero_mode === "single") {
        return { ...prev, ordered_slides: [url] };
      }
      if (prev.ordered_slides.includes(url)) {
        return {
          ...prev,
          ordered_slides: prev.ordered_slides.filter((item) => item !== url),
        };
      }
      return { ...prev, ordered_slides: [...prev.ordered_slides, url] };
    });
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    setForm((prev) => {
      const next = [...prev.ordered_slides];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, ordered_slides: next };
    });
  };

  const removeSlide = (index: number) => {
    setForm((prev) => ({
      ...prev,
      ordered_slides: prev.ordered_slides.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const [primarySlide = "", ...restSlides] = form.ordered_slides;
    startTransition(async () => {
      const res = await saveHeroBannerAction({
        id: form.id,
        badge_text: form.badge_text,
        title: form.title,
        subtitle: form.subtitle,
        description: form.description,
        background_image_url: primarySlide,
        slider_images: form.hero_mode === "single" ? [] : restSlides,
        hero_mode: form.hero_mode,
        slider_autoplay: form.slider_autoplay,
        include_default_slides: form.include_default_slides,
        overlay_opacity: form.overlay_opacity,
        cta_about_label: form.cta_about_label,
        cta_news_label: form.cta_news_label,
        cta_contact_label: form.cta_contact_label,
        popup,
      });
      setFeedback({ ok: res.success, msg: res.message });
    });
  };

  const previewSlide = form.ordered_slides[0] || "/images/ncp-hero-unity.jpg";
  const displayedSlideCount =
    form.hero_mode === "single"
      ? 1
      : Math.max(form.ordered_slides.length, form.include_default_slides ? 3 : 0);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Header & Tab Switch */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-[#0D1B16] sm:text-xl">
            {isEn ? "Hero Banner & Popup" : "হিরো ব্যানার ও পপআপ"}
          </h2>
          <p className="text-xs text-slate-600">
            {isEn
              ? "Manage homepage photo slider and announcement popup / ads"
              : "হোমপেজের ছবি স্লাইডার এবং পপআপ বিজ্ঞপ্তি / বিজ্ঞাপন নিয়ন্ত্রণ করুন"}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#DBE7E1] bg-white p-1 shadow-2xs sm:inline-flex">
          <button
            type="button"
            onClick={() => setActiveTab("hero")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              activeTab === "hero"
                ? "bg-[#006A4E] text-white shadow-xs"
                : "text-slate-600 hover:bg-[#F4F8F6]"
            }`}
          >
            <Images className="h-3.5 w-3.5" />
            <span>{isEn ? "Hero Banner" : "হিরো ব্যানার"}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("popup")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              activeTab === "popup"
                ? "bg-[#E63946] text-white shadow-xs"
                : "text-slate-600 hover:bg-[#F4F8F6]"
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            <span>{isEn ? "Popup / Ad" : "পপআপ / বিজ্ঞাপন"}</span>
            {popup.enabled && (
              <span className="h-2 w-2 rounded-full bg-amber-300" />
            )}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold sm:text-sm ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/30 bg-red-50 text-red-900"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {activeTab === "hero" ? (
          <>
            {/* Accurate Website Preview (bright clean carousel, no misleading green mask) */}
            <div className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-[#02241a] p-3 text-white shadow-sm sm:p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-emerald-200">
                  লাইভ প্রিভিউ (মোবাইলে শুধু এই ছবিটি দেখাবে)
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-0.5 font-bold text-amber-200">
                  {form.hero_mode === "single" ? (
                    <>
                      <ImageIcon className="h-3 w-3" />
                      <span>১টি স্থির ছবি</span>
                    </>
                  ) : form.slider_autoplay ? (
                    <>
                      <PlayCircle className="h-3 w-3" />
                      <span>
                        স্লাইডার চালু ({toBengaliDigits(displayedSlideCount)}টি)
                      </span>
                    </>
                  ) : (
                    <>
                      <PauseCircle className="h-3 w-3" />
                      <span>অটো-স্লাইড বন্ধ</span>
                    </>
                  )}
                </span>
              </div>

              <div className="relative mx-auto aspect-[16/10] max-w-xl overflow-hidden rounded-xl border border-white/15 bg-black/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewSlide}
                  alt="Hero Carousel Preview"
                  className="h-full w-full object-cover object-center"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 to-transparent" />
                <div className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                  <Sparkles className="h-3 w-3" />
                  <span>NCP বাকলিয়া</span>
                </div>
                <div className="absolute right-2.5 top-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white">
                  ১ / {toBengaliDigits(Math.max(1, displayedSlideCount))}
                </div>
                <p className="absolute bottom-2.5 left-3 right-3 truncate text-xs font-bold text-white">
                  {form.subtitle || "বাকলিয়া থানা কমিটি — চট্টগ্রাম মহানগর"}
                </p>
              </div>
            </div>

            {/* Step 1: Display Mode */}
            <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs sm:p-5">
              <h3 className="text-sm font-bold text-[#0D1B16]">
                ১. ব্যানার মোড নির্বাচন করুন
              </h3>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, hero_mode: "slider" })}
                  className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
                    form.hero_mode === "slider"
                      ? "border-[#006A4E] bg-emerald-50/70 ring-1 ring-[#006A4E]/30"
                      : "border-[#DBE7E1] bg-white hover:bg-slate-50"
                  }`}
                >
                  <Images
                    className={`h-5 w-5 shrink-0 ${
                      form.hero_mode === "slider"
                        ? "text-[#006A4E]"
                        : "text-slate-400"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#0D1B16] sm:text-sm">
                      স্লাইডার (একাধিক ছবি)
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setForm({ ...form, hero_mode: "single" })}
                  className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
                    form.hero_mode === "single"
                      ? "border-[#006A4E] bg-emerald-50/70 ring-1 ring-[#006A4E]/30"
                      : "border-[#DBE7E1] bg-white hover:bg-slate-50"
                  }`}
                >
                  <ImageIcon
                    className={`h-5 w-5 shrink-0 ${
                      form.hero_mode === "single"
                        ? "text-[#006A4E]"
                        : "text-slate-400"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#0D1B16] sm:text-sm">
                      একটি স্থির ছবি
                    </div>
                  </div>
                </button>
              </div>

              {form.hero_mode === "slider" && (
                <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-slate-700">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.slider_autoplay}
                      onChange={(e) =>
                        setForm({ ...form, slider_autoplay: e.target.checked })
                      }
                      className="h-4 w-4 rounded accent-[#006A4E]"
                    />
                    <span>অটো-স্লাইডিং চালু</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.include_default_slides}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          include_default_slides: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded accent-[#006A4E]"
                    />
                    <span>নিজস্ব ছবি না থাকলে ডিফল্ট স্লাইড</span>
                  </label>
                </div>
              )}
            </div>

            {/* Step 2: Single Unified Image Selection & Order */}
            <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0D1B16]">
                  ২. ছবি নির্বাচন ও ক্রম ({toBengaliDigits(form.ordered_slides.length)}টি নির্বাচিত)
                </h3>
                <Link
                  href="/admin/gallery"
                  className="text-xs font-bold text-[#006A4E] hover:underline"
                >
                  গ্যালারি পরিচালনা →
                </Link>
              </div>

              {/* Selected Ordered List */}
              {form.ordered_slides.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {(form.hero_mode === "single"
                    ? form.ordered_slides.slice(0, 1)
                    : form.ordered_slides
                  ).map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="flex items-center gap-2.5 rounded-xl border border-[#006A4E]/30 bg-[#F4F8F6] p-2"
                    >
                      <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`স্লাইড ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        {idx === 0 && (
                          <span className="absolute bottom-0 inset-x-0 bg-[#006A4E]/90 text-center text-[9px] font-bold text-white">
                            মূল ছবি
                          </span>
                        )}
                      </div>
                      <span className="min-w-0 flex-1 truncate text-xs font-bold text-[#004D38]">
                        স্লাইড #{toBengaliDigits(idx + 1)}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        {form.hero_mode === "slider" && (
                          <>
                            <button
                              type="button"
                              onClick={() => moveSlide(idx, -1)}
                              disabled={idx === 0}
                              aria-label="উপরে নিন"
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveSlide(idx, 1)}
                              disabled={idx === form.ordered_slides.length - 1}
                              aria-label="নিচে নিন"
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => removeSlide(idx)}
                          aria-label="সরান"
                          className="rounded-lg border border-red-200 bg-white p-1.5 text-[#E63946] hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Direct Upload */}
              <ImageUploadField
                label="নতুন ছবি সরাসরি আপলোড করুন / লিংক দিন"
                folder="hero"
                value={uploadSlideUrl}
                onChange={(url) => {
                  if (url && url !== uploadSlideUrl) addSlide(url);
                  else setUploadSlideUrl(url);
                }}
              />

              {/* Gallery Quick-Tick Picker */}
              {galleryImages.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-bold text-slate-600">
                    অথবা ফটো গ্যালারি থেকে টিক (✓) দিন:
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                    {galleryImages.map((img) => {
                      const clean = img.image_url.trim();
                      const slideIdx = form.ordered_slides.indexOf(clean);
                      const selected =
                        form.hero_mode === "single"
                          ? slideIdx === 0
                          : slideIdx !== -1;
                      return (
                        <button
                          key={img.id}
                          type="button"
                          onClick={() => toggleGallerySlide(clean)}
                          aria-pressed={selected}
                          className={`group relative aspect-[16/10] overflow-hidden rounded-xl border transition ${
                            selected
                              ? "border-[#006A4E] ring-2 ring-[#006A4E]/35"
                              : "border-[#DBE7E1]"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.image_url}
                            alt={img.title || "গ্যালারি ছবি"}
                            className="h-full w-full object-cover"
                          />
                          <span
                            className={`absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold shadow-xs ${
                              selected
                                ? "border-white bg-[#006A4E] text-white"
                                : "border-white/80 bg-black/45 text-transparent"
                            }`}
                          >
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                          {selected && slideIdx === 0 && (
                            <span className="absolute bottom-1 left-1 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-950">
                              #১
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Collapsible Desktop Copy (keeps mobile editor super clean) */}
            <details className="group overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-2xs">
              <summary className="flex cursor-pointer items-center justify-between px-4 py-3 text-sm font-bold text-[#0D1B16] hover:bg-[#F9FBFA] sm:px-5">
                <span>৩. ডেস্কটপ শিরোনাম ও বাটন টেক্সট (ঐচ্ছিক)</span>
                <ChevronDown className="h-4 w-4 text-[#006A4E] transition group-open:rotate-180" />
              </summary>
              <div className="space-y-3 border-t border-[#DBE7E1]/70 p-4 sm:p-5">
                <p className="text-[11px] text-slate-500">
                  মোবাইলে এই লেখাগুলো লুকানো থাকে—শুধুমাত্র ডেস্কটপ/ল্যাপটপ ভিউতে দেখায়।
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold">শীর্ষ ব্যাজ</label>
                    <input
                      type="text"
                      value={form.badge_text}
                      onChange={(e) => setForm({ ...form, badge_text: e.target.value })}
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">উপ-শিরোনাম / ক্যাপশন</label>
                    <input
                      type="text"
                      value={form.subtitle}
                      onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    মূল শিরোনাম <span className="text-[#E63946]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">সংক্ষিপ্ত বিবরণ</label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold">বাটন ১</label>
                    <input
                      type="text"
                      value={form.cta_about_label}
                      onChange={(e) => setForm({ ...form, cta_about_label: e.target.value })}
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">বাটন ২</label>
                    <input
                      type="text"
                      value={form.cta_news_label}
                      onChange={(e) => setForm({ ...form, cta_news_label: e.target.value })}
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">বাটন ৩</label>
                    <input
                      type="text"
                      value={form.cta_contact_label}
                      onChange={(e) => setForm({ ...form, cta_contact_label: e.target.value })}
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            </details>
          </>
        ) : (
          /* TAB 2: Popup Notification / Image / Text / Ad Manager */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-2xs">
              <div>
                <h3 className="text-sm font-extrabold text-[#0D1B16]">
                  হোমপেজ পপআপ নোটিফিকেশন / বিজ্ঞাপন
                </h3>
                <p className="text-xs text-slate-500">
                  চালু থাকলে ভিজিটররা ওয়েবসাইটে ঢুকলেই পপআপটি দেখতে পাবেন
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPopup((p) => ({ ...p, enabled: !p.enabled }))}
                aria-pressed={popup.enabled}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition ${
                  popup.enabled
                    ? "bg-[#006A4E] text-white shadow-xs"
                    : "border border-slate-300 bg-slate-100 text-slate-700"
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    popup.enabled ? "bg-amber-300" : "bg-slate-400"
                  }`}
                />
                <span>{popup.enabled ? "পপআপ চালু আছে" : "পপআপ বন্ধ আছে"}</span>
              </button>
            </div>

            {/* Popup Type Selector */}
            <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
              <div className="text-xs font-bold text-[#004D38]">
                পপআপের ধরন নির্বাচন করুন
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    { id: "image", label: "শুধু ছবি", icon: ImageIcon },
                    { id: "text", label: "শুধু লেখা", icon: Type },
                    { id: "mixed", label: "ছবি + লেখা", icon: Images },
                    { id: "ad", label: "বিজ্ঞাপন (Ad)", icon: Megaphone },
                  ] as Array<{ id: PopupMode; label: string; icon: React.ComponentType<{ className?: string }> }>
                ).map((item) => {
                  const Icon = item.icon;
                  const active = popup.mode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        setPopup((p) => ({
                          ...p,
                          mode: item.id,
                          badge_label:
                            item.id === "ad" && (!p.badge_label || p.badge_label === "বিজ্ঞপ্তি")
                              ? "বিজ্ঞাপন"
                              : item.id !== "ad" && p.badge_label === "বিজ্ঞাপন"
                                ? "বিজ্ঞপ্তি"
                                : p.badge_label,
                        }))
                      }
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                        active
                          ? "border-[#E63946] bg-red-50 text-[#C81E2B] ring-1 ring-[#E63946]/30"
                          : "border-[#DBE7E1] bg-[#F9FBFA] text-slate-700"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {popup.mode !== "text" && (
                <ImageUploadField
                  label="পপআপ ছবি / পোস্টার / বিজ্ঞাপন ব্যানার"
                  folder="hero"
                  value={popup.image_url ?? ""}
                  onChange={(url) =>
                    setPopup((p) => ({ ...p, image_url: url || null }))
                  }
                />
              )}

              {popup.mode !== "image" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold">
                      ব্যাজ লেবেল
                    </label>
                    <input
                      type="text"
                      value={popup.badge_label}
                      onChange={(e) =>
                        setPopup((p) => ({ ...p, badge_label: e.target.value }))
                      }
                      placeholder={popup.mode === "ad" ? "বিজ্ঞাপন" : "জরুরি বিজ্ঞপ্তি"}
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">শিরোনাম</label>
                    <input
                      type="text"
                      value={popup.title}
                      onChange={(e) =>
                        setPopup((p) => ({ ...p, title: e.target.value }))
                      }
                      placeholder="যেমন: জরুরি সাংগঠনিক সভা"
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              {popup.mode !== "image" && (
                <div>
                  <label className="mb-1 block text-xs font-bold">বার্তা / বিবরণ</label>
                  <textarea
                    rows={3}
                    value={popup.body}
                    onChange={(e) =>
                      setPopup((p) => ({ ...p, body: e.target.value }))
                    }
                    placeholder="ভিজিটরদের জন্য বিজ্ঞপ্তি বা বিজ্ঞাপনের লেখা..."
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    বাটনের লেখা (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    value={popup.cta_label}
                    onChange={(e) =>
                      setPopup((p) => ({ ...p, cta_label: e.target.value }))
                    }
                    placeholder="যেমন: বিস্তারিত দেখুন / Join NCP"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    বাটন লিংক (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    value={popup.cta_url}
                    onChange={(e) =>
                      setPopup((p) => ({ ...p, cta_url: e.target.value }))
                    }
                    placeholder="/notices অথবা https://..."
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    কতবার দেখাবে
                  </label>
                  <select
                    value={popup.frequency}
                    onChange={(e) =>
                      setPopup((p) => ({
                        ...p,
                        frequency: e.target.value as PopupFrequency,
                      }))
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-sm font-semibold"
                  >
                    <option value="once_per_session">প্রতি সেশনে একবার</option>
                    <option value="once_per_day">দিনে একবার</option>
                    <option value="always">প্রতিবার হোমপেজ খুললেই</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    কত সেকেন্ড পরে খুলবে ({toBengaliDigits(popup.delay_seconds)} সে.)
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="8"
                    step="1"
                    value={popup.delay_seconds}
                    onChange={(e) =>
                      setPopup((p) => ({
                        ...p,
                        delay_seconds: Number(e.target.value),
                      }))
                    }
                    className="mt-2 w-full accent-[#006A4E]"
                  />
                </div>
              </div>
            </div>

            {/* Live Popup Preview */}
            <div className="rounded-2xl border border-[#DBE7E1] bg-[#02241a]/90 p-4">
              <div className="mb-2 text-[11px] font-bold text-emerald-200">
                পপআপ প্রিভিউ (ভিজিটররা যেভাবে দেখবেন)
              </div>
              <div className="relative mx-auto max-w-sm overflow-hidden rounded-2xl bg-white shadow-xl">
                <span className="absolute right-2 top-2 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white">
                  <X className="h-3.5 w-3.5" />
                </span>
                {popup.mode !== "text" && popup.image_url && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={popup.image_url}
                    alt="Popup preview"
                    className="max-h-48 w-full object-cover"
                  />
                )}
                {popup.mode !== "image" && (
                  <div className="space-y-1.5 p-3.5">
                    <span className="inline-block rounded-full bg-[#E63946]/12 px-2 py-0.5 text-[10px] font-extrabold text-[#C81E2B]">
                      {popup.badge_label || (popup.mode === "ad" ? "বিজ্ঞাপন" : "বিজ্ঞপ্তি")}
                    </span>
                    <div className="text-sm font-extrabold text-[#0D1B16]">
                      {popup.title || "পপআপের শিরোনাম এখানে দেখাবে"}
                    </div>
                    {popup.body && (
                      <p className="line-clamp-3 text-xs text-slate-600">
                        {popup.body}
                      </p>
                    )}
                    {popup.cta_label && (
                      <span className="mt-1 inline-block rounded-lg bg-[#006A4E] px-3 py-1 text-[11px] font-bold text-white">
                        {popup.cta_label}
                      </span>
                    )}
                  </div>
                )}
                {popup.mode === "image" && !popup.image_url && (
                  <div className="p-8 text-center text-xs text-slate-500">
                    পপআপ ছবি আপলোড করলে এখানে প্রিভিউ দেখাবে
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-6 py-3 text-sm font-bold text-white shadow-sm transition active:scale-[0.99] hover:bg-[#004D38] sm:w-auto"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>হিরো ও পপআপ সংরক্ষণ করুন</span>
        </button>
      </form>
    </div>
  );
}
