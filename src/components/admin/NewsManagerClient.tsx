"use client";

import React, { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Star,
  Search,
  ExternalLink,
  X,
  Loader2,
  CheckCircle2,
  Clock,
  Sparkles,
  BellRing,
  Globe,
  Tag,
  Check,
  Newspaper,
} from "lucide-react";
import { NEWS_CATEGORIES, type NewsArticle, type NewsCategory } from "@/types/database";
import {
  deleteNewsAction,
  reviewPendingContentAction,
  toggleNewsFeaturedAction,
  toggleNewsPublishAction,
  upsertNewsAction,
} from "@/app/actions/admin";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { RichNewsEditor } from "@/components/admin/RichNewsEditor";
import { stripHtmlToPlainText } from "@/lib/news/rich-content";
import {
  PhotocardGeneratorModal,
  type PhotocardPayload,
} from "@/components/admin/PhotocardGeneratorModal";
import {
  SendToTickerButton,
  useActiveTickerUrls,
} from "@/components/admin/SendToTickerButton";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

interface NewsFormState {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: NewsCategory;
  thumbnail_url: string;
  is_featured: boolean;
  is_published: boolean;
  author_name: string;
  seo_title_en: string;
  seo_description_en: string;
  seo_keywords_text: string;
}

const EMPTY_FORM = (defaultAuthor: string): NewsFormState => ({
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  category: "বাকলিয়া সংবাদ",
  thumbnail_url: "",
  is_featured: false,
  is_published: true,
  author_name: defaultAuthor,
  seo_title_en: "",
  seo_description_en: "",
  seo_keywords_text: "",
});

