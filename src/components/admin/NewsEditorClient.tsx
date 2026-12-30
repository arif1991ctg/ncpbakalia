"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  RotateCcw,
  Save,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import {
  NEWS_CATEGORIES,
  type NewsArticle,
  type NewsCategory,
} from "@/types/database";
import { upsertNewsAction } from "@/app/actions/admin";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { RichNewsEditor } from "@/components/admin/RichNewsEditor";
import { stripHtmlToPlainText } from "@/lib/news/rich-content";
import { notifyPreviousTabNewsSaved } from "@/lib/news/editor-sync";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

interface NewsEditorFormState {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: NewsCategory;
  thumbnail_url: string;
  thumbnail_caption: string;
  is_featured: boolean;
  is_published: boolean;
  author_name: string;
  seo_title_en: string;
  seo_description_en: string;
  seo_keywords_text: string;
}

const THUMBNAIL_CAPTION_PRESETS = [
  "সংগৃহীত",
  "ফাইল ছবি",
  "নিজস্ব প্রতিবেদক",
  "প্রেস বিজ্ঞপ্তি",
  "প্রতীকী ছবি",
];

function buildInitialForm(
  article: NewsArticle | null | undefined,
  defaultAuthor: string
): NewsEditorFormState {
  if (!article) {
    return {
      title: "",
      slug: "",
      excerpt: "",
      content: "",
      category: "বাকলিয়া সংবাদ",
      thumbnail_url: "",
      thumbnail_caption: "",
      is_featured: false,
      is_published: true,
      author_name: defaultAuthor,
      seo_title_en: "",
      seo_description_en: "",
      seo_keywords_text: "",
    };
  }
  return {
    id: article.id,
    title: article.title,
    slug: article.slug,
    excerpt: article.excerpt,
    content: article.content,
    category: article.category,
    thumbnail_url: article.thumbnail_url ?? "",
    thumbnail_caption: article.thumbnail_caption ?? "",
    is_featured: article.is_featured,
    is_published: article.is_published,
    author_name: article.author_name,
    seo_title_en: article.seo_title_en ?? "",
    seo_description_en: article.seo_description_en ?? "",
    seo_keywords_text: Array.isArray(article.seo_keywords)
      ? article.seo_keywords.join(", ")
      : "",
  };
}

function serializeForDiff(form: NewsEditorFormState): string {
  return JSON.stringify({
    title: form.title,
    slug: form.slug,
    excerpt: form.excerpt,
    content: form.content,
    category: form.category,
    thumbnail_url: form.thumbnail_url,
    thumbnail_caption: form.thumbnail_caption,
    is_featured: form.is_featured,
    is_published: form.is_published,
    author_name: form.author_name,
    seo_title_en: form.seo_title_en,
    seo_description_en: form.seo_description_en,
    seo_keywords_text: form.seo_keywords_text,
  });
}

