import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getGalleryImages } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildPageMetadata } from "@/lib/seo/site";
import { PageBanner } from "@/components/layout/PageBanner";
import { GalleryDirectoryClient } from "@/components/gallery/GalleryDirectoryClient";
import {
  ErrorStateCard,
  SectionSkeleton,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

export async function generateMetadata(): Promise<Metadata> {
  const [galleryRes, fallbackImg] = await Promise.all([
    getGalleryImages({ limit: 3 }),
    getActiveHeroOgImage(),
  ]);
  const latest = galleryRes.data[0];
  return buildPageMetadata({
    title: "ফটো গ্যালারি",
    description:
      "জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা কমিটির সভা, সমাবেশ ও গণসংযোগের স্থিরচিত্র।",
    path: "/gallery",
    image: latest?.image_url || fallbackImg,
    imageAlt: latest?.title || "এনসিপি বাকলিয়া থানা কমিটির ফটো গ্যালারি",
  });
}

async function GalleryContent() {
  const res = await getGalleryImages();
  if (!res.isConfigured) {
    return <SetupRequiredBanner context="ফটো গ্যালারি" />;
  }
  if (res.error) {
    return <ErrorStateCard message={res.error} />;
  }
  return <GalleryDirectoryClient images={res.data} />;
}

export default function GalleryPage() {
  return (
    <>
      <PageViewTracker pagePath="/gallery" pageTitle="ফটো গ্যালারি" />
      <PageBanner
        badge="আলোকচিত্র সংগ্রহ"
        title="ফটো গ্যালারি"
        subtitle="বাকলিয়া থানা কমিটির বিভিন্ন জনসভা, কর্মী সম্মেলন ও জনসেবামূলক কার্যক্রমের স্থিরচিত্র"
        breadcrumbLabel="ফটো গ্যালারি"
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <Suspense fallback={<SectionSkeleton cards={6} />}>
          <GalleryContent />
        </Suspense>
      </div>
    </>
  );
}
