import React from "react";
import type { Metadata } from "next";
import { HeroSection } from "@/components/home/HeroSection";
import { HomeQuickServices } from "@/components/home/HomeQuickServices";
import { HomeDailyWisdomSection } from "@/components/home/HomeDailyWisdomSection";
import { HomeVoterStatsStrip } from "@/components/home/HomeVoterStatsStrip";
import {
  HomeCitizenIssuesSection,
  HomeGallerySection,
  HomeNewsSection,
  HomeNoticesAndProgramsSection,
} from "@/components/home/HomeDynamicSections";
import { HomeDesktopPortal } from "@/components/home/HomeDesktopPortal";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { getCommitteeMembers, getSiteSettings } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import {
  absoluteUrl,
  buildPageMetadata,
  safeJsonLd,
  SITE_DESCRIPTION_DEFAULT,
  SITE_TITLE_DEFAULT,
} from "@/lib/seo/site";
import { findOfficeSecretary } from "@/lib/utils/members";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  const base = buildPageMetadata({
    title: SITE_TITLE_DEFAULT,
    description: SITE_DESCRIPTION_DEFAULT,
    path: "/",
    image: heroImg,
    imageAlt: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
    keywords: [
      "NCP Bakalia",
      "এনসিপি বাকলিয়া",
      "জাতীয় নাগরিক পার্টি বাকলিয়া থানা কমিটি",
      "চট্টগ্রাম মহানগর এনসিপি",
      "বাকলিয়া নাগরিক সাহায্য",
      "বাকলিয়া জরুরি সেবা",
      "Join NCP Bakalia",
      "ওয়ার্ড ১৭ ১৮ ১৯ ৩৫",
    ],
  });
  return {
    ...base,
    title: { absolute: SITE_TITLE_DEFAULT },
  };
}

const PRIMARY_SITELINKS = [
  {
    name: "নাগরিক সাহায্য ও সমস্যা",
    path: "/issues",
    description: "ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫-এর নাগরিক সমস্যা জানান ও সমাধানের অগ্রগতি দেখুন।",
  },
  {
    name: "জরুরি সেবা ও হেল্পলাইন",
    path: "/emergency",
    description: "৯৯৯, বাকলিয়া থানা, স্বাস্থ্য বাতায়ন, ফায়ার সার্ভিস, বিদ্যুৎ, গ্যাস, ওয়াসা ও সিটি কর্পোরেশন নম্বর।",
  },
  {
    name: "বাকলিয়া ভোটার পরিসংখ্যান",
    path: "/voters",
    description: "ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫-এর মোট ভোটার, পুরুষ-নারী অনুপাত, বয়সভিত্তিক গ্রাফ ও পেশাগত পরিসংখ্যান।",
  },
  {
    name: "সাংগঠনিক নোটিশ বোর্ড",
    path: "/notices",
    description: "বাকলিয়া থানা কমিটির সকল দাপ্তরিক বিজ্ঞপ্তি, নির্দেশনা ও জরুরি ঘোষণা।",
  },
  {
    name: "কমিটি নেতৃবৃন্দ",
    path: "/leaders",
    description: "আহ্বায়ক, সদস্য সচিব ও বাকলিয়া থানা কমিটির সকল দায়িত্বশীল নেতৃবৃন্দের পরিচিতি।",
  },
  {
    name: "সংবাদ ও আপডেট",
    path: "/news",
    description: "জাতীয় রাজনীতি, এনসিপি সংবাদ ও চট্টগ্রাম-বাকলিয়ার সর্বশেষ সাংগঠনিক খবর।",
  },
  {
    name: "Join NCP — সদস্য হোন",
    path: "/join",
    description: "অনলাইনে এনসিপি বাকলিয়া থানা কমিটির সদস্যপদের জন্য আবেদন করুন।",
  },
  {
    name: "কার্ড যাচাই (QR)",
    path: "/verify",
    description: "QR কোড বা কার্ড আইডি দিয়ে সদস্য ও নেতৃবৃন্দের ডিজিটাল পরিচয়পত্র যাচাই করুন।",
  },
  {
    name: "কমিটি পরিচিতি",
    path: "/committee",
    description: "বাকলিয়া থানা ও ওয়ার্ড পর্যায়ের সাংগঠনিক কাঠামো ও ইউনিট পরিচিতি।",
  },
  {
    name: "ফটো গ্যালারি",
    path: "/gallery",
    description: "বাকলিয়া থানার সভা, সমাবেশ ও জনসংযোগ কার্যক্রমের আলোকচিত্র।",
  },
  {
    name: "দাপ্তরিক যোগাযোগ",
    path: "/contact",
    description: "দপ্তর সম্পাদকের সাথে সরাসরি যোগাযোগ, ইমেইল ও সাংগঠনিক বার্তা পাঠান।",
  },
];