export function NewsEditorClient({
  initialArticle = null,
  defaultAuthor,
  canPublishDirectly = true,
  savedCategories = [],
}: {
  initialArticle?: NewsArticle | null;
  defaultAuthor: string;
  canPublishDirectly?: boolean;
  savedCategories?: string[];
}) {
  const router = useRouter();
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";

  const [isPending, startTransition] = useTransition();
  const [returningToList, setReturningToList] = useState(false);

  const [form, setForm] = useState<NewsEditorFormState>(() =>
    buildInitialForm(initialArticle, defaultAuthor)
  );
  const [editorSessionKey, setEditorSessionKey] = useState(0);
  const [manualCategoryMode, setManualCategoryMode] = useState(false);
  const [customAddedCategories, setCustomAddedCategories] = useState<string[]>([]);
  const customCategoryInputRef = useRef<HTMLInputElement | null>(null);

  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );
  const [pendingRecoveryDraft, setPendingRecoveryDraft] =
    useState<NewsEditorFormState | null>(null);

  const draftKey = `ncp_news_draft_v1_${initialArticle?.id ?? "new"}`;
  const baselineSig = useMemo(
    () => serializeForDiff(buildInitialForm(initialArticle, defaultAuthor)),
    [initialArticle, defaultAuthor]
  );
  const isDirty = useMemo(
    () => serializeForDiff(form) !== baselineSig,
    [form, baselineSig]
  );
  const allowUnloadRef = useRef(false);

  const categoryOptions = useMemo(() => {
    const merged = new Set<string>(NEWS_CATEGORIES);
    for (const c of savedCategories) {
      if (c?.trim()) merged.add(c.trim());
    }
    if (initialArticle?.category?.trim()) {
      merged.add(initialArticle.category.trim());
    }
    for (const c of customAddedCategories) {
      if (c?.trim()) merged.add(c.trim());
    }
    return Array.from(merged);
  }, [savedCategories, initialArticle, customAddedCategories]);

  // Check once on mount for an unsaved auto-saved draft in localStorage
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(draftKey);
        if (!raw) return;
        const parsed = JSON.parse(raw) as {
          form?: NewsEditorFormState;
          savedAt?: number;
        };
        if (!parsed?.form) return;
        const hasContent =
          Boolean(parsed.form.title?.trim()) ||
          stripHtmlToPlainText(parsed.form.content ?? "").length > 0;
        if (!hasContent) return;
        if (serializeForDiff(parsed.form) !== baselineSig) {
          setPendingRecoveryDraft(parsed.form);
        }
      } catch {
        // Ignore malformed local draft
      }
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draftKey, baselineSig]);

  // Debounced auto-save to localStorage while writing (never loses typed content)
  useEffect(() => {
    if (allowUnloadRef.current) return;
    const timer = window.setTimeout(() => {
      try {
        if (!isDirty) {
          window.localStorage.removeItem(draftKey);
          return;
        }
        window.localStorage.setItem(
          draftKey,
          JSON.stringify({ form, savedAt: Date.now() })
        );
      } catch {
        // Ignore storage quota errors
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [form, isDirty, draftKey]);

  // Guard accidental tab close when unsaved edits exist
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (allowUnloadRef.current || !isDirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const clearSavedDraft = () => {
    try {
      window.localStorage.removeItem(draftKey);
    } catch {}
    setPendingRecoveryDraft(null);
  };

  const restoreSavedDraft = () => {
    if (!pendingRecoveryDraft) return;
    setForm(pendingRecoveryDraft);
    setEditorSessionKey((k) => k + 1);
    setPendingRecoveryDraft(null);
    setFeedback({
      ok: true,
      msg: "পূর্বের অসংরক্ষিত খসড়া পুনরুদ্ধার করা হয়েছে।",
    });
  };

  const enterManualCategoryMode = () => {
    setManualCategoryMode(true);
    setForm((prev) => ({ ...prev, category: "" }));
    window.requestAnimationFrame(() => customCategoryInputRef.current?.focus());
  };

  const returnToPreviousTab = (fallbackHref = "/admin/news") => {
    allowUnloadRef.current = true;
    setReturningToList(true);

    let hasOpener = false;
    try {
      hasOpener = Boolean(window.opener && !window.opener.closed);
      if (hasOpener) {
        window.opener?.focus?.();
      }
    } catch {
      hasOpener = false;
    }

    if (hasOpener) {
      window.setTimeout(() => {
        try {
          window.close();
        } catch {}
      }, 140);
    }

    // Fallback when browser/PWA blocks window.close() or tab was opened directly
    window.setTimeout(() => {
      try {
        if (!window.closed) {
          router.replace(fallbackHref);
          router.refresh();
        }
      } catch {
        router.replace(fallbackHref);
      }
    }, 480);
  };

  const handleCancelOrBack = () => {
    if (
      isDirty &&
      !window.confirm(
        "অসংরক্ষিত পরিবর্তন রয়েছে। কি খসড়া বাদ দিয়ে সংবাদ তালিকায় ফিরতে চান?"
      )
    ) {
      return;
    }
    clearSavedDraft();
    returnToPreviousTab("/admin/news");
  };

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== "Enter") return;
    const target = e.target;
    if (target instanceof HTMLInputElement) {
      const type = (target.type || "text").toLowerCase();
      if (type !== "submit" && type !== "button") {
        // Prevent accidental submit when pressing Enter/Return on mobile or PC inputs
        e.preventDefault();
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCategory = form.category.trim();
    if (!cleanCategory) {
      setFeedback({
        ok: false,
        msg: "অনুগ্রহ করে সংবাদের বিভাগ (Category) লিখুন বা নির্বাচন করুন।",
      });
      return;
    }
    const hasBodyContent =
      stripHtmlToPlainText(form.content).length > 0 ||
      /<img\b/i.test(form.content);
    if (!hasBodyContent) {
      setFeedback({
        ok: false,
        msg: "অনুগ্রহ করে বিস্তারিত সংবাদের মূল অংশ লিখুন।",
      });
      return;
    }

    startTransition(async () => {
      const res = await upsertNewsAction({
        ...form,
        category: cleanCategory,
        seo_manual: true,
      });

      if (!res.success) {
        setFeedback({ ok: false, msg: res.message });
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      clearSavedDraft();
      setCustomAddedCategories((prev) =>
        prev.includes(cleanCategory) ? prev : [...prev, cleanCategory]
      );
      setManualCategoryMode(false);
      notifyPreviousTabNewsSaved(res.message);

      setFeedback({
        ok: true,
        msg: `${res.message} আগের ট্যাবে ফিরে যাচ্ছে...`,
      });
      returnToPreviousTab("/admin/news?saved=1");
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      {/* Dedicated Top Bar (No Modal Backdrop — Safe on Touch & Paste) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DBE7E1] bg-white px-4 py-3.5 shadow-2xs sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={handleCancelOrBack}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3 py-2 text-xs font-bold text-[#004D38] transition hover:bg-emerald-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{isEn ? "Back" : "ফিরে যান"}</span>
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold text-[#0D1B16] sm:text-xl">
              {form.id
                ? isEn
                  ? "Edit News Article"
                  : "সংবাদ সম্পাদনা করুন"
                : isEn
                  ? "Write New Article"
                  : "নতুন সংবাদ তৈরি করুন"}
            </h1>
            <p className="text-[11px] font-medium text-slate-500">
              {isDirty
                ? "অটো-ড্রাফট লোকালে সংরক্ষিত হচ্ছে — পেস্ট বা টাচে বক্স বন্ধ হবে না"
                : "সম্পূর্ণ পেজ এডিটর • সাবমিট করলে স্বয়ংক্রিয়ভাবে আগের ট্যাবে ফিরবে"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/news"
            className="hidden rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 sm:inline-flex"
          >
            সকল সংবাদ
          </Link>
          <button
            type="submit"
            form="news-dedicated-form"
            disabled={isPending || returningToList}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#004D38] disabled:opacity-60 sm:text-sm"
          >
            {isPending || returningToList ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>
              {returningToList
                ? "ফিরে যাচ্ছে..."
                : form.id
                  ? "আপডেট করুন"
                  : "সংরক্ষণ ও প্রকাশ"}
            </span>
          </button>
        </div>
      </div>

      {/* Auto-Saved Draft Recovery Banner */}
      {pendingRecoveryDraft && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-2xs sm:text-sm">
          <div className="font-semibold">
            এই সংবাদের একটি অসংরক্ষিত ড্রাফট সংরক্ষিত আছে। পুনরুদ্ধার করতে চান?
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={restoreSavedDraft}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-amber-600"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>পুনরুদ্ধার করুন</span>
            </button>
            <button
              type="button"
              onClick={clearSavedDraft}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>বাদ দিন</span>
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold sm:text-sm ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/30 bg-red-50 text-red-900"
          }`}
        >
          {feedback.ok && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Main Dedicated Full-Page Form */}
      <form
        id="news-dedicated-form"
        onSubmit={handleSubmit}
        onKeyDown={handleFormKeyDown}
        className="space-y-5 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:rounded-3xl sm:p-7"
      >
        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm">
            সংবাদের শিরোনাম <span className="text-[#E63946]">*</span>
          </label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="সংবাদের আকর্ষণীয় শিরোনাম লিখুন"
            className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2.5 text-sm font-semibold focus:border-[#006A4E] focus:outline-hidden sm:text-base"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#0D1B16] sm:text-sm">
                বিভাগ (Category) <span className="text-[#E63946]">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  if (manualCategoryMode) {
                    setManualCategoryMode(false);
                    setForm((prev) => ({
                      ...prev,
                      category: categoryOptions.includes(prev.category.trim())
                        ? prev.category.trim()
                        : (categoryOptions[0] ?? "বাকলিয়া সংবাদ"),
                    }));
                  } else {
                    enterManualCategoryMode();
                  }
                }}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-[#006A4E] transition hover:bg-emerald-100"
              >
                {manualCategoryMode ? "তালিকা থেকে বাছুন" : "+ নতুন বিভাগ লিখুন"}
              </button>
            </div>

            {manualCategoryMode ? (
              <div className="space-y-1">
                <input
                  ref={customCategoryInputRef}
                  type="text"
                  required
                  maxLength={60}
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  placeholder="নতুন বিভাগ লিখুন (যেমন: শিক্ষা, অর্থনীতি, জরুরি বিবৃতি)"
                  className="w-full rounded-xl border-2 border-[#006A4E]/45 bg-emerald-50/25 px-3.5 py-2.5 text-sm font-semibold focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
                />
                <p className="text-[11px] text-emerald-800">
                  সংবাদ সংরক্ষণের সাথে সাথেই এই বিভাগটি স্বয়ংক্রিয়ভাবে তালিকায় সেভ হয়ে যাবে।
                </p>
              </div>
            ) : (
              <select
                value={
                  categoryOptions.includes(form.category)
                    ? form.category
                    : "__manual__"
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "__manual__") {
                    enterManualCategoryMode();
                  } else {
                    setForm({ ...form, category: val });
                  }
                }}
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 text-sm font-semibold focus:border-[#006A4E] focus:outline-hidden"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__manual__">+ ম্যানুয়াল / নতুন বিভাগ লিখুন...</option>
              </select>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#0D1B16] sm:text-sm">
              প্রতিবেদক / লেখক
            </label>
            <input
              type="text"
              value={form.author_name}
              onChange={(e) =>
                setForm({ ...form, author_name: e.target.value })
              }
              className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:outline-hidden"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[#0D1B16] sm:text-sm">
            URL স্লাগ (ঐচ্ছিক, ইংরেজি ছোট হাতের অক্ষরে)
          </label>
          <input
            type="text"
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            placeholder="যেমন: bakalia-committee-meeting-2026 (খালি রাখলে স্বয়ংক্রিয়ভাবে পরিচ্ছন্ন URL হবে)"
            className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-xs font-mono focus:border-[#006A4E] focus:outline-hidden sm:text-sm"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            শেয়ার লিংক হবে:{" "}
            <span className="font-mono text-[#004D38]">
              /news/
              {form.slug.trim()
                ? form.slug
                    .trim()
                    .toLowerCase()
                    .replace(/[^a-z0-9-]+/g, "-")
                    .replace(/-+/g, "-")
                : "news-YYYYMMDD-xxxx"}
            </span>
          </p>
        </div>

        {/* Cover Image + Dedicated Image Title / Caption / Credit */}
        <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-[#FAFDFC] p-4">
          <ImageUploadField
            label="থাম্বনেইল / প্রচ্ছদ ছবি"
            folder="news"
            value={form.thumbnail_url}
            onChange={(url) => setForm((prev) => ({ ...prev, thumbnail_url: url }))}
          />

          <div className="space-y-1.5 border-t border-[#E3EDE8] pt-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="thumbnail-caption-input"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D1B16] sm:text-sm"
              >
                <Camera className="h-3.5 w-3.5 text-[#006A4E]" />
                <span>ছবির শিরোনাম / ক্যাপশন / সূত্র (ঐচ্ছিক)</span>
              </label>
              {form.thumbnail_caption && (
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, thumbnail_caption: "" }))
                  }
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 hover:text-[#C82834]"
                >
                  <X className="h-3 w-3" />
                  <span>মুছুন</span>
                </button>
              )}
            </div>

            <input
              id="thumbnail-caption-input"
              type="text"
              maxLength={180}
              value={form.thumbnail_caption}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  thumbnail_caption: e.target.value,
                }))
              }
              placeholder="যেমন: সংগৃহীত, ফাইল ছবি, নিজস্ব প্রতিবেদক অথবা ছবির বর্ণনা"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2 text-xs focus:border-[#006A4E] focus:outline-hidden sm:text-sm"
            />

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] font-semibold text-slate-500">
                দ্রুত সূত্র:
              </span>
              {THUMBNAIL_CAPTION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, thumbnail_caption: preset }))
                  }
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                    form.thumbnail_caption.trim() === preset
                      ? "border-[#006A4E] bg-[#006A4E] text-white"
                      : "border-[#D7E4DE] bg-white text-[#033F2D] hover:bg-emerald-50"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-[#0D1B16] sm:text-sm">
              সংক্ষিপ্ত সারমর্ম (Excerpt) <span className="text-[#E63946]">*</span>
            </label>
            <button
              type="button"
              onClick={() => {
                const plain = stripHtmlToPlainText(form.content)
                  .replace(/\s+/g, " ")
                  .trim();
                if (!plain) return;
                const snippet =
                  plain.length > 180
                    ? `${plain.slice(0, 177).trim()}...`
                    : plain;
                setForm((prev) => ({ ...prev, excerpt: snippet }));
              }}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-[#006A4E] transition hover:bg-emerald-100"
            >
              বিস্তারিত থেকে সারমর্ম নিন
            </button>
          </div>
          <textarea
            rows={2}
            required
            value={form.excerpt}
            onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
            placeholder="সংবাদ কার্ডে প্রদর্শিত সংক্ষিপ্ত বিবরণ..."
            className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm focus:border-[#006A4E] focus:outline-hidden"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm">
            বিস্তারিত সংবাদ <span className="text-[#E63946]">*</span>
          </label>
          <RichNewsEditor
            value={form.content}
            syncKey={`${form.id ?? "new"}-${editorSessionKey}`}
            previewTitle={form.title}
            previewExcerpt={form.excerpt}
            previewThumbnailUrl={form.thumbnail_url}
            previewThumbnailCaption={form.thumbnail_caption}
            onChange={(html) => setForm((prev) => ({ ...prev, content: html }))}
          />
        </div>

        {/* Manual Tags & English Summary / Global Reference (SEO) */}
        <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-[#F8FBFA] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#004D38] sm:text-sm">
              <Globe className="h-4 w-4 text-[#006A4E]" />
              <span>সংশ্লিষ্ট বিষয় ও English Summary (ম্যানুয়াল SEO)</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const titleWords = form.title
                    .replace(/[।,.:;!?'"()[\]{}—–-]+/g, " ")
                    .split(/\s+/)
                    .filter((w) => w.length >= 4)
                    .slice(0, 4);
                  const tags = Array.from(
                    new Set(
                      [form.category.trim(), ...titleWords].filter(Boolean)
                    )
                  );
                  setForm((prev) => ({
                    ...prev,
                    seo_keywords_text: tags.join(", "),
                  }));
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-[#006A4E] transition hover:bg-emerald-100"
              >
                <Tag className="h-3 w-3" />
                <span>শিরোনাম থেকে ট্যাগ নিন</span>
              </button>
              {(form.seo_title_en ||
                form.seo_description_en ||
                form.seo_keywords_text) && (
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      seo_title_en: "",
                      seo_description_en: "",
                      seo_keywords_text: "",
                    }))
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  সব মুছুন
                </button>
              )}
            </div>
          </div>

          {(form.seo_title_en.startsWith("NCP Bakalia News Update:") ||
            form.seo_description_en.startsWith(
              "Official news update from National Citizen Party"
            )) && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
              পূর্বের অটো-জেনারেটেড কমন লেখা দেখা যাচ্ছে — চাইলে নিজস্ব ইংরেজি সারসংক্ষেপ লিখুন অথবা &ldquo;সব মুছুন&rdquo; ক্লিক করে খালি রাখুন।
            </p>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-[#0D1B16]">
              সংশ্লিষ্ট বিষয় / ট্যাগ (কমা দিয়ে লিখুন)
            </label>
            <input
              type="text"
              value={form.seo_keywords_text}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  seo_keywords_text: e.target.value,
                }))
              }
              placeholder="যেমন: জাতীয় রাজনীতি, প্রত্যর্পণ চুক্তি, Bangladesh Foreign Policy"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2 text-xs focus:border-[#006A4E] focus:outline-hidden sm:text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0D1B16]">
                English Title (Global Reference)
              </label>
              <input
                type="text"
                value={form.seo_title_en}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    seo_title_en: e.target.value,
                  }))
                }
                placeholder="Concise English headline (ঐচ্ছিক)"
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2 text-xs focus:border-[#006A4E] focus:outline-hidden sm:text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#0D1B16]">
                English Summary (Meta Description)
              </label>
              <textarea
                rows={2}
                value={form.seo_description_en}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    seo_description_en: e.target.value,
                  }))
                }
                placeholder="Short English summary for global readers & SEO (ঐচ্ছিক)"
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2 text-xs focus:border-[#006A4E] focus:outline-hidden sm:text-sm"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F4F8F6] p-3.5">
          {canPublishDirectly ? (
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#0D1B16]">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) =>
                  setForm({ ...form, is_published: e.target.checked })
                }
                className="h-4 w-4 accent-[#006A4E]"
              />
              <span>ওয়েবসাইটে প্রকাশ করুন</span>
            </label>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-900">
              <Clock className="h-3.5 w-3.5" />
              সংরক্ষণ করলে সংবাদটি এডমিনের অনুমোদনের জন্য পাঠানো হবে
            </span>
          )}
          <span className="text-[11px] font-medium text-slate-500">
            সংরক্ষণের পর স্বয়ংক্রিয়ভাবে আগের ট্যাবে ফিরে যাবে
          </span>
        </div>

        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleCancelOrBack}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            বাতিল
          </button>
          <button
            type="submit"
            disabled={isPending || returningToList}
            className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-6 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#004D38] disabled:opacity-60"
          >
            {(isPending || returningToList) && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            <span>
              {returningToList
                ? "আগের ট্যাবে ফিরছে..."
                : form.id
                  ? "আপডেট করে ফিরে যান"
                  : "সংরক্ষণ করে ফিরে যান"}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
