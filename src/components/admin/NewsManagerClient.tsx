"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Star,
  Search,
  ExternalLink,
  Loader2,
  CheckCircle2,
  Clock,
  Sparkles,
  BellRing,
  Check,
  Newspaper,
} from "lucide-react";
import type { NewsArticle } from "@/types/database";
import {
  deleteNewsAction,
  reviewPendingContentAction,
  toggleNewsFeaturedAction,
  toggleNewsPublishAction,
} from "@/app/actions/admin";
import {
  PhotocardGeneratorModal,
  type PhotocardPayload,
} from "@/components/admin/PhotocardGeneratorModal";
import {
  SendToTickerButton,
  useActiveTickerUrls,
} from "@/components/admin/SendToTickerButton";
import {
  NEWS_TAB_SYNC_CHANNEL,
  NEWS_TAB_SYNC_PING_KEY,
  openSameOriginEditorTab,
  type NewsTabSyncMessage,
} from "@/lib/news/editor-sync";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

export function NewsManagerClient({
  articles,
  canPublishDirectly = true,
  activeTickerUrls = [],
}: {
  articles: NewsArticle[];
  canPublishDirectly?: boolean;
  activeTickerUrls?: string[];
}) {
  const router = useRouter();
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? String(n) : toBengaliDigits(n));
  const [isPending, startTransition] = useTransition();
  const { isUrlInTicker, applyTickerOverride } =
    useActiveTickerUrls(activeTickerUrls);
  const [photocard, setPhotocard] = useState<PhotocardPayload | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );
  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState<
    "all" | "published" | "draft" | "featured"
  >("all");
  const [featuringBusyId, setFeaturingBusyId] = useState<string | null>(null);
  const lastSyncedTsRef = useRef<number>(0);

  // Receive live completion signal from the dedicated editor tab & refresh list cleanly
  useEffect(() => {
    const consumeSyncPayload = (payload: NewsTabSyncMessage | null) => {
      if (!payload || payload.type !== "news_saved") return;
      if (!Number.isFinite(payload.timestamp)) return;
      if (payload.timestamp <= lastSyncedTsRef.current) return;
      lastSyncedTsRef.current = payload.timestamp;
      try {
        window.localStorage.removeItem(NEWS_TAB_SYNC_PING_KEY);
      } catch {}
      setFeedback({
        ok: true,
        msg: payload.message || "সংবাদটি সফলভাবে সংরক্ষণ করা হয়েছে।",
      });
      router.refresh();
    };

    const readPendingPing = () => {
      try {
        const raw = window.localStorage.getItem(NEWS_TAB_SYNC_PING_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as NewsTabSyncMessage;
        consumeSyncPayload(parsed);
      } catch {
        // Ignore storage read failure
      }
    };

    const initialTimer = window.setTimeout(readPendingPing, 0);

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel(NEWS_TAB_SYNC_CHANNEL);
        channel.onmessage = (event) => {
          consumeSyncPayload(event.data as NewsTabSyncMessage);
        };
      }
    } catch {
      channel = null;
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === NEWS_TAB_SYNC_PING_KEY && e.newValue) {
        try {
          consumeSyncPayload(JSON.parse(e.newValue) as NewsTabSyncMessage);
        } catch {}
      }
    };

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        readPendingPing();
      }
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", readPendingPing);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);

    return () => {
      window.clearTimeout(initialTimer);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", readPendingPing);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      channel?.close();
    };
  }, [router]);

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

        <Link
          href="/admin/news/new"
          target="_blank"
          rel="opener"
          data-testid="btn-add-new-article"
          onClick={(e) => {
            if (openSameOriginEditorTab("/admin/news/new")) {
              e.preventDefault();
            }
          }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#004D38] active:scale-[0.99] sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          <span>{isEn ? "Add New Article" : "নতুন সংবাদ যোগ করুন"}</span>
        </Link>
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
            const editHref = `/admin/news/${encodeURIComponent(article.id)}/edit`;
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
                        alt={article.thumbnail_caption || article.title}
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

                    {/* Group 2: Photocard + Preview + Edit (New Tab) + Delete */}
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

                      <Link
                        href={editHref}
                        target="_blank"
                        rel="opener"
                        onClick={(e) => {
                          if (openSameOriginEditorTab(editHref)) {
                            e.preventDefault();
                          }
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#006A4E]/10 px-2.5 text-xs font-bold text-[#006A4E] transition hover:bg-[#006A4E] hover:text-white"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>সম্পাদনা</span>
                      </Link>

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

      <PhotocardGeneratorModal
        payload={photocard}
        onClose={() => setPhotocard(null)}
      />
    </div>
  );
}
