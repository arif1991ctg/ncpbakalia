import React, { Suspense } from "react";
import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { MembershipTrackClient } from "@/components/membership/MembershipTrackClient";
import { buildBreadcrumbJsonLd } from "@/lib/seo/schema";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildPageMetadata, safeJsonLd } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "আবেদন ট্র্যাক করুন — Join NCP",
    description:
      "আপনার এনসিপি সদস্যপদ আবেদনের বর্তমান অবস্থা আবেদন আইডি এবং নিবন্ধিত মোবাইল নম্বরের মাধ্যমে যাচাই করুন।",
    path: "/join/track",
    image: heroImg,
    imageAlt: "আবেদন ট্র্যাকিং — এনসিপি বাকলিয়া থানা কমিটি",
  });
}

export default function JoinTrackPage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "হোম", path: "/" },
    { name: "Join NCP", path: "/join" },
    { name: "আবেদন ট্র্যাকিং", path: "/join/track" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <PageViewTracker
        pagePath="/join/track"
        pageTitle="সদস্য আবেদন ট্র্যাকিং | এনসিপি বাকলিয়া"
      />

      <PageBanner
        badge="APPLICATION TRACKER • আবেদন যাচাই"
        title="সদস্যপদ আবেদনের অবস্থা ট্র্যাক করুন"
        subtitle="আবেদন জমা দেওয়ার পর প্রাপ্ত আবেদন আইডি ও মোবাইল নম্বর দিয়ে আপনার আবেদনের সর্বশেষ অগ্রগতি জানুন।"
        breadcrumbLabel="আবেদন ট্র্যাকিং"
      />

      <section className="bg-[#F4F8F6] py-8 sm:py-12">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <div className="mx-auto max-w-2xl rounded-3xl border border-[#DBE7E1] bg-white p-8 text-center text-sm text-slate-500">
                ট্র্যাকিং প্যানেল লোড হচ্ছে...
              </div>
            }
          >
            <MembershipTrackClient />
          </Suspense>
        </div>
      </section>
    </>
  );
}
