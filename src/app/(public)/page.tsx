import React, { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, PhoneCall } from "lucide-react";
import { HeroSection } from "@/components/home/HeroSection";
import { NcpOpeningSplash } from "@/components/home/NcpOpeningSplash";
import {
  HomeAboutVisionSection,
  HomeGallerySection,
  HomeLeadersSection,
  HomeNewsSection,
  HomeNoticesAndProgramsSection,
  HomeNoticeSpotlightSection,
} from "@/components/home/HomeDynamicSections";
import { SectionSkeleton } from "@/components/ui/StateBlocks";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { getSiteSettings } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import {
  absoluteUrl,
  buildPageMetadata,
  safeJsonLd,
  SITE_DESCRIPTION_DEFAULT,
  SITE_TITLE_DEFAULT,
} from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  const base = buildPageMetadata({
    title: SITE_TITLE_DEFAULT,
    description: SITE_DESCRIPTION_DEFAULT,
    path: "/",
    image: heroImg,
    imageAlt: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
  });
  return {
    ...base,
    title: { absolute: SITE_TITLE_DEFAULT },
  };
}

async function HomeStructuredData() {
  const settingsRes = await getSiteSettings();
  const s = settingsRes.data;
  const siteUrl = absoluteUrl("/");
  const sameAs = [s?.facebook_url, s?.youtube_url, s?.twitter_url, s?.instagram_url].filter(
    (u): u is string => Boolean(u && u.trim())
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}#organization`,
        name: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
        alternateName: "NCP Bakalia Thana Committee",
        url: siteUrl,
        logo: absoluteUrl("/images/ncp-logo.png"),
        email: s?.email || "ncpbakalia@gmail.com",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Bakalia, Chattogram",
          addressRegion: "Chattogram",
          addressCountry: "BD",
        },
        ...(sameAs.length > 0 ? { sameAs } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}#website`,
        url: siteUrl,
        name: "এনসিপি বাকলিয়া থানা কমিটি",
        inLanguage: "bn-BD",
        publisher: { "@id": `${siteUrl}#organization` },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
    />
  );
}

export default function HomePage() {
  return (
    <>
      <Suspense fallback={null}>
        <HomeStructuredData />
      </Suspense>
      <NcpOpeningSplash />
      <PageViewTracker pagePath="/" pageTitle="হোম | এনসিপি বাকলিয়া" />

      {/* Dynamic Hero Banner */}
      <Suspense
        fallback={
          <div className="min-h-[420px] animate-pulse bg-[#004D38]" />
        }
      >
        <HeroSection />
      </Suspense>

      {/* Prominent Urgent / Important Notice Spotlight */}
      <Suspense fallback={null}>
        <HomeNoticeSpotlightSection />
      </Suspense>

      {/* Featured & Latest News */}
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <SectionSkeleton cards={3} />
          </div>
        }
      >
        <HomeNewsSection />
      </Suspense>

      {/* Notice Board & Programs */}
      <Suspense
        fallback={
          <div className="bg-[#F4F8F6] py-14">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <SectionSkeleton cards={2} />
            </div>
          </div>
        }
      >
        <HomeNoticesAndProgramsSection />
      </Suspense>

      {/* Organizational Vision & About */}
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="h-56 animate-pulse rounded-3xl bg-emerald-100/70" />
          </div>
        }
      >
        <HomeAboutVisionSection />
      </Suspense>

      {/* Leadership Showcase */}
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
            <SectionSkeleton cards={4} />
          </div>
        }
      >
        <HomeLeadersSection />
      </Suspense>

      {/* Photo Gallery Preview */}
      <Suspense
        fallback={
          <div className="bg-[#F4F8F6] py-14">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <SectionSkeleton cards={3} />
            </div>
          </div>
        }
      >
        <HomeGallerySection />
      </Suspense>

      {/* Citizen Outreach CTA */}
      <section className="bg-white py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-[#DBE7E1] bg-gradient-to-br from-[#02241a] via-[#004D38] to-[#022c20] p-6 text-white shadow-lg sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#E63946]/20 blur-3xl"
            />
            <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-2xl space-y-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-emerald-100 backdrop-blur-sm">
                  <span className="h-2 w-2 rounded-full bg-[#E63946]" />
                  জনসম্পৃক্ততা ও নাগরিক মতামত
                </span>
                <h2 className="text-xl font-extrabold text-white sm:text-3xl">
                  বাকলিয়ার উন্নয়নে আপনার মতামত ও অংশগ্রহণ জরুরি
                </h2>
                <p className="text-sm text-emerald-50/90 sm:text-base">
                  নাগরিক সমস্যা, সাংগঠনিক পরামর্শ কিংবা কমিটিতে যুক্ত হতে চাইলে সরাসরি
                  আমাদের সাথে যোগাযোগ করুন।
                </p>
              </div>
              <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto sm:flex-row">
                <Link
                  href="/issues"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E63946] to-[#C81E2B] px-5 py-3 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:brightness-110"
                >
                  <span>এলাকার সমস্যা জানান</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#004D38] shadow-md transition hover:-translate-y-0.5 hover:bg-emerald-50"
                >
                  <PhoneCall className="h-4 w-4 text-[#006A4E]" />
                  <span>যোগাযোগ করুন</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
