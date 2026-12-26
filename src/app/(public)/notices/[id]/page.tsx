import React, { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, FileText, Paperclip } from "lucide-react";
import { getNoticeById } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { absoluteUrl, buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import { formatBengaliDate, getPriorityMeta } from "@/lib/utils/bengali";
import { isPdfAttachment } from "@/lib/utils/attachments";
import { ShareButtons } from "@/components/news/ShareButtons";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { BilingualSeoCard } from "@/components/seo/BilingualSeoCard";
import {
  ErrorStateCard,
  SectionSkeleton,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const fallbackImg = await getActiveHeroOgImage();
  try {
    const res = await getNoticeById(id);
    if (res.data) {
      const notice = res.data;
      const hasImage =
        Boolean(notice.attachment_url) && !isPdfAttachment(notice.attachment_url);
      const description =
        notice.summary?.trim() ||
        notice.content.slice(0, 160).replace(/\s+/g, " ").trim() ||
        "জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা কমিটির দাপ্তরিক নোটিশ।";
      return buildPageMetadata({
        title: notice.title,
        description,
        path: `/notices/${encodeURIComponent(notice.id)}`,
        image: hasImage ? notice.attachment_url : fallbackImg,
        imageAlt: notice.title,
        imageFit: hasImage ? "contain" : "cover",
        type: "article",
        publishedTime: notice.published_at || notice.created_at,
        keywords: notice.seo_keywords ?? undefined,
      });
    }
  } catch {
    // Fallback below
  }

  return buildPageMetadata({
    title: "দাপ্তরিক নোটিশ",
    description:
      "জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা কমিটির দাপ্তরিক নোটিশ বিস্তারিত।",
    path: `/notices/${encodeURIComponent(id)}`,
    image: fallbackImg,
  });
}

async function NoticeDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const res = await getNoticeById(id);

  if (!res.isConfigured) {
    return <SetupRequiredBanner context="দাপ্তরিক নোটিশ" />;
  }
  if (res.error) {
    return <ErrorStateCard message={res.error} />;
  }
  const notice = res.data;
  if (!notice) {
    notFound();
  }

  const pMeta = getPriorityMeta(notice.priority);
  const attachmentUrl = notice.attachment_url;
  const isPdf = isPdfAttachment(attachmentUrl);
  const pdfViewerUrl =
    attachmentUrl && isPdf
      ? `${attachmentUrl.split("#")[0]}#toolbar=0&navpanes=0`
      : null;

  const pageUrl = absoluteUrl(`/notices/${encodeURIComponent(notice.id)}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "নোটিশ বোর্ড", item: absoluteUrl("/notices") },
          { "@type": "ListItem", position: 3, name: notice.title, item: pageUrl },
        ],
      },
      {
        "@type": "Article",
        headline: notice.title,
        ...(notice.seo_title_en
          ? { alternativeHeadline: notice.seo_title_en }
          : {}),
        ...(notice.seo_description_en
          ? { abstract: notice.seo_description_en }
          : {}),
        ...(notice.seo_keywords?.length
          ? { keywords: notice.seo_keywords.join(", ") }
          : {}),
        url: pageUrl,
        datePublished: notice.published_at || notice.created_at,
        dateModified: notice.updated_at || notice.published_at || notice.created_at,
        inLanguage: ["bn-BD", "en"],
        publisher: {
          "@type": "Organization",
          name: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
        },
      },
    ],
  };

  return (
    <article className="mx-auto max-w-4xl space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <PageViewTracker
        pagePath={`/notices/${encodeURIComponent(notice.id)}`}
        pageTitle={notice.title}
      />

      <div>
        <Link
          href="/notices"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-1.5 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] hover:bg-[#006A4E] hover:text-white sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>সকল নোটিশে ফিরে যান</span>
        </Link>
      </div>

      <header className="space-y-4 rounded-3xl border border-[#DBE7E1] bg-white p-5 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${pMeta.badgeClass}`}>
            {pMeta.label}
          </span>
          <span className="rounded-full bg-[#006A4E]/10 px-3 py-0.5 text-xs font-semibold text-[#006A4E]">
            {notice.category}
          </span>
          {notice.notice_number && (
            <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-700">
              স্মারক নং: {notice.notice_number}
            </span>
          )}
        </div>

        <h1 className="text-2xl font-bold leading-snug text-[#0D1B16] sm:text-3xl">
          {notice.title}
        </h1>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:text-sm">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-[#006A4E]" />
            <span>
              প্রকাশিত:{" "}
              {formatBengaliDate(notice.published_at, { includeWeekday: true })}
            </span>
          </span>

          <ShareButtons title={notice.title} />
        </div>
      </header>

      {notice.content && (
        <div className="whitespace-pre-line rounded-3xl border border-[#DBE7E1] bg-white p-5 text-base leading-[1.85] text-[#1A2823] shadow-xs sm:p-8">
          {notice.content}
        </div>
      )}

      {/* View-only attachment (download options intentionally disabled) */}
      {attachmentUrl && (
        <div className="overflow-hidden rounded-3xl border border-[#DBE7E1] bg-[#F4F8F6]/70 shadow-xs">
          <div className="flex items-center gap-2 border-b border-[#DBE7E1] bg-white px-5 py-3.5 text-xs font-bold text-[#004D38] sm:text-sm">
            <Paperclip className="h-4 w-4 text-[#E63946]" />
            <span>
              {isPdf
                ? "সংযুক্ত দাপ্তরিক নথি (PDF — শুধুমাত্র প্রদর্শন)"
                : "সংযুক্ত দাপ্তরিক নোটিশ কপি (শুধুমাত্র প্রদর্শন)"}
            </span>
          </div>
          <div className="p-3 sm:p-5">
            {isPdf && pdfViewerUrl ? (
              <div className="space-y-3">
                <iframe
                  src={pdfViewerUrl}
                  title={`${notice.title} — দাপ্তরিক নথি`}
                  className="h-[68vh] w-full rounded-xl border border-[#DBE7E1] bg-white"
                />
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#006A4E]" />
                  <span>এই দাপ্তরিক নোটিশটি শুধুমাত্র অনলাইনে দেখার জন্য প্রদর্শিত।</span>
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#DBE7E1] bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={attachmentUrl}
                  alt={`${notice.title} — সংযুক্ত দাপ্তরিক নোটিশ`}
                  draggable={false}
                  className="mx-auto max-h-[80vh] w-full select-none object-contain"
                />
              </div>
            )}
          </div>
        </div>
      )}

      <BilingualSeoCard
        titleEn={notice.seo_title_en}
        descriptionEn={notice.seo_description_en}
        keywords={notice.seo_keywords}
      />

      {/* Contextual Internal Links */}
      <aside className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] px-4 py-3.5 text-xs sm:px-5 sm:text-sm">
        <span className="font-bold text-[#004D38]">প্রয়োজনীয় লিংক:</span>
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
        </div>
      </aside>
    </article>
  );
}

export default function NoticeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Suspense fallback={<SectionSkeleton cards={1} />}>
        <NoticeDetailContent params={params} />
      </Suspense>
    </div>
  );
}
