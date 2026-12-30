import React, { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Camera,
  Clock,
  Eye,
  User,
  Newspaper,
} from "lucide-react";
import { getNewsBySlug, getPublishedNews } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { absoluteUrl, buildOgImageUrl, buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import {
  estimateReadingTimeBn,
  formatBengaliDate,
  getCategoryStyle,
  toBengaliDigits,
} from "@/lib/utils/bengali";
import { SmartImage } from "@/components/ui/SmartImage";
import { ShareButtons } from "@/components/news/ShareButtons";
import { NewsCard } from "@/components/news/NewsCard";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { BilingualSeoCard } from "@/components/seo/BilingualSeoCard";
import { renderArticleContentToHtml } from "@/lib/news/rich-content";
import {
  ErrorStateCard,
  SectionSkeleton,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const fallbackImg = await getActiveHeroOgImage();
  try {
    const res = await getNewsBySlug(slug);
    if (res.data) {
      return buildPageMetadata({
        title: res.data.title,
        description: res.data.excerpt,
        path: `/news/${encodeURIComponent(res.data.slug)}`,
        image: res.data.thumbnail_url || fallbackImg,
        imageAlt: res.data.title,
        type: "article",
        publishedTime: res.data.published_at ?? res.data.created_at,
        keywords: res.data.seo_keywords ?? undefined,
      });
    }
  } catch {
    // Fallback metadata
  }

  return buildPageMetadata({
    title: "সংবাদ বিস্তারিত",
    description:
      "জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা কমিটির সংবাদ বিস্তারিত।",
    path: `/news/${encodeURIComponent(slug)}`,
    image: fallbackImg,
  });
}

async function NewsArticleDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const articleRes = await getNewsBySlug(slug);

  if (!articleRes.isConfigured) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <SetupRequiredBanner context="সংবাদ বিস্তারিত" />
      </div>
    );
  }

  if (articleRes.error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <ErrorStateCard message={articleRes.error} />
      </div>
    );
  }

  const article = articleRes.data;
  if (!article) {
    notFound();
  }

  const relatedRes = await getPublishedNews({
    category: article.category,
    limit: 4,
  });
  const related = relatedRes.data
    .filter((item) => item.id !== article.id)
    .slice(0, 3);

  const catStyle = getCategoryStyle(article.category);
  const safeArticleHtml = renderArticleContentToHtml(article.content);

  const articleUrl = absoluteUrl(`/news/${encodeURIComponent(article.slug)}`);
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "সংবাদ ও আপডেট", item: absoluteUrl("/news") },
          { "@type": "ListItem", position: 3, name: article.title, item: articleUrl },
        ],
      },
      {
        "@type": "NewsArticle",
        headline: article.title,
        ...(article.seo_title_en
          ? { alternativeHeadline: article.seo_title_en }
          : {}),
        description: article.excerpt,
        ...(article.seo_description_en
          ? { abstract: article.seo_description_en }
          : {}),
        articleSection: article.category,
        ...(article.seo_keywords?.length
          ? { keywords: article.seo_keywords.join(", ") }
          : {}),
        datePublished: article.published_at || article.created_at,
        dateModified: article.updated_at || article.published_at || article.created_at,
        url: articleUrl,
        mainEntityOfPage: articleUrl,
        inLanguage: ["bn-BD", "en"],
        image: [buildOgImageUrl(article.thumbnail_url)],
        author: {
          "@type": "Person",
          name: article.author_name,
        },
        publisher: {
          "@type": "Organization",
          name: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
          logo: {
            "@type": "ImageObject",
            url: absoluteUrl("/images/ncp-logo.png"),
          },
        },
      },
    ],
  };

  return (
    <article className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(articleJsonLd) }}
      />
      <PageViewTracker
        pagePath={`/news/${encodeURIComponent(article.slug)}`}
        pageTitle={article.title}
        newsId={article.id}
      />

      {/* Back Link */}
      <div className="mb-6">
        <Link
          href="/news"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-1.5 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] hover:bg-[#006A4E] hover:text-white sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>সকল সংবাদে ফিরে যান</span>
        </Link>
      </div>

      {/* 1. Article Headline */}
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/news?category=${encodeURIComponent(article.category)}`}
            className={`rounded-full border px-3 py-1 text-xs font-bold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
          >
            {article.category}
          </Link>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 sm:text-sm">
            <Calendar className="h-4 w-4 text-[#006A4E]" />
            {formatBengaliDate(article.published_at || article.created_at, {
              includeWeekday: true,
            })}
          </span>
        </div>

        <h1 className="text-2xl font-bold leading-snug text-[#0D1B16] sm:text-4xl">
          {article.title}
        </h1>
      </header>

      {/* 2. Featured Image */}
      {article.thumbnail_url ? (
        <figure className="mt-6">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-3xl border border-[#DBE7E1] bg-slate-100 shadow-sm">
            <SmartImage
              src={article.thumbnail_url}
              alt={
                article.thumbnail_caption
                  ? `${article.title} — ${article.thumbnail_caption}`
                  : article.title
              }
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 960px"
              className="object-cover"
            />
          </div>
          {article.thumbnail_caption && (
            <figcaption className="mt-2 flex items-center gap-1.5 px-1 text-xs font-medium text-slate-600 sm:text-[13px]">
              <Camera className="h-3.5 w-3.5 shrink-0 text-[#006A4E]" />
              <span>{article.thumbnail_caption}</span>
            </figcaption>
          )}
        </figure>
      ) : (
        <div className="ncp-civic-pattern mt-6 flex h-44 items-center justify-center rounded-3xl bg-gradient-to-r from-[#004D38] to-[#006A4E] text-white">
          <div className="flex items-center gap-3">
            <Newspaper className="h-8 w-8 opacity-80" />
            <span className="text-base font-bold">
              জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা সংবাদ
            </span>
          </div>
        </div>
      )}

      {/* 3. Meta & Copy/Share Actions (directly below image) */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-y border-slate-200 py-3.5 text-xs text-slate-600 sm:text-sm">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0D1B16]">
            <User className="h-4 w-4 text-[#006A4E]" />
            {article.author_name}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-[#006A4E]" />
            {estimateReadingTimeBn(article.content)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Eye className="h-4 w-4 text-[#006A4E]" />
            {toBengaliDigits(article.views_count)} বার পঠিত
          </span>
        </div>

        <ShareButtons title={article.title} />
      </div>

      {/* 4. Excerpt / Summary */}
      {article.excerpt && (
        <p className="mt-6 rounded-r-2xl border-l-4 border-[#006A4E] bg-[#F4F8F6] px-4 py-3.5 text-base font-medium leading-relaxed text-slate-700 sm:px-5 sm:text-lg">
          {article.excerpt}
        </p>
      )}

      {/* 5. Article Details Body */}
      <div
        className="ncp-article-content mt-7"
        dangerouslySetInnerHTML={{ __html: safeArticleHtml }}
      />

      {/* Bilingual Topic Tags & Global Reference */}
      <div className="mt-8">
        <BilingualSeoCard
          titleEn={article.seo_title_en}
          descriptionEn={article.seo_description_en}
          keywords={article.seo_keywords}
          linkBasePath="/news"
        />
      </div>

      {/* Contextual Internal Links */}
      <aside className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] px-4 py-3.5 text-xs sm:px-5 sm:text-sm">
        <span className="font-bold text-[#004D38]">
          এনসিপি বাকলিয়া থানা কমিটির আরও সেবা:
        </span>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/join"
            prefetch={false}
            className="rounded-lg bg-[#006A4E] px-3 py-1.5 font-semibold text-white transition hover:bg-[#004D38]"
          >
            Join NCP
          </Link>
          <Link
            href="/issues"
            prefetch={false}
            className="rounded-lg border border-[#DBE7E1] bg-white px-3 py-1.5 font-semibold text-[#004D38] transition hover:border-[#006A4E]"
          >
            নাগরিক সাহায্য ও সমস্যা
          </Link>
          <Link
            href="/emergency"
            prefetch={false}
            className="rounded-lg border border-[#DBE7E1] bg-white px-3 py-1.5 font-semibold text-[#004D38] transition hover:border-[#006A4E]"
          >
            জরুরি সেবা
          </Link>
          <Link
            href="/leaders"
            prefetch={false}
            className="rounded-lg border border-[#DBE7E1] bg-white px-3 py-1.5 font-semibold text-[#004D38] transition hover:border-[#006A4E]"
          >
            নেতৃবৃন্দ
          </Link>
        </div>
      </aside>

      {/* Related Articles */}
      {related.length > 0 && (
        <section className="mt-16 border-t border-[#DBE7E1] pt-10">
          <h2 className="mb-6 text-xl font-bold text-[#0D1B16] sm:text-2xl">
            সম্পর্কিত আরও সংবাদ
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <NewsCard key={item.id} article={item} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

export default function NewsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
          <SectionSkeleton cards={1} />
        </div>
      }
    >
      <NewsArticleDetail params={params} />
    </Suspense>
  );
}
