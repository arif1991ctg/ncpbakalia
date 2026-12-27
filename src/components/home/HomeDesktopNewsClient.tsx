"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Eye, Newspaper, Star } from "lucide-react";
import type { NewsArticle } from "@/types/database";
import {
  formatBengaliDate,
  getCategoryStyle,
  toBengaliDigits,
} from "@/lib/utils/bengali";
import { buildActiveCategoryGroups } from "@/lib/utils/news";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

function NewsCoverImage({
  src,
  alt,
  width,
  priority = false,
  compact = false,
}: {
  src: string | null | undefined;
  alt: string;
  width: number;
  priority?: boolean;
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const resolved = src?.trim() ? optimizeCloudinaryUrl(src, width) : "";

  if (!resolved || failed) {
    return (
      <div className="ncp-civic-pattern flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#05513A] to-[#022A1E] text-white/85">
        <Newspaper className={compact ? "h-5 w-5 opacity-80" : "h-10 w-10 opacity-80"} />
        {!compact && (
          <span className="mt-2 text-xs font-bold tracking-wide text-emerald-100">
            এনসিপি বাকলিয়া সংবাদ
          </span>
        )}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolved}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
    />
  );
}

export function HomeDesktopNewsClient({ articles }: { articles: NewsArticle[] }) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";

  const categoryGroups = useMemo(
    () => buildActiveCategoryGroups(articles),
    [articles]
  );

  const [activeTab, setActiveTab] = useState<string>("all");

  const activeItems = useMemo(() => {
    if (activeTab === "all") return articles;
    return articles.filter((a) => a.category === activeTab);
  }, [articles, activeTab]);

  if (articles.length === 0) return null;

  const leadArticle =
    (activeTab === "all"
      ? activeItems.find((item) => item.is_featured)
      : undefined) ?? activeItems[0]!;
  const remaining = activeItems.filter((item) => item.id !== leadArticle.id);
  const rightStack = remaining.slice(0, 4);
  const extraShelf = remaining.slice(4, 7);

  const showCategoryTabs = categoryGroups.length >= 2 && articles.length >= 4;
  const leadStyle = getCategoryStyle(leadArticle.category);
  const leadHref = `/news/${encodeURIComponent(leadArticle.slug)}`;

  return (
    <section
      aria-label={isEn ? "Latest News" : "সর্বশেষ সংবাদ"}
      className="bg-white py-8 xl:py-10"
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        {/* Single-Row Unified Editorial Header + Category Filter Pills */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#E5EFEA] pb-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#006A4E]/20 bg-[#006A4E]/8 px-3 py-1 text-xs font-bold text-[#006A4E]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E63946]" />
              {isEn ? "Newsroom" : "সংবাদ ও কার্যক্রম"}
            </span>
            <h2 className="text-2xl font-black tracking-tight text-[#0D1B16] xl:text-[26px]">
              {isEn ? "Latest News" : "সর্বশেষ সংবাদ"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {showCategoryTabs && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("all")}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                    activeTab === "all"
                      ? "bg-[#05513A] text-white shadow-xs"
                      : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#05513A]/45 hover:text-[#05513A]"
                  }`}
                >
                  {isEn ? "All" : "সর্বশেষ"}
                </button>
                {categoryGroups.slice(0, 5).map((group) => {
                  const active = activeTab === group.name;
                  return (
                    <button
                      key={group.name}
                      type="button"
                      onClick={() => setActiveTab(group.name)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? "bg-[#05513A] text-white shadow-xs"
                          : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#05513A]/45 hover:text-[#05513A]"
                      }`}
                    >
                      {group.name} ({toBengaliDigits(group.count)})
                    </button>
                  );
                })}
              </div>
            )}

            <Link
              href={
                activeTab !== "all"
                  ? `/news?category=${encodeURIComponent(activeTab)}`
                  : "/news"
              }
              prefetch={false}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#006A4E]/30 bg-[#F4F9F6] px-3.5 py-1.5 text-xs font-extrabold text-[#005B3F] transition hover:border-[#006A4E] hover:bg-[#006A4E] hover:text-white"
            >
              <span>{isEn ? "All News" : "সকল সংবাদ"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Balanced Editorial Grid */}
        {activeItems.length === 1 && (
          <article className="group grid overflow-hidden rounded-3xl border border-[#D4E3DC] bg-white shadow-xs transition hover:border-[#05513A]/45 hover:shadow-lg lg:grid-cols-12">
            <Link
              href={leadHref}
              prefetch={false}
              className="relative aspect-[16/10] w-full overflow-hidden bg-[#004D38]/10 lg:col-span-6 lg:aspect-auto lg:min-h-[300px]"
            >
              <NewsCoverImage
                key={leadArticle.thumbnail_url || leadArticle.id}
                src={leadArticle.thumbnail_url}
                alt={leadArticle.title}
                width={900}
                priority
              />
              <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-[#C82834] px-3 py-1 text-xs font-bold text-white shadow-md">
                <Star className="h-3.5 w-3.5 fill-current" />
                {isEn ? "Lead Story" : "প্রধান সংবাদ"}
              </span>
            </Link>

            <div className="flex flex-col justify-between p-7 lg:col-span-6">
              <div>
                <div className="mb-3 flex items-center gap-2.5">
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-bold ${leadStyle.bg} ${leadStyle.text} ${leadStyle.border}`}
                  >
                    {leadArticle.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-[#05513A]" />
                    {formatBengaliDate(leadArticle.published_at || leadArticle.created_at)}
                  </span>
                </div>
                <h3 className="text-2xl font-extrabold leading-snug text-[#0D1B16] transition group-hover:text-[#05513A]">
                  <Link href={leadHref} prefetch={false}>
                    {leadArticle.title}
                  </Link>
                </h3>
                <p className="mt-3 line-clamp-3 text-[15px] leading-relaxed text-slate-600">
                  {leadArticle.excerpt}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                <span className="font-semibold text-slate-500">
                  {leadArticle.author_name}
                </span>
                <Link
                  href={leadHref}
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#05513A] px-4 py-2 font-bold text-white transition hover:bg-[#033F2D]"
                >
                  <span>{isEn ? "Read Full Story" : "সম্পূর্ণ পড়ুন"}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </article>
        )}

        {activeItems.length === 2 && (
          <div className="grid grid-cols-2 gap-6">
            {activeItems.map((article) => {
              const style = getCategoryStyle(article.category);
              const href = `/news/${encodeURIComponent(article.slug)}`;
              return (
                <article
                  key={article.id}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-[#D4E3DC] bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-[#05513A]/45 hover:shadow-md"
                >
                  <Link
                    href={href}
                    prefetch={false}
                    className="relative aspect-[16/9] w-full overflow-hidden bg-[#004D38]/10"
                  >
                    <NewsCoverImage
                      key={article.thumbnail_url || article.id}
                      src={article.thumbnail_url}
                      alt={article.title}
                      width={720}
                    />
                  </Link>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-bold ${style.bg} ${style.text} ${style.border}`}
                      >
                        {article.category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Calendar className="h-3.5 w-3.5 text-[#05513A]" />
                        {formatBengaliDate(article.published_at || article.created_at)}
                      </span>
                    </div>
                    <h3 className="line-clamp-2 text-lg font-extrabold leading-snug text-[#0D1B16] transition group-hover:text-[#05513A]">
                      <Link href={href} prefetch={false}>
                        {article.title}
                      </Link>
                    </h3>
                    <p className="mt-2 line-clamp-2 flex-1 text-sm text-slate-600">
                      {article.excerpt}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {activeItems.length >= 3 && (
          <div className="space-y-5">
            <div className="grid grid-cols-12 items-stretch gap-5">
              {/* Left Lead Feature Story */}
              <div className="col-span-7 flex">
                <article className="group flex h-full w-full flex-col overflow-hidden rounded-3xl border border-[#D4E3DC] bg-white shadow-xs transition hover:border-[#05513A]/45 hover:shadow-lg">
                  <Link
                    href={leadHref}
                    prefetch={false}
                    className="relative aspect-[16/9] w-full overflow-hidden bg-[#004D38]/10"
                  >
                    <NewsCoverImage
                      key={leadArticle.thumbnail_url || leadArticle.id}
                      src={leadArticle.thumbnail_url}
                      alt={leadArticle.title}
                      width={960}
                      priority
                    />
                    {leadArticle.is_featured && (
                      <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-[#C82834] px-3 py-1 text-xs font-bold text-white shadow-md">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {isEn ? "Featured" : "বিশেষ সংবাদ"}
                      </span>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col p-6">
                    <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-bold ${leadStyle.bg} ${leadStyle.text} ${leadStyle.border}`}
                      >
                        {leadArticle.category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Calendar className="h-3.5 w-3.5 text-[#05513A]" />
                        {formatBengaliDate(
                          leadArticle.published_at || leadArticle.created_at
                        )}
                      </span>
                    </div>

                    <h3 className="line-clamp-2 text-[21px] font-black leading-[1.3] text-[#0D1B16] transition group-hover:text-[#05513A] xl:text-[23px]">
                      <Link href={leadHref} prefetch={false}>
                        {leadArticle.title}
                      </Link>
                    </h3>

                    <p className="mt-2.5 line-clamp-3 text-[14.5px] leading-relaxed text-slate-600">
                      {leadArticle.excerpt}
                    </p>

                    <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                        <Eye className="h-3.5 w-3.5 text-slate-400" />
                        {isEn
                          ? `${leadArticle.views_count} reads`
                          : `${toBengaliDigits(leadArticle.views_count)} বার পঠিত`}
                      </span>
                      <Link
                        href={leadHref}
                        prefetch={false}
                        className="inline-flex items-center gap-1.5 font-extrabold text-[#05513A] transition group-hover:gap-2"
                      >
                        <span>{isEn ? "Read more" : "বিস্তারিত পড়ুন"}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              </div>

              {/* Right Equal-Height Story Stack */}
              <div
                className={`col-span-5 flex flex-col gap-3 ${
                  rightStack.length >= 4 ? "justify-between" : "justify-start"
                }`}
              >
                {rightStack.map((item) => {
                  const style = getCategoryStyle(item.category);
                  const href = `/news/${encodeURIComponent(item.slug)}`;
                  return (
                    <Link
                      key={item.id}
                      href={href}
                      prefetch={false}
                      className={`group flex items-center gap-3.5 rounded-2xl border border-[#D4E3DC] bg-white p-3 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#05513A]/45 hover:bg-[#FAFDFB] hover:shadow-md ${
                        rightStack.length >= 4 ? "flex-1" : ""
                      }`}
                    >
                      <div className="relative h-[86px] w-[124px] shrink-0 overflow-hidden rounded-xl bg-[#004D38]/10">
                        <NewsCoverImage
                          key={item.thumbnail_url || item.id}
                          src={item.thumbnail_url}
                          alt={item.title}
                          width={320}
                          compact
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {activeTab === "all" && (
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 font-bold ${style.bg} ${style.text} ${style.border}`}
                            >
                              {item.category}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Calendar className="h-3 w-3 text-[#05513A]" />
                            {formatBengaliDate(item.published_at || item.created_at)}
                          </span>
                        </div>

                        <h3 className="line-clamp-2 text-[14.5px] font-extrabold leading-snug text-[#0D1B16] transition group-hover:text-[#05513A] xl:text-[15px]">
                          {item.title}
                        </h3>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            {extraShelf.length > 0 && (
              <div className="grid grid-cols-3 gap-4 border-t border-[#E8F1EC] pt-4">
                {extraShelf.map((item) => {
                  const style = getCategoryStyle(item.category);
                  const href = `/news/${encodeURIComponent(item.slug)}`;
                  return (
                    <Link
                      key={item.id}
                      href={href}
                      prefetch={false}
                      className="group flex items-center gap-3 rounded-2xl border border-[#DBE7E1] bg-[#FAFDFB] p-3 transition hover:border-[#05513A]/45 hover:bg-white hover:shadow-sm"
                    >
                      <div className="relative h-16 w-22 shrink-0 overflow-hidden rounded-xl bg-[#004D38]/10">
                        <NewsCoverImage
                          key={item.thumbnail_url || item.id}
                          src={item.thumbnail_url}
                          alt={item.title}
                          width={240}
                          compact
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.bg} ${style.text} ${style.border}`}
                        >
                          {item.category}
                        </span>
                        <h3 className="mt-1 line-clamp-2 text-xs font-extrabold leading-snug text-[#0D1B16] group-hover:text-[#05513A] xl:text-[13px]">
                          {item.title}
                        </h3>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
