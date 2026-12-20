import React from "react";
import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { EmergencyDirectoryClient } from "@/components/emergency/EmergencyDirectoryClient";
import { buildFaqNode, EMERGENCY_FAQS } from "@/lib/seo/schema";
import { SeoFaqSection } from "@/components/seo/SeoFaqSection";
import { WardLinksStrip } from "@/components/seo/WardLinksStrip";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { absoluteUrl, buildPageMetadata, safeJsonLd } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "জরুরি সেবা ও হেল্পলাইন",
    description:
      "৯৯৯, বাকলিয়া থানা, স্বাস্থ্য বাতায়ন (১৬২৬৩), ফায়ার সার্ভিস (১০২), বিদ্যুৎ (১৬৯৯৯), গ্যাস ও সিটি কর্পোরেশন (১৬১০৪) নম্বর।",
    path: "/emergency",
    image: heroImg,
    imageAlt: "জরুরি সেবা ও হেল্পলাইন — এনসিপি বাকলিয়া থানা কমিটি",
    keywords: [
      "বাকলিয়া জরুরি সেবা",
      "Bakalia emergency number",
      "Bakalia police station number",
      "Chattogram emergency helpline",
      "চট্টগ্রাম সিটি কর্পোরেশন হেল্পলাইন ১৬১০৪",
      "বিদ্যুৎ হেল্পলাইন ১৬৯৯৯",
      "স্বাস্থ্য বাতায়ন ১৬২৬৩",
      "ফায়ার সার্ভিস চট্টগ্রাম",
      "কর্ণফুলী গ্যাস ১৬৫১২",
      "চট্টগ্রাম ওয়াসা ১৬১১৮",
    ],
  });
}

export default function EmergencyServicesPage() {
  const pageUrl = absoluteUrl("/emergency");
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "জরুরি সেবা", item: pageUrl },
        ],
      },
      {
        "@type": "WebPage",
        name: "জরুরি সেবা ও হেল্পলাইন — বাকলিয়া ও চট্টগ্রাম",
        url: pageUrl,
        description:
          "বাকলিয়া থানা ও চট্টগ্রামবাসীর জন্য জরুরি সেবা নম্বর: ৯৯৯, বাকলিয়া থানা (01320-052626), স্বাস্থ্য বাতায়ন (১৬২৬৩), ফায়ার সার্ভিস (১০২), বিদ্যুৎ (১৬৯৯৯), গ্যাস (১৬৫১২), ওয়াসা (১৬১১৮) ও সিটি কর্পোরেশন (১৬১০৪)।",
        inLanguage: "bn-BD",
      },
      buildFaqNode(EMERGENCY_FAQS),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <PageViewTracker pagePath="/emergency" pageTitle="জরুরি সেবা ও হেল্পলাইন" />
      <PageBanner
        badge="EMERGENCY HELPLINE • ২৪/৭ জরুরি সেবা"
        title="জরুরি সেবা ও হেল্পলাইন"
        subtitle="পুলিশ (৯৯৯), স্বাস্থ্য বাতায়ন ও অ্যাম্বুলেন্স (১৬২৬৩), ফায়ার সার্ভিস (১০২), বিদ্যুৎ (১৬৯৯৯), গ্যাস, ওয়াসা এবং সিটি কর্পোরেশনের (১৬১০৪) সরাসরি ১-ট্যাপ কল নম্বর।"
        breadcrumbLabel="জরুরি সেবা"
      />
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        <EmergencyDirectoryClient />
        <WardLinksStrip heading="বাকলিয়া থানার ওয়ার্ডভিত্তিক তথ্য ও সেবা" />
        <SeoFaqSection
          title="জরুরি হেল্পলাইন সংক্রান্ত সাধারণ জিজ্ঞাসা"
          items={EMERGENCY_FAQS}
        />
      </div>
    </>
  );
}
