import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getPublishedNotices } from "@/lib/data/public-queries";
import { PageBanner } from "@/components/layout/PageBanner";
import { NoticesDirectoryClient } from "@/components/notices/NoticesDirectoryClient";
import {
  ErrorStateCard,
  SectionSkeleton,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

export const metadata: Metadata = {
  title: "নোটিশ বোর্ড",
  description:
    "জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা কমিটির দাপ্তরিক নোটিশ, সভার আহ্বান ও প্রেস বিজ্ঞপ্তি।",
};

async function NoticesContent({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const sp = await searchParams;
  const res = await getPublishedNotices();

  if (!res.isConfigured) {
    return <SetupRequiredBanner context="দাপ্তরিক নোটিশ বোর্ড" />;
  }
  if (res.error) {
    return <ErrorStateCard message={res.error} />;
  }

  return (
    <NoticesDirectoryClient
      notices={res.data}
      initialSelectedId={sp.id}
    />
  );
}

export default function NoticesPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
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
          <NoticesContent searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
