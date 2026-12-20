import React from "react";
import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { MembershipFormClient } from "@/components/membership/MembershipFormClient";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildPageMetadata } from "@/lib/seo/site";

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
  return (
    <>
      <PageViewTracker pagePath="/join" pageTitle="Join NCP — সদস্যপদ আবেদন" />

      <PageBanner
        badge="JOIN NCP"
        title="সদস্যপদ আবেদন"
        subtitle="ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫ • বাকলিয়া থানা কমিটি"
        breadcrumbLabel="Join NCP"
      />

      <section className="bg-[#F5F9F7] py-5 sm:py-9">
        <div className="mx-auto max-w-4xl px-3.5 sm:px-6 lg:px-8">
          <MembershipFormClient />
        </div>
      </section>
    </>
  );
}
