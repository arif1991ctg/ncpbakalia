"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Download,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  renderPhotocardToCanvas,
  type PhotocardFormat,
  type PhotocardTheme,
} from "@/lib/photocard/render";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

export interface PhotocardPresetSource {
  id: string;
  label: string;
  badge: string;
  title: string;
  subtitle: string;
  dateText: string;
  referenceNo?: string | null;
  imageUrl?: string | null;
}

const BADGE_PRESETS: Array<{
  badge: string;
  theme: PhotocardTheme;
  defaultRef: string;
}> = [
  { badge: "বক্তব্য / উদ্ধৃতি", theme: "emerald", defaultRef: "বাকলিয়া থানা কমিটি" },
  { badge: "জরুরি ঘোষণা", theme: "crimson", defaultRef: "সাংগঠনিক নির্দেশনা" },
  { badge: "ফ্যাক্ট-চেক", theme: "crimson", defaultRef: "অফিসিয়াল সত্যতা যাচাই" },
  { badge: "সাংগঠনিক সংবাদ", theme: "emerald", defaultRef: "প্রেস বিজ্ঞপ্তি" },
  { badge: "শুভেচ্ছা ও অভিনন্দন", theme: "light", defaultRef: "বাকলিয়া থানা কমিটি" },
  { badge: "আসন্ন কর্মসূচি", theme: "emerald", defaultRef: "মাঠ পর্যায়ের কর্মসূচি" },
];

