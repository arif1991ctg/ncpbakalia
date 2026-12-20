import React from "react";
import type { Metadata } from "next";
import { getGalleryImages } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildBreadcrumbJsonLd } from "@/lib/seo/schema";
import { buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import { PageBanner } from "@/components/layout/PageBanner";
import { GalleryDirectoryClient } from "@/components/gallery/GalleryDirectoryClient";
import {
  ErrorStateCard,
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
      "এনসিপি বাকলিয়া থানা কমিটির জনসভা, কর্মী সম্মেলন ও জনসেবামূলক কার্যক্রমের স্থিরচিত্র দেখুন।",
    path: "/gallery",
    image: latest?.image_url || fallbackImg,
    imageAlt: latest?.title || "এনসিপি বাকলিয়া থানা কমিটির ফটো গ্যালারি",
    keywords: ["এনসিপি বাকলিয়া গ্যালারি", "NCP Bakalia photos", "চট্টগ্রাম এনসিপি ছবি"],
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
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "হোম", path: "/" },
    { name: "ফটো গ্যালারি", path: "/gallery" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <PageViewTracker pagePath="/gallery" pageTitle="ফটো গ্যালারি" />
      <PageBanner
        badge="আলোকচিত্র সংগ্রহ"
        title="ফটো গ্যালারি"
        subtitle="বাকলিয়া থানা কমিটির বিভিন্ন জনসভা, কর্মী সম্মেলন ও জনসেবামূলক কার্যক্রমের স্থিরচিত্র"
        breadcrumbLabel="ফটো গ্যালারি"
      />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <GalleryContent />
      </div>
    </>
  );
}
