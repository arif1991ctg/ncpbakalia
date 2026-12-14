"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Images,
  Image as ImageIcon,
  Loader2,
  PauseCircle,
  PlayCircle,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { GalleryImage, HeroSettings } from "@/types/database";
import { saveHeroBannerAction } from "@/app/actions/admin";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { SmartImage } from "@/components/ui/SmartImage";
import { toBengaliDigits } from "@/lib/utils/bengali";

export function HeroManagerClient({
  initialHero,
  galleryImages = [],
}: {
  initialHero: HeroSettings | null;
  galleryImages?: GalleryImage[];
}) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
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
    background_image_url:
      initialHero?.background_image_url ?? "/images/ncp-hero-bg.jpg",
    slider_images: Array.isArray(initialHero?.slider_images)
      ? initialHero.slider_images
      : [],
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
  const [newSlideUrl, setNewSlideUrl] = useState("");

  const isUrlSelected = (url: string) => {
    const clean = url.trim();
    if (!clean) return false;
    if (form.hero_mode === "single") {
      return form.background_image_url.trim() === clean;
    }
    return (
      form.background_image_url.trim() === clean ||
      form.slider_images.includes(clean)
    );
  };

  const toggleGalleryImage = (rawUrl: string) => {
    const url = rawUrl.trim();
    if (!url) return;

    setForm((prev) => {
      if (prev.hero_mode === "single") {
        return { ...prev, background_image_url: url };
      }

      if (prev.background_image_url.trim() === url) {
        if (prev.slider_images.length > 0) {
          const [nextPrimary, ...rest] = prev.slider_images;
          return {
            ...prev,
            background_image_url: nextPrimary,
            slider_images: rest,
          };
        }
        return { ...prev, background_image_url: "" };
      }

      if (prev.slider_images.includes(url)) {
        return {
          ...prev,
          slider_images: prev.slider_images.filter((item) => item !== url),
        };
      }

      if (!prev.background_image_url.trim()) {
        return { ...prev, background_image_url: url };
      }

      return { ...prev, slider_images: [...prev.slider_images, url] };
    });
  };

  const setAsPrimarySlide = (url: string) => {
    const clean = url.trim();
    if (!clean) return;
    setForm((prev) => {
      const oldPrimary = prev.background_image_url.trim();
      const filteredRest = prev.slider_images.filter((s) => s !== clean);
      const nextSlider =
        oldPrimary && oldPrimary !== clean && !filteredRest.includes(oldPrimary)
          ? [oldPrimary, ...filteredRest]
          : filteredRest;
      return {
        ...prev,
        background_image_url: clean,
        slider_images: nextSlider,
      };
    });
  };

  const addSlideUrl = (rawUrl: string) => {
    const clean = rawUrl.trim();
    if (!clean) return;
    setForm((prev) => {
      if (prev.slider_images.includes(clean)) return prev;
      return { ...prev, slider_images: [...prev.slider_images, clean] };
    });
    setNewSlideUrl("");
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    setForm((prev) => {
      const next = [...prev.slider_images];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, slider_images: next };
    });
  };

  const removeSlide = (index: number) => {
    setForm((prev) => ({
      ...prev,
      slider_images: prev.slider_images.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveHeroBannerAction(form);
      setFeedback({ ok: res.success, msg: res.message });
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0D1B16] sm:text-2xl">
          হোমপেজ হিরো ব্যানার ব্যবস্থাপনা
        </h2>
        <p className="text-xs text-slate-600 sm:text-sm">
          হোমপেজের শীর্ষ ব্যানারের শিরোনাম, সাংগঠনিক বার্তা, বাটন টেক্সট ও
          ব্যাকগ্রাউন্ড ছবি পরিবর্তন করুন
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/30 bg-red-50 text-red-900"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* Live Preview */}
      <div className="relative overflow-hidden rounded-2xl border border-[#DBE7E1] bg-[#003829] p-5 text-white shadow-md sm:rounded-3xl sm:p-8">
        {form.background_image_url && (
          <SmartImage
            src={form.background_image_url}
            alt="Hero Preview"
            fill
            sizes="100vw"
            className="object-cover"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(125deg, rgba(0, 51, 37, 0.92), rgba(0, 106, 78, ${form.overlay_opacity}))`,
          }}
        />
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5 text-[#E63946]" />
              <span>{form.badge_text}</span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-[11px] font-bold text-emerald-200">
              {form.hero_mode === "single" ? (
                <>
                  <ImageIcon className="h-3 w-3" />
                  <span>একটি স্থির ছবি (স্লাইডিং বন্ধ)</span>
                </>
              ) : form.slider_autoplay ? (
                <>
                  <PlayCircle className="h-3 w-3" />
                  <span>
                    স্লাইডার চালু ({toBengaliDigits(
                      (form.background_image_url.trim() ? 1 : 0) +
                        form.slider_images.length
                    )}টি)
                  </span>
                </>
              ) : (
                <>
                  <PauseCircle className="h-3 w-3 text-amber-300" />
                  <span>অটো-স্লাইডিং থামানো</span>
                </>
              )}
            </span>
          </div>
          <p className="text-sm font-bold text-emerald-200">{form.subtitle}</p>
          <h3 className="text-xl font-bold leading-snug sm:text-2xl">{form.title}</h3>
          <p className="text-sm text-emerald-50/90">{form.description}</p>
          <div className="flex flex-wrap gap-2 pt-2 text-xs font-bold">
            <span className="rounded-lg bg-white px-3 py-1.5 text-[#004D38]">
              {form.cta_about_label}
            </span>
            <span className="rounded-lg bg-[#E63946] px-3 py-1.5 text-white">
              {form.cta_news_label}
            </span>
            <span className="rounded-lg border border-white/40 px-3 py-1.5 text-white">
              {form.cta_contact_label}
            </span>
          </div>
        </div>
      </div>

      {/* Editor Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold sm:text-sm">
              শীর্ষ ব্যাজ টেক্সট
            </label>
            <input
              type="text"
              value={form.badge_text}
              onChange={(e) => setForm({ ...form, badge_text: e.target.value })}
              className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold sm:text-sm">
              উপ-শিরোনাম (কমিটির নাম)
            </label>
            <input
              type="text"
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold sm:text-sm">
            মূল শিরোনাম <span className="text-[#E63946]">*</span>
          </label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold sm:text-sm">
            সাংগঠনিক বার্তা / বিবরণ
          </label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold">বাটন ১ (সম্পর্কে)</label>
            <input
              type="text"
              value={form.cta_about_label}
              onChange={(e) =>
                setForm({ ...form, cta_about_label: e.target.value })
              }
              className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">বাটন ২ (সংবাদ)</label>
            <input
              type="text"
              value={form.cta_news_label}
              onChange={(e) =>
                setForm({ ...form, cta_news_label: e.target.value })
              }
              className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">বাটন ৩ (যোগাযোগ)</label>
            <input
              type="text"
              value={form.cta_contact_label}
              onChange={(e) =>
                setForm({ ...form, cta_contact_label: e.target.value })
              }
              className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        {/* Smart Display & Sliding Control */}
        <div className="space-y-4 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-4 sm:p-5">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0D1B16] sm:text-base">
              <Sparkles className="h-4 w-4 text-[#006A4E]" />
              <span>ব্যানার প্রদর্শন ও স্লাইডিং নিয়ন্ত্রণ</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              হোমপেজ হিরোতে একাধিক ছবি স্লাইড করাবেন নাকি স্লাইডিং বন্ধ করে শুধুমাত্র একটি স্থির ছবি রাখবেন তা নির্ধারণ করুন।
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setForm({ ...form, hero_mode: "slider" })}
              className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                form.hero_mode === "slider"
                  ? "border-[#006A4E] bg-white ring-2 ring-[#006A4E]/20 shadow-xs"
                  : "border-[#DBE7E1] bg-white/70 hover:bg-white"
              }`}
            >
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  form.hero_mode === "slider"
                    ? "bg-[#006A4E] text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                <Images className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-[#0D1B16]">
                  <span>একাধিক ছবি স্লাইডিং (Slider)</span>
                  {form.hero_mode === "slider" && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#006A4E]">
                      সক্রিয়
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  গ্যালারি বা আপলোড করা একাধিক ছবি পর্যায়ক্রমে স্লাইড আকারে দেখাবে।
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setForm({ ...form, hero_mode: "single" })}
              className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                form.hero_mode === "single"
                  ? "border-[#006A4E] bg-white ring-2 ring-[#006A4E]/20 shadow-xs"
                  : "border-[#DBE7E1] bg-white/70 hover:bg-white"
              }`}
            >
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  form.hero_mode === "single"
                    ? "bg-[#006A4E] text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                <ImageIcon className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-[#0D1B16]">
                  <span>একটি স্থির ছবি (স্লাইডিং বন্ধ)</span>
                  {form.hero_mode === "single" && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#006A4E]">
                      সক্রিয়
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  স্লাইডিং সম্পূর্ণ বন্ধ করে শুধুমাত্র নির্বাচিত মূল ১টি ছবি প্রদর্শন করবে।
                </p>
              </div>
            </button>
          </div>

          {form.hero_mode === "slider" && (
            <div className="flex flex-col gap-2.5 rounded-xl border border-[#DBE7E1] bg-white p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#0D1B16] sm:text-sm">
                <input
                  type="checkbox"
                  checked={form.slider_autoplay}
                  onChange={(e) =>
                    setForm({ ...form, slider_autoplay: e.target.checked })
                  }
                  className="h-4 w-4 rounded accent-[#006A4E]"
                />
                <span>স্বয়ংক্রিয় স্লাইডিং চালু রাখুন (আনটিক করলে অটো-স্লাইড থেমে থাকবে)</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.include_default_slides}
                  onChange={(e) =>
                    setForm({ ...form, include_default_slides: e.target.checked })
                  }
                  className="h-4 w-4 rounded accent-[#006A4E]"
                />
                <span>অতিরিক্ত নিজস্ব ছবি না থাকলে ডিফল্ট এনসিপি স্লাইড যোগ করুন</span>
              </label>
            </div>
          )}
        </div>

        {/* Photo Gallery Multi-Tick Picker */}
        <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#0D1B16] sm:text-base">
                <ImageIcon className="h-4 w-4 text-[#006A4E]" />
                <span>ফটো গ্যালারি থেকে ছবি নির্বাচন করুন (টিক ✓ দিন)</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                {form.hero_mode === "single"
                  ? "যেকোনো একটি গ্যালারি ছবিতে ক্লিক করলে সেটিই একক হিরো ব্যানার ছবি হিসেবে নির্বাচিত হবে।"
                  : "এক বা একাধিক গ্যালারি ছবিতে টিক (✓) দিন—সব টিক দেওয়া ছবি হিরো ব্যানারে স্লাইড হবে।"}
              </p>
            </div>
            <Link
              href="/admin/gallery"
              className="text-xs font-bold text-[#006A4E] underline-offset-4 hover:underline"
            >
              গ্যালারি পরিচালনা →
            </Link>
          </div>

          {galleryImages.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DBE7E1] bg-[#F7FBF9] p-5 text-center text-xs text-slate-600">
              ফটো গ্যালারিতে এখনো কোনো ছবি আপলোড করা হয়নি।{" "}
              <Link
                href="/admin/gallery"
                className="font-bold text-[#006A4E] underline"
              >
                ফটো গ্যালারিতে ছবি যোগ করুন
              </Link>{" "}
              অথবা নিচে থেকে সরাসরি ব্যানারের ছবি আপলোড করুন।
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {galleryImages.map((img) => {
                const selected = isUrlSelected(img.image_url);
                const isPrimary =
                  form.background_image_url.trim() === img.image_url.trim();

                return (
                  <div
                    key={img.id}
                    className={`group relative overflow-hidden rounded-xl border transition ${
                      selected
                        ? "border-[#006A4E] ring-2 ring-[#006A4E]/30 shadow-sm"
                        : "border-[#DBE7E1] hover:border-[#006A4E]/50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleGalleryImage(img.image_url)}
                      className="block w-full text-left"
                      aria-pressed={selected}
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.image_url}
                          alt={img.title || "গ্যালারি ছবি"}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent p-2 pt-5">
                          <p className="truncate text-[11px] font-semibold text-white">
                            {img.title || "শিরোনামহীন ছবি"}
                          </p>
                        </div>

                        {/* Checkmark Pill */}
                        <span
                          className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border shadow-sm transition ${
                            selected
                              ? "border-white bg-[#006A4E] text-white"
                              : "border-white/80 bg-black/45 text-white/80 group-hover:bg-[#006A4E]/80"
                          }`}
                        >
                          {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>

                        {isPrimary && (
                          <span className="absolute left-2 top-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-amber-950 shadow-xs">
                            মূল ছবি
                          </span>
                        )}
                      </div>
                    </button>

                    {form.hero_mode === "slider" && selected && !isPrimary && (
                      <div className="border-t border-[#DBE7E1] bg-[#F4F8F6] px-2 py-1 text-center">
                        <button
                          type="button"
                          onClick={() => setAsPrimarySlide(img.image_url)}
                          className="text-[10px] font-bold text-[#006A4E] hover:underline"
                        >
                          মূল স্লাইড ১ হিসেবে সেট করুন
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <ImageUploadField
          label={
            form.hero_mode === "single"
              ? "মূল একক হিরো ব্যানার ছবি (সরাসরি আপলোড বা লিংক)"
              : "মূল হিরো ব্যানার ছবি (স্লাইড ১)"
          }
          folder="hero"
          value={form.background_image_url}
          onChange={(url) => setForm({ ...form, background_image_url: url })}
        />

        {/* Multi-Slide Carousel Management */}
        {form.hero_mode === "slider" && (
          <div className="space-y-3 rounded-xl border border-[#DBE7E1] bg-[#F7FBF9] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#0D1B16]">
                <Images className="h-4 w-4 text-[#006A4E]" />
                <span>স্লাইডার ছবিসমূহ (একাধিক ছবি স্লাইডিং)</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                মূল ছবির পাশাপাশি এখানে আরও ছবি যোগ করলে হোমপেজ হিরোতে পর্যায়ক্রমে স্লাইড হবে। খালি রাখলে ডিফল্ট এনসিপি ছবিগুলো স্লাইড হবে।
              </p>
            </div>
            <span className="rounded-full bg-[#E8F4EE] px-2.5 py-1 text-xs font-bold text-[#006A4E]">
              অতিরিক্ত স্লাইড: {toBengaliDigits(form.slider_images.length)}টি
            </span>
          </div>

          <ImageUploadField
            label="নতুন স্লাইড ছবি আপলোড / লিংক যোগ করুন"
            folder="hero"
            value={newSlideUrl}
            onChange={(url) => {
              if (url && url !== newSlideUrl) {
                addSlideUrl(url);
              } else {
                setNewSlideUrl(url);
              }
            }}
          />

          {newSlideUrl.trim() && (
            <button
              type="button"
              onClick={() => addSlideUrl(newSlideUrl)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#006A4E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#004D38]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>স্লাইডারে যুক্ত করুন</span>
            </button>
          )}

          {form.slider_images.length > 0 && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {form.slider_images.map((slideUrl, idx) => (
                <div
                  key={`${slideUrl}-${idx}`}
                  className="flex items-center gap-3 rounded-xl border border-[#DBE7E1] bg-white p-2.5 shadow-xs"
                >
                  <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={slideUrl}
                      alt={`স্লাইড ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#0D1B16]">
                      অতিরিক্ত স্লাইড #{idx + 1}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {slideUrl}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveSlide(idx, -1)}
                      disabled={idx === 0}
                      aria-label="উপরে নিন"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSlide(idx, 1)}
                      disabled={idx === form.slider_images.length - 1}
                      aria-label="নিচে নিন"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSlide(idx)}
                      aria-label="স্লাইড মুছুন"
                      className="rounded-lg border border-red-200 p-1.5 text-[#E63946] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-bold sm:text-sm">
            সবুজ ওভারলে গাঢ়ত্ব ({Math.round(form.overlay_opacity * 100)}%)
          </label>
          <input
            type="range"
            min="0.35"
            max="0.92"
            step="0.02"
            value={form.overlay_opacity}
            onChange={(e) =>
              setForm({ ...form, overlay_opacity: Number(e.target.value) })
            }
            className="w-full max-w-xs accent-[#006A4E]"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#004D38] sm:w-auto"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>হিরো ব্যানার সংরক্ষণ করুন</span>
        </button>
      </form>
    </div>
  );
}
