import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getPublicCitizenIssues } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildBreadcrumbJsonLd } from "@/lib/seo/schema";
import { buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import { WardLinksStrip } from "@/components/seo/WardLinksStrip";
import { PageBanner } from "@/components/layout/PageBanner";
import { IssuesBoardClient } from "@/components/issues/IssuesBoardClient";
import {
  ErrorStateCard,
  SectionSkeleton,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "নাগরিক সাহায্য ও সমস্যা",
    description:
      "ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫-এর নাগরিক সমস্যা জানান এবং সমাধানের সরাসরি অগ্রগতি দেখুন।",
    path: "/issues",
    image: heroImg,
    imageAlt: "নাগরিক সমস্যা ও সমাধান বোর্ড — এনসিপি বাকলিয়া থানা কমিটি",
    keywords: [
      "বাকলিয়া নাগরিক সমস্যা",
      "বাকলিয়া সাহায্য",
      "NCP Bakalia issues",
      "ওয়ার্ড ১৭ ১৮ ১৯ ৩৫ সমস্যা",
      "চট্টগ্রাম বাকলিয়া অভিযোগ",
    ],
  });
}

async function IssuesContent({
  searchParams,
}: {
  searchParams: Promise<{ report?: string }>;
}) {
  const [res, sp] = await Promise.all([getPublicCitizenIssues(), searchParams]);
  if (!res.isConfigured) {
    return <SetupRequiredBanner context="নাগরিক সমস্যা ও সমাধান বোর্ড" />;
  }
  if (res.error) {
    return <ErrorStateCard message={res.error} />;
  }
  return <IssuesBoardClient issues={res.data} defaultOpenReport={sp?.report === "1"} />;
}

export default function CitizenIssuesPage({
  searchParams,
}: {
  searchParams: Promise<{ report?: string }>;
}) {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "হোম", path: "/" },
    { name: "নাগরিক সাহায্য ও সমস্যা", path: "/issues" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <PageViewTracker pagePath="/issues" pageTitle="নাগরিক সমস্যা ও সমাধান বোর্ড" />
      <PageBanner
        badge="CIVIC ACTION • ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫"
        title="নাগরিক সমস্যা ও সমাধান বোর্ড"
        subtitle="এলাকার জলাবদ্ধতা, সড়ক, বর্জ্য, সড়কবাতি ও নিরাপত্তাজনিত সমস্যা জানান—আমরা সমাধানের উদ্যোগ নেব ও অগ্রগতি তুলে ধরব।"
        breadcrumbLabel="সমস্যা ও সমাধান"
      />
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <Suspense fallback={<SectionSkeleton cards={4} />}>
          <IssuesContent searchParams={searchParams} />
        </Suspense>
        <WardLinksStrip heading="আপনার ওয়ার্ডের তথ্য ও জরুরি সেবা" />
      </div>
    </>
  );
}
