import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getCommitteeMembers } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildPageMetadata } from "@/lib/seo/site";
import { PageBanner } from "@/components/layout/PageBanner";
import { MembersDirectoryClient } from "@/components/members/MembersDirectoryClient";
import {
  ErrorStateCard,
  SectionSkeleton,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "নেতৃবৃন্দ",
    description:
      "জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা কমিটির দায়িত্বশীল নেতৃবৃন্দ ও সদস্যদের পূর্ণাঙ্গ পরিচিতি।",
    path: "/leaders",
    image: heroImg,
    imageAlt: "নেতৃবৃন্দ — এনসিপি বাকলিয়া থানা কমিটি",
  });
}

async function LeadersContent() {
  const res = await getCommitteeMembers();
  if (!res.isConfigured) {
    return <SetupRequiredBanner context="কমিটি নেতৃবৃন্দের তালিকা" />;
  }
  if (res.error) {
    return <ErrorStateCard message={res.error} />;
  }
  // Never expose personal leader phone numbers in public HTML/RSC payload
  const publicMembers = res.data.map((m) => ({ ...m, phone: null }));
  return <MembersDirectoryClient members={publicMembers} />;
}

export default function LeadersPage() {
  return (
    <>
      <PageViewTracker pagePath="/leaders" pageTitle="নেতৃবৃন্দ" />
      <PageBanner
        badge="বাকলিয়া থানা কমিটি"
        title="কমিটি নেতৃবৃন্দ ও সদস্যবৃন্দ"
        subtitle="পদবি অনুযায়ী বিন্যস্ত বাকলিয়া থানা কমিটির সম্মানিত নেতৃবৃন্দ ও সংগঠকদের তালিকা"
        breadcrumbLabel="নেতৃবৃন্দ"
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <Suspense fallback={<SectionSkeleton cards={8} />}>
          <LeadersContent />
        </Suspense>
      </div>
    </>
  );
}
