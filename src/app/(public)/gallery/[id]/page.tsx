import React, { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Tag } from "lucide-react";
import { getGalleryImageById } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { absoluteUrl, buildOgImageUrl, buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import { formatBengaliDate } from "@/lib/utils/bengali";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";
import { ShareButtons } from "@/components/news/ShareButtons";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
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
    const res = await getGalleryImageById(id);
    if (res.data) {
      const img = res.data;
      return buildPageMetadata({
        title: img.title,
        description:
          img.caption?.trim() ||
          `${img.title} — জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা কমিটির ফটো গ্যালারি।`,
        path: `/gallery/${encodeURIComponent(img.id)}`,
        image: img.image_url,
        imageAlt: img.title,
        imageFit: "cover",
        type: "article",
        publishedTime: img.created_at,
      });
    }
  } catch {
    // Fallback below
  }

  return buildPageMetadata({
    title: "ফটো গ্যালারি",
    description: "এনসিপি বাকলিয়া থানা কমিটির আলোকচিত্র সংগ্রহ।",
    path: `/gallery/${encodeURIComponent(id)}`,
    image: fallbackImg,
  });
}

async function GalleryDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const res = await getGalleryImageById(id);

  if (!res.isConfigured) {
    return <SetupRequiredBanner context="ফটো গ্যালারি" />;
  }
  if (res.error) {
    return <ErrorStateCard message={res.error} />;
  }
  const img = res.data;
  if (!img) {
    notFound();
  }

  const imgUrl = absoluteUrl(`/gallery/${encodeURIComponent(img.id)}`);
  const galleryJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "ফটো গ্যালারি", item: absoluteUrl("/gallery") },
          { "@type": "ListItem", position: 3, name: img.title, item: imgUrl },
        ],
      },
      {
        "@type": "ImageObject",
        name: img.title,
        description: img.caption?.trim() || `${img.title} — এনসিপি বাকলিয়া থানা কমিটির ফটো গ্যালারি`,
        contentUrl: buildOgImageUrl(img.image_url),
        url: imgUrl,
        uploadDate: img.created_at,
        inLanguage: "bn-BD",
      },
    ],
  };

  return (
    <article className="mx-auto max-w-4xl space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(galleryJsonLd) }}
      />
      <PageViewTracker
        pagePath={`/gallery/${encodeURIComponent(img.id)}`}
        pageTitle={img.title}
      />

      <div>
        <Link
          href="/gallery"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-1.5 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] hover:bg-[#006A4E] hover:text-white sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>সম্পূর্ণ গ্যালারিতে ফিরে যান</span>
        </Link>
      </div>

      <div className="overflow-hidden rounded-3xl border border-[#DBE7E1] bg-white shadow-sm">
        <div className="bg-slate-950">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={optimizeCloudinaryUrl(img.image_url, 1400)}
            alt={img.title}
            className="mx-auto max-h-[75vh] w-full object-contain"
          />
        </div>

        <div className="space-y-4 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            {img.category && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#006A4E]/10 px-3 py-0.5 font-semibold text-[#006A4E]">
                <Tag className="h-3 w-3" />
                {img.category}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-[#006A4E]" />
              {formatBengaliDate(img.created_at, { includeWeekday: true })}
            </span>
          </div>

          <h1 className="text-xl font-bold leading-snug text-[#0D1B16] sm:text-2xl">
            {img.title}
          </h1>

          {img.caption && (
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              {img.caption}
            </p>
          )}

          <div className="border-t border-slate-100 pt-4">
            <ShareButtons title={img.title} />
          </div>
        </div>
      </div>
    </article>
  );
}

export default function GalleryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Suspense fallback={<SectionSkeleton cards={1} />}>
        <GalleryDetailContent params={params} />
      </Suspense>
    </div>
  );
}
