import React from "react";
import type { Metadata } from "next";
import { getCommitteeMembers } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { absoluteUrl, buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import { PageBanner } from "@/components/layout/PageBanner";
import { MembersDirectoryClient } from "@/components/members/MembersDirectoryClient";
import {
  ErrorStateCard,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "নেতৃবৃন্দ",
    description:
      "আহ্বায়ক, সদস্য সচিব ও এনসিপি বাকলিয়া থানা কমিটির সকল দায়িত্বশীল নেতৃবৃন্দের পরিচিতি দেখুন।",
    path: "/leaders",
    image: heroImg,
    imageAlt: "নেতৃবৃন্দ — এনসিপি বাকলিয়া থানা কমিটি",
    keywords: [
      "এনসিপি বাকলিয়া নেতৃবৃন্দ",
      "NCP Bakalia leaders",
      "বাকলিয়া থানা কমিটি তালিকা",
      "চট্টগ্রাম এনসিপি নেতা",
    ],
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
  const pageUrl = absoluteUrl("/leaders");
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "নেতৃবৃন্দ", item: pageUrl },
        ],
      },
      {
        "@type": "ItemList",
        name: "এনসিপি বাকলিয়া থানা কমিটি নেতৃবৃন্দ",
        url: pageUrl,
        numberOfItems: publicMembers.length,
        itemListElement: publicMembers.map((m, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          item: {
            "@type": "Person",
            name: m.full_name,
            jobTitle: m.designation,
            ...(m.photo_url ? { image: m.photo_url } : {}),
            affiliation: {
              "@type": "Organization",
              name: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
            },
          },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <MembersDirectoryClient members={publicMembers} />
    </>
  );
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
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <LeadersContent />
      </div>
    </>
  );
}
