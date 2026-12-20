import React from "react";
import type { Metadata } from "next";
import { getPublishedNotices } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildBreadcrumbJsonLd } from "@/lib/seo/schema";
import { buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import { isPdfAttachment } from "@/lib/utils/attachments";
import { PageBanner } from "@/components/layout/PageBanner";
import { NoticesDirectoryClient } from "@/components/notices/NoticesDirectoryClient";
import {
  ErrorStateCard,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

export async function generateMetadata(): Promise<Metadata> {
  const [noticesRes, fallbackImg] = await Promise.all([
    getPublishedNotices({ limit: 5 }),
    getActiveHeroOgImage(),
  ]);
  const noticeWithImg = noticesRes.data.find(
    (n) => n.attachment_url && !isPdfAttachment(n.attachment_url)
  );
  return buildPageMetadata({
    title: "সাংগঠনিক নোটিশ বোর্ড",
    description:
      "এনসিপি বাকলিয়া থানা কমিটির সকল দাপ্তরিক নোটিশ, জরুরি ঘোষণা ও সাংগঠনিক বিজ্ঞপ্তির তালিকা।",
    path: "/notices",
    image: noticeWithImg?.attachment_url || fallbackImg,
    imageAlt: noticeWithImg?.title || "এনসিপি বাকলিয়া থানা কমিটির নোটিশ বোর্ড",
    imageFit: noticeWithImg ? "contain" : "cover",
    keywords: [
      "এনসিপি নোটিশ",
      "এনসিপি বাকলিয়া নোটিশ",
      "NCP Bakalia notices",
      "বাকলিয়া সাংগঠনিক বিজ্ঞপ্তি",
    ],
  });
}

async function NoticesContent() {
  const res = await getPublishedNotices();

  if (!res.isConfigured) {
    return <SetupRequiredBanner context="দাপ্তরিক নোটিশ বোর্ড" />;
  }
  if (res.error) {
    return <ErrorStateCard message={res.error} />;
  }

  return <NoticesDirectoryClient notices={res.data} />;
}

export default function NoticesPage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "হোম", path: "/" },
    { name: "নোটিশ বোর্ড", path: "/notices" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <PageViewTracker pagePath="/notices" pageTitle="নোটিশ বোর্ড" />
      <PageBanner
        badge="দাপ্তরিক বিজ্ঞপ্তি"
        title="নোটিশ বোর্ড"
        subtitle="বাকলিয়া থানা কমিটির জরুরি ঘোষণা, সাংগঠনিক নির্দেশনা, সভার বিজ্ঞপ্তি ও প্রেস রিলিজ"
        breadcrumbLabel="নোটিশ বোর্ড"
      />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-11 lg:px-8">
        <NoticesContent />
      </div>
    </>
  );
}
