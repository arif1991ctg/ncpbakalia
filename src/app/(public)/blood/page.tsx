import React, { Suspense } from "react";
import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { BloodPortalClient } from "@/components/blood/BloodPortalClient";
import { WardLinksStrip } from "@/components/seo/WardLinksStrip";
import { SeoFaqSection } from "@/components/seo/SeoFaqSection";
import { getPublicBloodNetworkSummary } from "@/lib/data/blood-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildBreadcrumbJsonLd, buildFaqNode, type FaqItem } from "@/lib/seo/schema";
import { absoluteUrl, buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import { SectionSkeleton, SetupRequiredBanner } from "@/components/ui/StateBlocks";

const BLOOD_FAQS: FaqItem[] = [
  {
    question: "বাকলিয়া জরুরি রক্তদান নেটওয়ার্কে কীভাবে রক্তের আবেদন করব?",
    answer:
      "উপরে 'জরুরি রক্ত চাই' ফর্মে রোগীর রক্তের গ্রুপ, হাসপাতালের নাম, ওয়ার্ড ও যোগাযোগ নম্বর দিয়ে জমা দিলেই একটি ট্র্যাকিং আইডি পাবেন। সমন্বয়করা প্রস্তুত ডোনারদের সাথে দ্রুত যোগাযোগ করে দেবেন।",
  },
  {
    question: "রক্তদাতার মোবাইল নম্বর কি ওয়েবসাইটে প্রকাশ করা হয়?",
    answer:
      "না। রক্তদাতাদের ব্যক্তিগত মোবাইল নম্বর পাবলিক ওয়েবসাইটে কখনোই দেখানো হয় না। শুধুমাত্র অনুমোদিত সমন্বয়করা জরুরি প্রয়োজনে ডোনারের সাথে যোগাযোগ করেন।",
  },
  {
    question: "এনসিপি সদস্য আবেদন ফর্ম (/join) থেকে কি রক্তদাতা হওয়া যায়?",
    answer:
      "হ্যাঁ। 'Join NCP' সদস্যপদ আবেদনের সময় আপনার রক্তের গ্রুপ নির্বাচন করে 'জরুরি রক্তদান নেটওয়ার্কে যুক্ত হতে চাই' ঘরে টিক দিলেই আবেদন অনুমোদনের পর আপনি স্বয়ংক্রিয়ভাবে এই নেটওয়ার্কে যুক্ত হবেন।",
  },
  {
    question: "একবার রক্ত দেওয়ার কত দিন পর পুনরায় রক্ত দেওয়া যায়?",
    answer:
      "সাধারণ স্বাস্থ্যবিধি অনুযায়ী একবার রক্তদানের পর ৯০ দিন (প্রায় ৩ মাস) বিরতি থাকা নিরাপদ। আমাদের সিস্টেম স্বয়ংক্রিয়ভাবে ৯০ দিনের বিশ্রামকাল হিসাব রাখে।",
  },
];

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "জরুরি রক্তদান ও ডোনার নেটওয়ার্ক",
    description:
      "বাকলিয়া থানা (ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫) এবং চট্টগ্রামের জরুরি রক্তের আবেদন, স্বেচ্ছাসেবী ডোনার নিবন্ধন ও ২৪/৭ ব্লাড ব্যাংক হটলাইন।",
    path: "/blood",
    image: heroImg,
    imageAlt: "জরুরি রক্তদান ও ডোনার নেটওয়ার্ক — এনসিপি বাকলিয়া থানা কমিটি",
    keywords: [
      "বাকলিয়া রক্তদান",
      "চট্টগ্রাম ব্লাড ডোনার",
      "Bakalia blood donor network",
      "Chattogram emergency blood",
      "NCP Bakalia blood bank",
      "সন্ধানী চট্টগ্রাম",
      "রেড ক্রিসেন্ট চট্টগ্রাম রক্ত কেন্দ্র",
    ],
  });
}

async function BloodPortalContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; group?: string }>;
}) {
  const [res, sp] = await Promise.all([
    getPublicBloodNetworkSummary(),
    searchParams,
  ]);

  if (!res.isConfigured) {
    return <SetupRequiredBanner context="জরুরি রক্তদান ও ডোনার নেটওয়ার্ক" />;
  }

  const initialTab =
    sp?.tab === "donate" || sp?.tab === "banks" ? sp.tab : "request";

  return (
    <BloodPortalClient
      summary={res.data}
      initialTab={initialTab}
      initialBloodGroup={sp?.group ?? ""}
    />
  );
}

export default function BloodNetworkPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; group?: string }>;
}) {
  const pageUrl = absoluteUrl("/blood");
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbJsonLd([
        { name: "হোম", path: "/" },
        { name: "জরুরি রক্তদান নেটওয়ার্ক", path: "/blood" },
      ]),
      {
        "@type": "WebPage",
        name: "জরুরি রক্তদান ও ডোনার নেটওয়ার্ক — এনসিপি বাকলিয়া",
        url: pageUrl,
        description:
          "বাকলিয়া থানা এলাকার জরুরি রক্তের আবেদন, স্বেচ্ছাসেবী ডোনার নিবন্ধন ও চট্টগ্রাম ২৪/৭ ব্লাড ব্যাংক তালিকা।",
        inLanguage: "bn-BD",
      },
      buildFaqNode(BLOOD_FAQS),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <PageViewTracker
        pagePath="/blood"
        pageTitle="জরুরি রক্তদান ও ডোনার নেটওয়ার্ক"
      />
      <PageBanner
        badge="BLOOD DONOR NETWORK • জরুরি রক্তদান"
        title="জরুরি রক্তদান ও ডোনার নেটওয়ার্ক"
        subtitle="ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫-এর স্বেচ্ছাসেবী রক্তদাতা, গোপনীয় নম্বর সুরক্ষা, জরুরি রক্তের আবেদন এবং চট্টগ্রামের ২৪/৭ ব্লাড ব্যাংক।"
        breadcrumbLabel="রক্তদান নেটওয়ার্ক"
      />
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        <Suspense fallback={<SectionSkeleton cards={3} />}>
          <BloodPortalContent searchParams={searchParams} />
        </Suspense>
        <WardLinksStrip heading="বাকলিয়া থানার ওয়ার্ডভিত্তিক তথ্য ও সেবা" />
        <SeoFaqSection
          title="রক্তদান ও ডোনার নেটওয়ার্ক সংক্রান্ত সাধারণ জিজ্ঞাসা"
          items={BLOOD_FAQS}
        />
      </div>
    </>
  );
}
