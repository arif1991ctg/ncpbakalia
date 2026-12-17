import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getPublishedNews } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildPageMetadata } from "@/lib/seo/site";
import { PageBanner } from "@/components/layout/PageBanner";
import { NewsDirectoryClient } from "@/components/news/NewsDirectoryClient";
import {
  ErrorStateCard,
  SectionSkeleton,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

export async function generateMetadata(): Promise<Metadata> {
  const [newsRes, fallbackImg] = await Promise.all([
    getPublishedNews({ limit: 5 }),
    getActiveHeroOgImage(),
  ]);
  const latestImg = newsRes.data.find((n) => n.thumbnail_url)?.thumbnail_url || fallbackImg;
  return buildPageMetadata({
    title: "সংবাদ ও আপডেট",
    description:
      "জাতীয় রাজনীতি, এনসিপি সংবাদ, চট্টগ্রাম সংবাদ, বাকলিয়া সংবাদ ও সাংগঠনিক কার্যক্রমের সর্বশেষ খবর ও আপডেট।",
    path: "/news",
    image: latestImg,
    imageAlt: "এনসিপি বাকলিয়া থানা কমিটির সংবাদ ও আপডেট",
  });
}

async function NewsListContent() {
  const res = await getPublishedNews();

  if (!res.isConfigured) {
    return <SetupRequiredBanner context="রাজনৈতিক সংবাদ ও আপডেট" />;
  }
  if (res.error) {
    return <ErrorStateCard message={res.error} />;
  }

  return <NewsDirectoryClient articles={res.data} />;
}

export default function NewsPage() {
  return (
    <>
      <PageViewTracker pagePath="/news" pageTitle="সংবাদ ও আপডেট" />
      <PageBanner
        badge="রাজনৈতিক সংবাদ"
        title="সংবাদ ও আপডেট"
        subtitle="জাতীয় রাজনীতি, এনসিপি কেন্দ্রীয় সংবাদ, চট্টগ্রাম মহানগর ও বাকলিয়া থানার সর্বশেষ সাংগঠনিক আপডেট"
        breadcrumbLabel="সংবাদ ও আপডেট"
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <Suspense fallback={<SectionSkeleton cards={6} />}>
          <NewsListContent />
        </Suspense>
      </div>
    </>
  );
}
