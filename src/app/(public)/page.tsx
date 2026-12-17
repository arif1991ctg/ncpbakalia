import React from "react";
import type { Metadata } from "next";
import { HeroSection } from "@/components/home/HeroSection";
import {
  HomeCitizenIssuesSection,
  HomeGallerySection,
  HomeNewsSection,
  HomeNoticesAndProgramsSection,
  HomeNoticeSpotlightSection,
} from "@/components/home/HomeDynamicSections";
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
      <HomeStructuredData />
      <PageViewTracker pagePath="/" pageTitle="হোম | এনসিপি বাকলিয়া" />
      <HeroSection />
      <HomeNoticeSpotlightSection />
      <HomeCitizenIssuesSection />
      <HomeNewsSection />
      <HomeNoticesAndProgramsSection />
      <HomeGallerySection />
    </>
  );
}
