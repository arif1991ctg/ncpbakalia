import React from "react";
import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { MembershipFormClient } from "@/components/membership/MembershipFormClient";
import { buildFaqNode, JOIN_FAQS } from "@/lib/seo/schema";
import { SeoFaqSection } from "@/components/seo/SeoFaqSection";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { absoluteUrl, buildPageMetadata, safeJsonLd } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "Join NCP — সদস্য হোন",
    description:
      "অনলাইনে এনসিপি বাকলিয়া থানা কমিটির (ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫) সদস্যপদের আবেদন করুন।",
    path: "/join",
    image: heroImg,
    imageAlt: "Join NCP — এনসিপি বাকলিয়া থানা কমিটি সদস্যপদ আবেদন",
    keywords: [
      "Join NCP",
      "Join NCP Bakalia",
      "এনসিপি সদস্যপদ",
      "এনসিপি বাকলিয়া সদস্য আবেদন",
      "NCP membership Bangladesh",
    ],
  });
}

export default function JoinNcpPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "Join NCP", item: absoluteUrl("/join") },
        ],
      },
      buildFaqNode(JOIN_FAQS),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <PageViewTracker pagePath="/join" pageTitle="Join NCP — সদস্যপদ আবেদন" />

      <PageBanner
        badge="JOIN NCP"
        title="সদস্যপদ আবেদন"
        subtitle="ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫ • বাকলিয়া থানা কমিটি"
        breadcrumbLabel="Join NCP"
      />

      <section className="bg-[#F5F9F7] py-5 sm:py-9 print:bg-white print:py-0">
        <div className="mx-auto max-w-4xl space-y-6 px-3.5 sm:px-6 lg:px-8 print:max-w-none print:space-y-0 print:px-0">
          <MembershipFormClient />
          <SeoFaqSection
            title="সদস্যপদ সংক্রান্ত সাধারণ জিজ্ঞাসা"
            items={JOIN_FAQS}
          />
        </div>
      </section>
    </>
  );
}
