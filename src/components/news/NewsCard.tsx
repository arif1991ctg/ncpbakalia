import React from "react";
import Link from "next/link";
import { Calendar, Eye, ArrowRight, Star, Newspaper } from "lucide-react";
import type { NewsArticle } from "@/types/database";
import {
  formatBengaliDate,
  getCategoryStyle,
  toBengaliDigits,
} from "@/lib/utils/bengali";
import { SmartImage } from "@/components/ui/SmartImage";

export function NewsCard({ article }: { article: NewsArticle }) {
  const catStyle = getCategoryStyle(article.category);
  const href = `/news/${encodeURIComponent(article.slug)}`;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs transition duration-300 hover:-translate-y-1 hover:border-[#006A4E]/40 hover:shadow-lg">
      <Link href={href} className="relative block aspect-[16/10] w-full overflow-hidden bg-[#004D38]/10">
        {article.thumbnail_url ? (
          <SmartImage
            src={article.thumbnail_url}
            alt={article.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="ncp-civic-pattern flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#006A4E] to-[#003829] text-white/85">
            <Newspaper className="h-10 w-10 opacity-75" />
            <span className="mt-2 text-xs font-semibold tracking-wide">
              এনসিপি বাকলিয়া সংবাদ
            </span>
          </div>
        )}
        {article.is_featured && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#E63946] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
            <Star className="h-3 w-3 fill-current" />
            বিশেষ সংবাদ
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
          >
            {article.category}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Calendar className="h-3.5 w-3.5 text-[#006A4E]" />
            {formatBengaliDate(article.published_at || article.created_at)}
          </span>
        </div>

        <h3 className="line-clamp-2 text-lg font-bold leading-snug text-[#0D1B16] transition group-hover:text-[#006A4E]">
          <Link href={href}>{article.title}</Link>
        </h3>

        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-slate-600">
          {article.excerpt}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Eye className="h-3.5 w-3.5" />
            {toBengaliDigits(article.views_count)} বার পঠিত
          </span>
          <Link
            href={href}
            className="inline-flex items-center gap-1 font-bold text-[#006A4E] transition group-hover:gap-2"
          >
            <span>বিস্তারিত পড়ুন</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function FeaturedNewsCard({ article }: { article: NewsArticle }) {
  const catStyle = getCategoryStyle(article.category);
  const href = `/news/${encodeURIComponent(article.slug)}`;

  return (
    <article className="group grid overflow-hidden rounded-3xl border border-[#DBE7E1] bg-white shadow-sm transition hover:border-[#006A4E]/40 hover:shadow-xl lg:grid-cols-12">
      {/* Mobile-first headline block: shown above image on mobile, hidden on desktop */}
      <div className="space-y-2 px-5 pt-5 pb-3 lg:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#C82834] px-2.5 py-0.5 text-[11px] font-bold text-white">
            <Star className="h-3 w-3 fill-current" />
            প্রধান সংবাদ
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
          >
            {article.category}
          </span>
        </div>
        <h3 className="text-lg font-extrabold leading-snug text-[#0D1B16] transition group-hover:text-[#006A4E] sm:text-xl">
          <Link href={href} prefetch={false}>
            {article.title}
          </Link>
        </h3>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
          <Calendar className="h-3 w-3 text-[#006A4E]" />
          {formatBengaliDate(article.published_at || article.created_at)}
        </span>
      </div>

      <Link
        href={href}
        prefetch={false}
        className="relative block aspect-[16/10] w-full overflow-hidden bg-[#004D38]/10 lg:col-span-6 lg:aspect-auto lg:min-h-[290px]"
      >
        {article.thumbnail_url ? (
          <SmartImage
            src={article.thumbnail_url}
            alt={article.title}
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="ncp-civic-pattern flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#006A4E] to-[#003325] text-white">
            <Newspaper className="h-14 w-14 opacity-80" />
            <span className="mt-3 text-sm font-semibold">
              জাতীয় নাগরিক পার্টি (এনসিপি)
            </span>
          </div>
        )}
        <span className="absolute left-4 top-4 hidden items-center gap-1.5 rounded-full bg-[#C82834] px-3 py-1 text-xs font-bold text-white shadow-md lg:inline-flex">
          <Star className="h-3.5 w-3.5 fill-current" />
          প্রধান সংবাদ
        </span>
      </Link>

      <div className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-6 lg:p-7">
        <div>
          <div className="mb-3 hidden flex-wrap items-center gap-2.5 lg:flex">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
            >
              {article.category}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-[#006A4E]" />
              {formatBengaliDate(article.published_at || article.created_at)}
            </span>
          </div>

          <h3 className="hidden text-xl font-bold leading-snug text-[#0D1B16] transition group-hover:text-[#006A4E] sm:text-2xl lg:block">
            <Link href={href} prefetch={false}>
              {article.title}
            </Link>
          </h3>

          <p className="line-clamp-3 text-sm leading-relaxed text-slate-600 lg:mt-3 lg:line-clamp-4 sm:text-base">
            {article.excerpt}
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
          <div className="text-xs text-slate-500">
            <span>লিখেছেন: </span>
            <span className="font-semibold text-slate-700">
              {article.author_name}
            </span>
          </div>
          <Link
            href={href}
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-xl bg-[#05513A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#033F2D] sm:text-sm"
          >
            <span>সম্পূর্ণ পড়ুন</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Mobile-first horizontal compact headline card for dense news portal feeds. */
export function CompactNewsCard({
  article,
  showCategory = true,
}: {
  article: NewsArticle;
  showCategory?: boolean;
}) {
  const catStyle = getCategoryStyle(article.category);
  const href = `/news/${encodeURIComponent(article.slug)}`;

  return (
    <Link
      href={href}
      prefetch={false}
      className="group flex items-center gap-3 rounded-2xl border border-[#DBE7E1] bg-white p-2.5 shadow-2xs transition active:scale-[0.99] hover:border-[#006A4E]/45 hover:shadow-sm sm:gap-3.5 sm:p-3"
    >
      <div className="relative h-[74px] w-24 shrink-0 overflow-hidden rounded-xl bg-[#004D38]/10 sm:h-20 sm:w-28">
        {article.thumbnail_url ? (
          <SmartImage
            src={article.thumbnail_url}
            alt={article.title}
            fill
            sizes="120px"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#006A4E] to-[#003829] text-white/80">
            <Newspaper className="h-6 w-6" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px]">
          {showCategory && (
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 font-bold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
            >
              {article.category}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Calendar className="h-3 w-3 text-[#006A4E]" />
            {formatBengaliDate(article.published_at || article.created_at)}
          </span>
        </div>

        <h3 className="line-clamp-2 text-[14px] font-bold leading-snug text-[#0D1B16] transition group-hover:text-[#006A4E] sm:text-[15px]">
          {article.title}
        </h3>
      </div>
    </Link>
  );
}
