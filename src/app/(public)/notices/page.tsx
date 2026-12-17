import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getPublishedNotices } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildPageMetadata } from "@/lib/seo/site";
import { isPdfAttachment } from "@/lib/utils/attachments";
import { PageBanner } from "@/components/layout/PageBanner";
import { NoticesDirectoryClient } from "@/components/notices/NoticesDirectoryClient";
import {
  ErrorStateCard,
  SectionSkeleton,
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
    title: "নোটিশ বোর্ড",
    description:
      "জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা কমিটির দাপ্তরিক নোটিশ, সভার আহ্বান ও প্রেস বিজ্ঞপ্তি।",
    path: "/notices",
    image: noticeWithImg?.attachment_url || fallbackImg,
    imageAlt: noticeWithImg?.title || "এনসিপি বাকলিয়া থানা কমিটির নোটিশ বোর্ড",
    imageFit: noticeWithImg ? "contain" : "cover",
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
  return (
    <>
      <PageViewTracker pagePath="/notices" pageTitle="নোটিশ বোর্ড" />
      <PageBanner
        badge="দাপ্তরিক বিজ্ঞপ্তি"
        title="নোটিশ বোর্ড"
        subtitle="বাকলিয়া থানা কমিটির জরুরি ঘোষণা, সাংগঠনিক নির্দেশনা, সভার বিজ্ঞপ্তি ও প্রেস রিলিজ"
        breadcrumbLabel="নোটিশ বোর্ড"
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <Suspense fallback={<SectionSkeleton cards={4} />}>
          <NoticesContent />
        </Suspense>
      </div>
    </>
  );
}
