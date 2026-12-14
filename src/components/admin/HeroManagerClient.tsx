"use client";

import React, { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Images, Loader2, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import type { HeroSettings } from "@/types/database";
import { saveHeroBannerAction } from "@/app/actions/admin";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { SmartImage } from "@/components/ui/SmartImage";

export function HeroManagerClient({
  initialHero,
}: {
  initialHero: HeroSettings | null;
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
    overlay_opacity: initialHero?.overlay_opacity ?? 0.78,
    cta_about_label: initialHero?.cta_about_label ?? "আমাদের সম্পর্কে",
    cta_news_label: initialHero?.cta_news_label ?? "সর্বশেষ সংবাদ",
    cta_contact_label: initialHero?.cta_contact_label ?? "যোগাযোগ করুন",
  });
  const [newSlideUrl, setNewSlideUrl] = useState("");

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
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5 text-[#E63946]" />
            <span>{form.badge_text}</span>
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

        <ImageUploadField
          label="মূল হিরো ব্যানার ছবি (স্লাইড ১)"
          folder="hero"
          value={form.background_image_url}
          onChange={(url) => setForm({ ...form, background_image_url: url })}
        />

        {/* Multi-Slide Carousel Management */}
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
              অতিরিক্ত স্লাইড: {form.slider_images.length}টি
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