export function NewsManagerClient({
  articles,
  defaultAuthor,
  canPublishDirectly = true,
  activeTickerUrls = [],
  savedCategories = [],
}: {
  articles: NewsArticle[];
  defaultAuthor: string;
  canPublishDirectly?: boolean;
  activeTickerUrls?: string[];
  savedCategories?: string[];
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? String(n) : toBengaliDigits(n));
  const [isPending, startTransition] = useTransition();
  const { isUrlInTicker, applyTickerOverride } =
    useActiveTickerUrls(activeTickerUrls);
  const [editingOpen, setEditingOpen] = useState(false);
  const [editorSessionKey, setEditorSessionKey] = useState(0);
  const [photocard, setPhotocard] = useState<PhotocardPayload | null>(null);
  const [form, setForm] = useState<NewsFormState>(() => EMPTY_FORM(defaultAuthor));
  const [customAddedCategories, setCustomAddedCategories] = useState<string[]>([]);
  const [manualCategoryMode, setManualCategoryMode] = useState(false);
  const customCategoryInputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );
  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState<
    "all" | "published" | "draft" | "featured"
  >("all");
  const [featuringBusyId, setFeaturingBusyId] = useState<string | null>(null);

  const serverFeaturedSig = useMemo(
    () => articles.map((a) => `${a.id}:${a.is_featured ? "1" : "0"}`).join("|"),
    [articles]
  );
  const serverFeaturedId = useMemo(
    () => articles.find((a) => a.is_featured)?.id ?? null,
    [articles]
  );
  const [featuredOverride, setFeaturedOverride] = useState<{
    sig: string;
    featuredId: string | null;
  } | null>(null);

  const activeFeaturedId =
    featuredOverride && featuredOverride.sig === serverFeaturedSig
      ? featuredOverride.featuredId
      : serverFeaturedId;

  const categoryOptions = useMemo(() => {
    const merged = new Set<string>(NEWS_CATEGORIES);
    for (const c of savedCategories) {
      if (c?.trim()) merged.add(c.trim());
    }
    for (const a of articles) {
      if (a.category?.trim()) merged.add(a.category.trim());
    }
    for (const c of customAddedCategories) {
      if (c?.trim()) merged.add(c.trim());
    }
    return Array.from(merged);
  }, [savedCategories, articles, customAddedCategories]);

  const enterManualCategoryMode = () => {
    setManualCategoryMode(true);
    setForm((prev) => ({ ...prev, category: "" }));
    window.requestAnimationFrame(() => customCategoryInputRef.current?.focus());
  };

  const openCreate = () => {
    setForm(EMPTY_FORM(defaultAuthor));
    setEditorSessionKey((k) => k + 1);
    setManualCategoryMode(false);
    setFeedback(null);
    setEditingOpen(true);
  };

  const openEdit = (article: NewsArticle) => {
    setForm({
      id: article.id,
      title: article.title,
      slug: article.slug,
      excerpt: article.excerpt,
      content: article.content,
      category: article.category,
      thumbnail_url: article.thumbnail_url ?? "",
      is_featured: article.is_featured,
      is_published: article.is_published,
      author_name: article.author_name,
      seo_title_en: article.seo_title_en ?? "",
      seo_description_en: article.seo_description_en ?? "",
      seo_keywords_text: Array.isArray(article.seo_keywords)
        ? article.seo_keywords.join(", ")
        : "",
    });
    setEditorSessionKey((k) => k + 1);
    setManualCategoryMode(false);
    setFeedback(null);
    setEditingOpen(true);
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
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        setCustomAddedCategories((prev) =>
          prev.includes(cleanCategory) ? prev : [...prev, cleanCategory]
        );
        setManualCategoryMode(false);
        setEditingOpen(false);
      }
    });
  };

  const handleToggleFeatured = (article: NewsArticle, currentlyFeatured: boolean) => {
    const nextFeatured = !currentlyFeatured;
    if (nextFeatured && !article.is_published) {
      setFeedback({
        ok: false,
        msg: "অপ্রকাশিত সংবাদকে প্রধান সংবাদ করা যাবে না — প্রথমে সংবাদটি প্রকাশ করুন।",
      });
      return;
    }

    setFeaturingBusyId(article.id);
    setFeaturedOverride({
      sig: serverFeaturedSig,
      featuredId: nextFeatured ? article.id : null,
    });

    startTransition(async () => {
      const res = await toggleNewsFeaturedAction(article.id, nextFeatured);
      setFeaturingBusyId(null);
      setFeedback({ ok: res.success, msg: res.message });
      if (!res.success) {
        setFeaturedOverride(null);
      } else {
        setFeaturedOverride({
          sig: serverFeaturedSig,
          featuredId: res.featuredId ?? null,
        });
      }
    });
  };

  const handleTogglePublish = (article: NewsArticle) => {
    startTransition(async () => {
      const res = await toggleNewsPublishAction(article.id, !article.is_published);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success && article.is_published && activeFeaturedId === article.id) {
        setFeaturedOverride({ sig: serverFeaturedSig, featuredId: null });
      }
    });
  };

  const handleDelete = (id: string) => {
    if (!window.confirm("আপনি কি নিশ্চিতভাবে এই সংবাদটি মুছে ফেলতে চান?")) return;
    startTransition(async () => {
      const res = await deleteNewsAction(id);
      setFeedback({ ok: res.success, msg: res.message });
    });
  };

  const publishedCount = useMemo(
    () => articles.filter((a) => a.is_published).length,
    [articles]
  );
  const draftCount = articles.length - publishedCount;

  const filtered = articles.filter((a) => {
    const isThisFeatured = activeFeaturedId === a.id;
    if (statusTab === "published" && !a.is_published) return false;
    if (statusTab === "draft" && a.is_published) return false;
    if (statusTab === "featured" && !isThisFeatured) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 className="text-xl font-extrabold text-[#0D1B16] sm:text-2xl">
            {isEn ? "News & Updates" : "সংবাদ ও আপডেট"}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
            {isEn
              ? `Total: ${fmt(articles.length)} • Published: ${fmt(publishedCount)}`
              : `মোট: ${fmt(articles.length)} টি • প্রকাশিত: ${fmt(publishedCount)} টি`}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#004D38] active:scale-[0.99] sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          <span>{isEn ? "Add New Article" : "নতুন সংবাদ যোগ করুন"}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-bold sm:text-sm ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/30 bg-red-50 text-red-900"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* Modern Search + Quick Filter Pills */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `সকল (${fmt(articles.length)})` },
              { id: "published", label: `প্রকাশিত (${fmt(publishedCount)})` },
              { id: "draft", label: `খসড়া (${fmt(draftCount)})` },
              { id: "featured", label: `★ প্রধান সংবাদ (${activeFeaturedId ? fmt(1) : fmt(0)})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTab(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                statusTab === tab.id
                  ? tab.id === "featured"
                    ? "bg-amber-500 text-white shadow-xs"
                    : "bg-[#006A4E] text-white shadow-xs"
                  : "border border-[#DBE7E1] bg-white text-slate-700 hover:bg-[#F4F8F6]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isEn
                ? "Search by headline or category..."
                : "শিরোনাম বা বিভাগ খুঁজুন..."
            }
            className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2 pl-10 pr-4 text-xs focus:border-[#006A4E] focus:outline-hidden sm:text-sm"
          />
        </div>
      </div>

      {/* Modern News Cards List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#DBE7E1] bg-white p-10 text-center text-sm text-slate-500">
            {isEn
              ? 'No news found. Click "Add New Article" above.'
              : "কোনো সংবাদ পাওয়া যায়নি। উপরে “নতুন সংবাদ যোগ করুন” বাটনে ক্লিক করুন।"}
          </div>
        ) : (
          filtered.map((article) => {
            const isFeaturedNow = activeFeaturedId === article.id;
            const isFeaturingThis = featuringBusyId === article.id;
            return (
              <article
                key={article.id}
                data-testid={`admin-news-card-${article.id}`}
                className={`overflow-hidden rounded-2xl border bg-white shadow-2xs transition ${
                  isFeaturedNow
                    ? "border-amber-300 ring-1 ring-amber-200/80"
                    : "border-[#DBE7E1] hover:border-[#006A4E]/35"
                }`}
              >
                <div className="flex flex-col gap-3.5 p-4 sm:p-5">
                  {/* Top Content Row */}
                  <div className="flex items-start gap-3.5">
                    {article.thumbnail_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={article.thumbnail_url}
                        alt={article.title}
                        className="hidden h-16 w-24 shrink-0 rounded-xl border border-slate-200 object-cover sm:block"
                      />
                    ) : (
                      <div className="hidden h-16 w-24 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#F4F8F6] text-[#006A4E]/45 sm:flex">
                        <Newspaper className="h-6 w-6" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 font-bold text-[#006A4E]">
                          {article.category}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            article.is_published
                              ? "bg-emerald-100 text-emerald-800"
                              : article.approval_status === "pending"
                                ? "bg-amber-100 text-amber-900"
                                : article.approval_status === "rejected"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {article.is_published
                            ? "প্রকাশিত"
                            : article.approval_status === "pending"
                              ? "অনুমোদনের অপেক্ষায়"
                              : article.approval_status === "rejected"
                                ? "প্রত্যাখ্যাত"
                                : "খসড়া"}
                        </span>

                        {isFeaturedNow && (
                          <span
                            data-testid={`featured-badge-${article.id}`}
                            className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-2.5 py-0.5 font-extrabold text-white shadow-2xs"
                          >
                            <Star className="h-3 w-3 fill-current" />
                            <span>প্রধান সংবাদ</span>
                          </span>
                        )}

                        {article.submitted_by_name && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                            <Clock className="h-2.5 w-2.5 text-slate-400" />
                            {article.submitted_by_name}
                          </span>
                        )}

                        <span className="ml-auto text-slate-500 tabular-nums">
                          {formatBengaliDate(article.published_at || article.created_at)}
                        </span>
                      </div>

                      <h3 className="line-clamp-2 text-sm font-extrabold leading-snug text-[#0D1B16] sm:text-base">
                        {article.title}
                      </h3>
                      <p className="line-clamp-1 text-xs text-slate-500">
                        {article.excerpt}
                      </p>
                    </div>
                  </div>

                  {/* Bottom Sleek Action Deck: Upload/Spotlight Options Left, Tools Right */}
                  <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                    {/* Group 1: Publish / Upload + Exclusive প্রধান সংবাদ Tick + Ticker + Push */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {canPublishDirectly && article.approval_status === "pending" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const res = await reviewPendingContentAction(
                                "news_articles",
                                article.id,
                                "approve"
                              );
                              setFeedback({ ok: res.success, msg: res.message });
                            })
                          }
                          className="inline-flex h-8 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow-2xs transition hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>অনুমোদন ও প্রকাশ</span>
                        </button>
                      )}

                      {canPublishDirectly && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleTogglePublish(article)}
                          className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                            article.is_published
                              ? "border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-[#C81E2B]"
                              : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white"
                          }`}
                        >
                          {article.is_published ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              <span>অপ্রকাশিত করুন</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              <span>প্রকাশ করুন</span>
                            </>
                          )}
                        </button>
                      )}

                      {/* 1-Click Exclusive প্রধান সংবাদ Tick Button Right Next to Upload / Publish */}
                      <button
                        type="button"
                        data-testid={`btn-feature-toggle-${article.id}`}
                        disabled={isPending || isFeaturingThis}
                        onClick={() =>
                          handleToggleFeatured(article, isFeaturedNow)
                        }
                        title={
                          isFeaturedNow
                            ? "প্রধান সংবাদের টিক তুলে নিতে ক্লিক করুন"
                            : "একটি সংবাদকে প্রধান সংবাদ করলে অন্যগুলো থেকে স্বয়ংক্রিয়ভাবে উঠে যাবে"
                        }
                        className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition active:scale-[0.98] disabled:opacity-60 ${
                          isFeaturedNow
                            ? "border-amber-500 bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs hover:from-amber-600 hover:to-orange-600"
                            : article.is_published
                              ? "border-amber-200 bg-amber-50/70 text-amber-900 hover:border-amber-400 hover:bg-amber-100"
                              : "border-slate-200 bg-slate-50 text-slate-400"
                        }`}
                      >
                        {isFeaturingThis ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : isFeaturedNow ? (
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        ) : (
                          <Star className="h-3.5 w-3.5" />
                        )}
                        <span>প্রধান সংবাদ</span>
                      </button>

                      {canPublishDirectly && (
                        <>
                          <SendToTickerButton
                            compact
                            title={article.title}
                            tag="সংবাদ"
                            linkUrl={`/news/${article.slug}`}
                            isPublished={article.is_published}
                            isActiveInTicker={isUrlInTicker(`/news/${article.slug}`)}
                            onFeedback={setFeedback}
                            onToggled={applyTickerOverride}
                          />
                          <Link
                            href={`/admin/push?tag=${encodeURIComponent("সংবাদ")}&title=${encodeURIComponent(article.title.slice(0, 90))}&body=${encodeURIComponent((article.excerpt || article.title).slice(0, 200))}&url=${encodeURIComponent(`/news/${article.slug}`)}`}
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50/80 px-2.5 text-xs font-bold text-[#C81E2B] transition hover:bg-rose-100"
                          >
                            <BellRing className="h-3.5 w-3.5" />
                            <span>Push</span>
                          </Link>
                        </>
                      )}
                    </div>

                    {/* Group 2: Photocard + Preview + Edit + Delete */}
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-50/90 p-1 ring-1 ring-slate-200/70">
                      <button
                        type="button"
                        onClick={() =>
                          setPhotocard({
                            badge: article.category,
                            title: article.title,
                            subtitle: article.excerpt,
                            dateText: formatBengaliDate(
                              article.published_at || article.created_at
                            ),
                            imageUrl: article.thumbnail_url,
                          })
                        }
                        className="inline-flex h-7 items-center gap-1 rounded-lg bg-amber-50 px-2.5 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>ফটোকার্ড</span>
                      </button>

                      {article.is_published && (
                        <Link
                          href={`/news/${encodeURIComponent(article.slug)}`}
                          target="_blank"
                          className="inline-flex h-7 items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-bold text-slate-700 ring-1 ring-slate-200/80 transition hover:text-[#006A4E]"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>দেখুন</span>
                        </Link>
                      )}

                      <button
                        type="button"
                        onClick={() => openEdit(article)}
                        className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#006A4E]/10 px-2.5 text-xs font-bold text-[#006A4E] transition hover:bg-[#006A4E] hover:text-white"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>সম্পাদনা</span>
                      </button>

                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDelete(article.id)}
                        className="inline-flex h-7 items-center gap-1 rounded-lg bg-red-50 px-2.5 text-xs font-bold text-[#E63946] transition hover:bg-[#E63946] hover:text-white"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>মুছুন</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Create / Edit Modal */}
      {editingOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 backdrop-blur-xs sm:p-4"
        >
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-8">
            <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-xl font-bold text-[#0D1B16]">
                {form.id ? "সংবাদ সম্পাদনা করুন" : "নতুন সংবাদ তৈরি করুন"}
              </h3>
              <button
                type="button"
                onClick={() => setEditingOpen(false)}
                className="rounded-lg bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0D1B16] sm:text-sm">
                  সংবাদের শিরোনাম <span className="text-[#E63946]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="সংবাদের আকর্ষণীয় শিরোনাম লিখুন"
                  className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:outline-hidden"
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
                    /news/{form.slug.trim() ? form.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-") : "news-YYYYMMDD-xxxx"}
                  </span>
                </p>
              </div>

              <ImageUploadField
                label="থাম্বনেইল ছবি"
                folder="news"
                value={form.thumbnail_url}
                onChange={(url) => setForm({ ...form, thumbnail_url: url })}
              />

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
                  প্রকাশিত সংবাদের তালিকায় ১ ক্লিকে &ldquo;প্রধান সংবাদ&rdquo; নির্বাচন করতে পারবেন
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#004D38] disabled:opacity-60"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PhotocardGeneratorModal
        payload={photocard}
        onClose={() => setPhotocard(null)}
      />
    </div>
  );
}
