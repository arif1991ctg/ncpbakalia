import React, { Suspense } from "react";
import type { Metadata } from "next";
import { BarChart3 } from "lucide-react";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { VoterDemographicsClient } from "@/components/voters/VoterDemographicsClient";
import { getPublicVoterDemographics } from "@/lib/data/voter-demographics";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { absoluteUrl, buildPageMetadata, safeJsonLd } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "ভোটার পরিসংখ্যান — বাকলিয়া",
    description:
      "বাকলিয়া থানার ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫-এর মোট ভোটার, পুরুষ-নারী অনুপাত, বয়স বিন্যাস ও পেশাগত পরিসংখ্যান।",
    path: "/voters",
    image: heroImg,
    imageAlt: "বাকলিয়া ভোটার পরিসংখ্যান",
    keywords: [
      "বাকলিয়া ভোটার সংখ্যা",
      "ওয়ার্ড ১৭ ভোটার সংখ্যা",
      "ওয়ার্ড ১৮ ভোটার সংখ্যা",
      "ওয়ার্ড ১৯ ভোটার সংখ্যা",
      "ওয়ার্ড ৩৫ বক্সিরহাট ভোটার",
      "Bakalia voter statistics",
    ],
  });
}

function parseWardParam(raw?: string | string[]): number | null {
  const v = typeof raw === "string" ? Number(raw) : NaN;
  return v === 17 || v === 18 || v === 19 || v === 35 ? v : null;
}

async function VoterDashboardContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [data, sp] = await Promise.all([
    getPublicVoterDemographics(),
    searchParamsPromise,
  ]);

  if (!data) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center">
        <BarChart3 className="mx-auto h-7 w-7 text-amber-600" />
        <p className="mt-2 text-sm font-bold text-amber-950">
          তথ্য সাময়িকভাবে অনুপলব্ধ।
        </p>
      </div>
    );
  }

  const initialWard = parseWardParam(sp.ward);
  const initialAreaNo =
    typeof sp.area === "string" ? sp.area.replace(/\D/g, "").slice(0, 12) : "";

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "ভোটার পরিসংখ্যান", item: absoluteUrl("/voters") },
        ],
      },
      {
        "@type": "Dataset",
        name: "বাকলিয়া ভোটার পরিসংখ্যান (ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫)",
        description:
          "চট্টগ্রাম মহানগরীর বাকলিয়া থানার ৪টি ওয়ার্ডের সমষ্টিগত ভোটার সংখ্যা, লিঙ্গ অনুপাত, বয়স বিন্যাস ও পেশাগত চিত্র।",
        url: absoluteUrl("/voters"),
        dateModified: data.published_date,
        inLanguage: "bn-BD",
        spatialCoverage: "Bakalia Thana, Chattogram, Bangladesh",
        keywords: [
          "বাকলিয়া ভোটার সংখ্যা",
          "ওয়ার্ড ১৭ ভোটার",
          "ওয়ার্ড ১৮ ভোটার",
          "ওয়ার্ড ১৯ ভোটার",
          "ওয়ার্ড ৩৫ বক্সিরহাট",
        ],
        variableMeasured: [
          "মোট ভোটার সংখ্যা",
          "পুরুষ ভোটার",
          "নারী ভোটার",
          "বয়সভিত্তিক শ্রেণি (১৮-২৪, ২৫-৩৪, ৩৫-৪৪, ৪৫-৫৪, ৫৫-৬৪, ৬৫+)",
          "পেশাগত পরিসংখ্যান",
        ],
        creator: {
          "@type": "Organization",
          name: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
          url: absoluteUrl("/"),
        },
        isAccessibleForFree: true,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <VoterDemographicsClient
        data={data}
        initialWard={initialWard}
        initialAreaNo={initialAreaNo}
      />
    </>
  );
}

export default function PublicVotersStatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <>
      <PageViewTracker pagePath="/voters" pageTitle="ভোটার পরিসংখ্যান" />

      <section className="min-h-[70vh] bg-[#F2F6F4] py-4 sm:py-6 print:bg-white print:py-0">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 print:max-w-none print:px-0">
          <Suspense
            fallback={
              <div className="space-y-4">
                <div className="h-44 animate-pulse rounded-3xl bg-[#044B36]/15" />
                <div className="grid gap-4 lg:grid-cols-12">
                  <div className="h-64 animate-pulse rounded-3xl bg-white lg:col-span-8" />
                  <div className="h-64 animate-pulse rounded-3xl bg-white lg:col-span-4" />
                </div>
              </div>
            }
          >
            <VoterDashboardContent searchParamsPromise={searchParams} />
          </Suspense>
        </div>
      </section>
    </>
  );
}
