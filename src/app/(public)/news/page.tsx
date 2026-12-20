import React from "react";
import type { Metadata } from "next";
import { getPublishedNews } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildBreadcrumbJsonLd } from "@/lib/seo/schema";
import { buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import { PageBanner } from "@/components/layout/PageBanner";
import { NewsDirectoryClient } from "@/components/news/NewsDirectoryClient";
import {
  ErrorStateCard,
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
      "জাতীয় রাজনীতি, এনসিপি সংবাদ ও চট্টগ্রাম বাকলিয়া থানার সর্বশেষ সাংগঠনিক খবর ও প্রেস আপডেট পড়ুন।",
    path: "/news",
    image: latestImg,
    imageAlt: "এনসিপি বাকলিয়া থানা কমিটির সংবাদ ও আপডেট",
    keywords: [
      "এনসিপি সংবাদ",
      "NCP Bakalia news",
      "বাকলিয়া সংবাদ",
      "চট্টগ্রাম রাজনীতি খবর",
      "জাতীয় নাগরিক পার্টি খবর",
    ],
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
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "হোম", path: "/" },
    { name: "সংবাদ ও আপডেট", path: "/news" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <PageViewTracker pagePath="/news" pageTitle="সংবাদ ও আপডেট" />
      <PageBanner
        badge="রাজনৈতিক সংবাদ"
        title="সংবাদ ও আপডেট"
        subtitle="জাতীয় রাজনীতি, এনসিপি কেন্দ্রীয় সংবাদ, চট্টগ্রাম মহানগর ও বাকলিয়া থানার সর্বশেষ সাংগঠনিক আপডেট"
        breadcrumbLabel="সংবাদ ও আপডেট"
      />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <NewsListContent />
      </div>
    </>
  );
}
