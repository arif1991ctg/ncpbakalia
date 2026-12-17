import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getPublishedPrograms } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildPageMetadata } from "@/lib/seo/site";
import { PageBanner } from "@/components/layout/PageBanner";
import { ProgramsDirectoryClient } from "@/components/programs/ProgramsDirectoryClient";
import {
  ErrorStateCard,
  SectionSkeleton,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

export async function generateMetadata(): Promise<Metadata> {
  const [programsRes, fallbackImg] = await Promise.all([
    getPublishedPrograms({ limit: 5 }),
    getActiveHeroOgImage(),
  ]);
  const latestImg = programsRes.data.find((p) => p.image_url)?.image_url || fallbackImg;
  return buildPageMetadata({
    title: "কর্মসূচি",
    description:
      "জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা কমিটির আসন্ন, চলমান ও সম্পন্ন রাজনৈতিক ও জনসেবামূলক কর্মসূচি।",
    path: "/programs",
    image: latestImg,
    imageAlt: "এনসিপি বাকলিয়া থানা কমিটির সাংগঠনিক কর্মসূচি",
  });
}

async function ProgramsContent() {
  const res = await getPublishedPrograms();
  if (!res.isConfigured) {
    return <SetupRequiredBanner context="সাংগঠনিক কর্মসূচি" />;
  }
  if (res.error) {
    return <ErrorStateCard message={res.error} />;
  }
  return <ProgramsDirectoryClient programs={res.data} />;
}

export default function ProgramsPage() {
  return (
    <>
      <PageViewTracker pagePath="/programs" pageTitle="কর্মসূচি" />
      <PageBanner
        badge="মাঠ পর্যায়ের কার্যক্রম"
        title="কর্মসূচি"
        subtitle="বাকলিয়া থানা পর্যায়ে জনসংযোগ, সভা, সমাবেশ, নাগরিক সংলাপ এবং সামাজিক কর্মসূচির সূচি"
        breadcrumbLabel="কর্মসূচি"
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <Suspense fallback={<SectionSkeleton cards={4} />}>
          <ProgramsContent />
        </Suspense>
      </div>
    </>
  );
}