export function PhotocardStudioClient({
  defaultDateText,
  sources,
}: {
  defaultDateText: string;
  sources: PhotocardPresetSource[];
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [format, setFormat] = useState<PhotocardFormat>("square");
  const [theme, setTheme] = useState<PhotocardTheme>("emerald");
  const [rendering, setRendering] = useState(false);

  const [badge, setBadge] = useState("বক্তব্য / উদ্ধৃতি");
  const [title, setTitle] = useState(
    "নাগরিক মর্যাদা ও স্বচ্ছ স্থানীয় নেতৃত্ব প্রতিষ্ঠায় বাকলিয়াবাসীকে সাথে নিয়ে এগিয়ে যাচ্ছি"
  );
  const [subtitle, setSubtitle] = useState(
    "জনগণের অধিকার, জবাবদিহিতা এবং একটি বৈষম্যহীন বাকলিয়া গড়ার প্রত্যয়ে এনসিপি বাকলিয়া থানা কমিটি।"
  );
  const [dateText, setDateText] = useState(defaultDateText);
  const [referenceNo, setReferenceNo] = useState("বাকলিয়া থানা কমিটি");
  const [imageUrl, setImageUrl] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const canvas = canvasRef.current;
      if (!canvas || cancelled) return;
      setRendering(true);
      await renderPhotocardToCanvas(canvas, {
        payload: {
          badge,
          title,
          subtitle,
          dateText,
          referenceNo,
          imageUrl: imageUrl || null,
        },
        format,
        theme,
        includePhoto: Boolean(imageUrl),
      });
      if (!cancelled) setRendering(false);
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [badge, title, subtitle, dateText, referenceNo, imageUrl, format, theme]);

  const handleLocalFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSource = (id: string) => {
    const found = sources.find((s) => s.id === id);
    if (!found) return;
    setBadge(found.badge);
    setTitle(found.title);
    setSubtitle(found.subtitle);
    setDateText(found.dateText || defaultDateText);
    setReferenceNo(found.referenceNo || "অফিসিয়াল প্রকাশনা");
    setImageUrl(found.imageUrl || "");
  };

  const handleReset = () => {
    setBadge("সাংগঠনিক ঘোষণা");
    setTitle("");
    setSubtitle("");
    setDateText(defaultDateText);
    setReferenceNo("বাকলিয়া থানা কমিটি");
    setImageUrl("");
    setTheme("emerald");
    setFormat("square");
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ncpbakalia-card-${format}-${Date.now()}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#004D38] text-white shadow-xs">
            <Sparkles className="h-4 w-4 text-amber-300" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0D1B16] sm:text-lg">
              {isEn ? "Photocard Maker Studio" : "ফটোকার্ড মেকার স্টুডিও"}
            </h2>
            <p className="text-[11px] text-slate-500">
              {isEn
                ? "Create 1-click Facebook/WhatsApp posters with custom image & copy"
                : "কাস্টম ছবি ও লেখা দিয়ে ১ ক্লিকে Facebook/WhatsApp পোস্টার তৈরি করুন"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 rounded-xl border border-[#DBE7E1] bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{isEn ? "Reset" : "রিসেট"}</span>
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Controls & Inputs */}
        <div className="space-y-4 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5 lg:col-span-6">
          {/* Quick Presets */}
          <div>
            <div className="mb-1.5 text-[11px] font-bold text-slate-500">
              {isEn ? "Choose a Quick Template" : "কুইক টেমপ্লেট বেছে নিন"}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BADGE_PRESETS.map((p) => (
                <button
                  key={p.badge}
                  type="button"
                  onClick={() => {
                    setBadge(p.badge);
                    setTheme(p.theme);
                    setReferenceNo(p.defaultRef);
                  }}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    badge === p.badge
                      ? "bg-[#004D38] text-white"
                      : "border border-[#DBE7E1] bg-[#F4F8F6] text-[#004D38] hover:border-[#006A4E]"
                  }`}
                >
                  {p.badge}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Load From Existing Item */}
          {sources.length > 0 && (
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500">
                অথবা প্রকাশিত সংবাদ/নোটিশ থেকে অটো-ফিল করুন (ঐচ্ছিক)
              </label>
              <select
                defaultValue=""
                onChange={(e) => handleSelectSource(e.target.value)}
                className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3 py-2 text-xs font-semibold text-[#0D1B16]"
              >
                <option value="">-- সাম্প্রতিক কনটেন্ট নির্বাচন করুন --</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Photo Picker (Client-side, 0 quota) */}
          <div className="rounded-2xl border border-[#DBE7E1] bg-[#FAFDFB] p-3">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs font-bold text-[#003B2A]">
              <span>ফটোকার্ডের ছবি (ঐচ্ছিক)</span>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl("")}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E63946] hover:underline"
                >
                  <Trash2 className="h-3 w-3" /> ছবি সরান
                </button>
              )}
            </div>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#006A4E]/45 bg-white px-4 py-3 text-xs font-bold text-[#004D38] transition hover:bg-emerald-50">
              <Camera className="h-4 w-4 text-[#006A4E]" />
              <span>
                {imageUrl ? "অন্য ছবি পরিবর্তন করুন" : "ফোন বা কম্পিউটার থেকে ছবি নিন"}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleLocalFile(e.target.files?.[0])}
              />
            </label>
          </div>

          {/* Text Inputs */}
          <div className="space-y-3 text-xs sm:text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold">ব্যাজ / ট্যাগ</label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="যেমন: জরুরি ঘোষণা"
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">তারিখ</label>
                <input
                  type="text"
                  value={dateText}
                  onChange={(e) => setDateText(e.target.value)}
                  placeholder="১৭ ডিসেম্বর ২০২৬"
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-xs sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">মূল শিরোনাম / বক্তব্য</label>
              <textarea
                rows={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="বড় অক্ষরে যে কথা বা শিরোনাম ফটোকার্ডে দেখাবে..."
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                সংক্ষিপ্ত বিবরণ / উপ-শিরোনাম (ঐচ্ছিক)
              </label>
              <textarea
                rows={2}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="সংক্ষিপ্ত বার্তা বা বক্তার পরিচয়..."
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                নিচের বাম দিকের লেখা (স্মারক / বক্তা / বিভাগ)
              </label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="যেমন: আহ্বায়ক — এনসিপি বাকলিয়া"
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>
        </div>

        {/* Right: Format/Theme + Live Preview + Download */}
        <div className="space-y-3 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "square", label: "স্কয়ার (১:১)" },
                  { id: "portrait", label: "পোর্ট্রেট (৪:৫)" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFormat(f.id)}
                  className={`rounded-full px-3 py-1 font-bold transition ${
                    format === f.id
                      ? "bg-[#004D38] text-white"
                      : "border border-[#DBE7E1] bg-white text-slate-700"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "emerald", label: "এমারেল্ড" },
                  { id: "crimson", label: "জরুরি লাল" },
                  { id: "light", label: "লাইট" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  className={`rounded-full px-3 py-1 font-bold transition ${
                    theme === t.id
                      ? "bg-[#E63946] text-white"
                      : "border border-[#DBE7E1] bg-white text-slate-700"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative flex justify-center overflow-hidden rounded-2xl border border-[#DBE7E1] bg-slate-900/5 p-2 sm:p-3">
            {rendering && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70">
                <Loader2 className="h-6 w-6 animate-spin text-[#006A4E]" />
              </div>
            )}
            <canvas
              ref={canvasRef}
              className="max-h-[58dvh] w-auto max-w-full rounded-xl shadow-lg"
            />
          </div>

          <button
            type="button"
            onClick={handleDownload}
            disabled={rendering}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#004D38] to-[#006A4E] px-5 py-3 text-sm font-extrabold text-white shadow-md transition hover:brightness-110 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            <span>HD ফটোকার্ড ডাউনলোড (PNG)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
