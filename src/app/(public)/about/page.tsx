import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Compass, Eye, ShieldCheck, ArrowRight, CheckCircle2 } from "lucide-react";
import { getSiteSettings } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { absoluteUrl, buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import { PageBanner } from "@/components/layout/PageBanner";
import { WardLinksStrip } from "@/components/seo/WardLinksStrip";
import {
  EmptyStateCard,
  ErrorStateCard,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "আমাদের সম্পর্কে",
    description:
      "এনসিপি বাকলিয়া থানা কমিটির আদর্শ, লক্ষ্য, রূপকল্প ও জনসেবামূলক মূলনীতি জানুন।",
    path: "/about",
    image: heroImg,
    imageAlt: "আমাদের সম্পর্কে — এনসিপি বাকলিয়া থানা কমিটি",
    keywords: [
      "এনসিপি সম্পর্কে",
      "NCP Bakalia about",
      "জাতীয় নাগরিক পার্টি আদর্শ",
      "বাকলিয়া থানা এনসিপি",
    ],
  });
}

async function AboutContent() {
  const res = await getSiteSettings();

  if (!res.isConfigured) {
    return <SetupRequiredBanner context="সংগঠন সম্পর্কিত সকল তথ্য" />;
  }
  if (res.error) {
    return <ErrorStateCard message={res.error} />;
  }

  const s = res.data;
  if (!s || (!s.about_content_bn && !s.mission_bn && !s.vision_bn)) {
    return (
      <EmptyStateCard
        icon={<Compass className="h-6 w-6" />}
        title="সংগঠনের বিস্তারিত তথ্য এখনো যুক্ত করা হয়নি"
        description="শীঘ্রই জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটির বিস্তারিত পরিচিতি ও মূলনীতি এখানে প্রকাশ করা হবে।"
      />
    );
  }

  const values = Array.isArray(s.core_values) ? s.core_values : [];

  return (
    <div className="space-y-12">
      {/* Main Introduction */}
      <div className="rounded-3xl border border-[#DBE7E1] bg-white p-6 shadow-xs sm:p-10">
        <div className="max-w-4xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#006A4E]/10 px-3 py-1 text-xs font-bold text-[#006A4E]">
            <ShieldCheck className="h-4 w-4" />
            <span>{s.organization_name_bn}</span>
          </div>
          <h2 className="text-2xl font-bold text-[#0D1B16] sm:text-3xl">
            {s.about_title_bn || "আমাদের আদর্শ ও যাত্রা"}
          </h2>
          {s.about_subtitle_bn && (
            <p className="text-base font-semibold text-[#006A4E] sm:text-lg">
              {s.about_subtitle_bn}
            </p>
          )}
          {s.about_content_bn && (
            <div className="whitespace-pre-line text-base leading-relaxed text-slate-700">
              {s.about_content_bn}
            </div>
          )}
        </div>
      </div>

      {/* Mission & Vision Cards */}
      {(s.mission_bn || s.vision_bn) && (
        <div className="grid gap-6 md:grid-cols-2">
          {s.mission_bn && (
            <div className="rounded-2xl border border-[#006A4E]/20 bg-gradient-to-br from-[#004D38] to-[#006A4E] p-6 text-white shadow-md sm:p-8">
              <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                <Compass className="h-6 w-6 text-emerald-200" />
              </div>
              <h3 className="text-xl font-bold">আমাদের লক্ষ্য (Mission)</h3>
              <p className="mt-2.5 leading-relaxed text-emerald-50/95">
                {s.mission_bn}
              </p>
            </div>
          )}

          {s.vision_bn && (
            <div className="rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-6 text-[#0D1B16] shadow-xs sm:p-8">
              <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#E63946]/12 text-[#E63946]">
                <Eye className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">আমাদের রূপকল্প (Vision)</h3>
              <p className="mt-2.5 leading-relaxed text-slate-700">
                {s.vision_bn}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Core Values */}
      {values.length > 0 && (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-[#0D1B16]">
              সাংগঠনিক মূলনীতি ও অঙ্গীকার
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              যে আদর্শিক ভিত্তির ওপর দাঁড়িয়ে এনসিপি বাকলিয়া থানা কমিটি কাজ করে
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {values.map((val, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-[#DBE7E1] bg-white p-6 shadow-xs transition hover:border-[#006A4E]/40"
              >
                <div className="mb-2.5 flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#006A4E]" />
                  <h3 className="text-lg font-bold text-[#0D1B16]">
                    {val.title}
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-slate-600">
                  {val.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ward-Level Local Pages */}
      <WardLinksStrip heading="বাকলিয়া থানার অন্তর্গত ওয়ার্ডসমূহ" />

      {/* Next Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-6">
        <div>
          <h3 className="text-lg font-bold text-[#0D1B16]">
            কমিটির কাঠামো ও নেতৃবৃন্দ সম্পর্কে জানুন
          </h3>
          <p className="text-sm text-slate-600">
            বাকলিয়া থানার ওয়ার্ড ইউনিট ও দায়িত্বশীল নেতৃবৃন্দের তালিকা দেখুন
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/committee"
            className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#004D38]"
          >
            <span>কমিটি পরিচিতি</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/leaders"
            className="inline-flex items-center gap-2 rounded-xl border border-[#006A4E] bg-white px-4 py-2.5 text-sm font-bold text-[#006A4E] transition hover:bg-[#006A4E] hover:text-white"
          >
            <span>নেতৃবৃন্দ</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AboutPage() {
  const pageUrl = absoluteUrl("/about");
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "আমাদের সম্পর্কে", item: pageUrl },
        ],
      },
      {
        "@type": "AboutPage",
        name: "আমাদের সম্পর্কে — এনসিপি বাকলিয়া থানা কমিটি",
        url: pageUrl,
        inLanguage: "bn-BD",
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <PageViewTracker pagePath="/about" pageTitle="আমাদের সম্পর্কে" />
      <PageBanner
        badge="সংগঠন পরিচিতি"
        title="আমাদের সম্পর্কে"
        subtitle="জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগরের আদর্শ, লক্ষ্য ও রাজনৈতিক অঙ্গীকার"
        breadcrumbLabel="আমাদের সম্পর্কে"
      />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <AboutContent />
      </div>
    </>
  );
}