async function HomeStructuredData() {
  const [settingsRes, membersRes] = await Promise.all([
    getSiteSettings(),
    getCommitteeMembers(),
  ]);
  const s = settingsRes.data;
  const officeSecretary = findOfficeSecretary(membersRes.data);
  const officialPhone = officeSecretary?.phone || s?.phone || "01619-757468";
  const siteUrl = absoluteUrl("/");
  const sameAs = [
    s?.facebook_url || "https://www.facebook.com/share/18ztTxJuyz/",
    s?.youtube_url,
    s?.twitter_url,
    s?.instagram_url,
  ].filter((u): u is string => Boolean(u && u.trim()));

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}#organization`,
        name: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
        alternateName: [
          "NCP Bakalia",
          "NCP Bakalia Thana Committee",
          "National Citizen Party Bakalia",
          "এনসিপি বাকলিয়া",
          "জাতীয় নাগরিক পার্টি বাকলিয়া",
        ],
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: absoluteUrl("/images/ncp-logo.png"),
        },
        email: s?.email || "ncpbakalia@gmail.com",
        address: {
          "@type": "PostalAddress",
          streetAddress: s?.office_address_bn || "বাকলিয়া থানা",
          addressLocality: "Bakalia, Chattogram",
          addressRegion: "Chattogram",
          addressCountry: "BD",
        },
        areaServed: [
          { "@type": "Place", name: "Bakalia Thana, Chattogram" },
          { "@type": "Place", name: "Ward 17, Bakalia" },
          { "@type": "Place", name: "Ward 18, Bakalia" },
          { "@type": "Place", name: "Ward 19, Bakalia" },
          { "@type": "Place", name: "Ward 35, Bakalia" },
        ],
        knowsAbout: [
          "National Citizen Party (NCP)",
          "Bakalia Thana civic services",
          "Chattogram emergency helplines",
          "Citizen rights and local governance",
        ],
        contactPoint: {
          "@type": "ContactPoint",
          telephone: `+88${officialPhone.replace(/[^\d]/g, "").replace(/^88/, "")}`,
          contactType: "office secretary",
          areaServed: "BD",
          availableLanguage: ["bn", "en"],
        },
        ...(sameAs.length > 0 ? { sameAs } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}#website`,
        url: siteUrl,
        name: "এনসিপি বাকলিয়া থানা কমিটি",
        alternateName: ["NCP Bakalia", "ncpbakalia"],
        description: SITE_DESCRIPTION_DEFAULT,
        inLanguage: ["bn-BD", "en"],
        publisher: { "@id": `${siteUrl}#organization` },
      },
      {
        "@type": "ItemList",
        "@id": `${siteUrl}#sitenav`,
        name: "প্রধান মেনু ও দ্রুত সেবা",
        itemListElement: PRIMARY_SITELINKS.map((item, idx) => ({
          "@type": "SiteNavigationElement",
          position: idx + 1,
          name: item.name,
          description: item.description,
          url: absoluteUrl(item.path),
        })),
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
      <HomeQuickServices />
      <HomeDailyWisdomSection />

      {/* Mobile & Small Tablet View (< 1024px): Preserved Untouched */}
      <div className="lg:hidden">
        <HomeNewsSection />
        <HomeNoticesAndProgramsSection />
        <HomeCitizenIssuesSection />
        <HomeVoterStatsStrip />
        <HomeGallerySection />
      </div>

      {/* Desktop Modern Editorial & Civic Bento Portal (1024px+) */}
      <HomeDesktopPortal />
    </>
  );
}
