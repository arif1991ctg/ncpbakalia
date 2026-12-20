import React from "react";
import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { VerifyPortalClient } from "@/components/verify/VerifyPortalClient";
import { buildBreadcrumbJsonLd } from "@/lib/seo/schema";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildPageMetadata, safeJsonLd } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "স্মার্ট QR ও কার্ড যাচাই",
    description:
      "QR কোড স্ক্যান বা কার্ড আইডি দিয়ে এনসিপি বাকলিয়ার সদস্য ও নেতৃবৃন্দের বৈধতা যাচাই করুন।",
    path: "/verify",
    image: heroImg,
    imageAlt: "স্মার্ট QR যাচাই — এনসিপি বাকলিয়া থানা কমিটি",
    keywords: [
      "NCP card verify",
      "এনসিপি কার্ড যাচাই",
      "NCP Bakalia QR verification",
      "আইডি কার্ড যাচাই",
    ],
  });
}

export default function VerifyPortalPage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "হোম", path: "/" },
    { name: "কার্ড যাচাই", path: "/verify" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <PageViewTracker pagePath="/verify" pageTitle="স্মার্ট QR ও কার্ড যাচাই" />
      <PageBanner
        badge="QR VERIFICATION • সত্যতা যাচাই"
        title="ডিজিটাল কার্ড ও সদস্য যাচাই"
        subtitle="আইডি কার্ড বা ভিজিটিং কার্ডের QR কোড স্ক্যান করে অথবা কার্ড আইডি লিখে এনসিপি বাকলিয়ার সদস্য ও নেতৃবৃন্দের বৈধতা যাচাই করুন।"
        breadcrumbLabel="কার্ড যাচাই"
      />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <VerifyPortalClient />
      </div>
    </>
  );
}
