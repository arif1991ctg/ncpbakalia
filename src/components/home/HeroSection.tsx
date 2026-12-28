import React from "react";
import { getHeroSettings } from "@/lib/data/public-queries";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { SetupRequiredBanner } from "@/components/ui/StateBlocks";
import {
  HeroCarouselClient,
  type HeroSlideItem,
} from "@/components/home/HeroCarouselClient";
import { HeroDesktopBannerClient } from "@/components/home/HeroDesktopBannerClient";
import { HomePopupModal } from "@/components/home/HomePopupModal";

const DEFAULT_HERO_SLIDES: HeroSlideItem[] = [
  {
    url: "/images/ncp-hero-unity.jpg",
    caption: "বাকলিয়া থানায় নাগরিক ঐক্য ও গণমানুষের স্বতঃস্ফূর্ত অংশগ্রহণ",
  },
  {
    url: "/images/ncp-hero-civic.jpg",
    caption: "আধুনিক, স্বচ্ছ ও জনকল্যাণমুখী বাকলিয়া গড়ার অঙ্গীকার",
  },
  {
    url: "/images/ncp-hero-bg.jpg",
    caption: "চট্টগ্রাম মহানগর • বাকলিয়া থানা সাংগঠনিক ইউনিট",
  },
];

function buildHeroSlides(hero: {
  background_image_url: string | null;
  slider_images?: string[];
  hero_mode?: "slider" | "single";
  include_default_slides?: boolean;
  subtitle: string | null;
} | null): HeroSlideItem[] {
  const seen = new Set<string>();
  const list: HeroSlideItem[] = [];

  const pushUnique = (url: string | null | undefined, caption?: string) => {
    const clean = url?.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    list.push({ url: clean, caption });
  };

  if (hero?.hero_mode === "single") {
    const singleUrl =
      hero.background_image_url?.trim() ||
      hero.slider_images?.[0]?.trim() ||
      DEFAULT_HERO_SLIDES[0].url;
    pushUnique(
      singleUrl,
      hero.subtitle || "জাতীয় নাগরিক পার্টি (এনসিপি) • বাকলিয়া থানা কমিটি"
    );
    return list;
  }

  if (hero?.background_image_url) {
    pushUnique(
      hero.background_image_url,
      hero.subtitle || "জাতীয় নাগরিক পার্টি (এনসিপি) • বাকলিয়া থানা কমিটি"
    );
  }

  const customSlides = Array.isArray(hero?.slider_images)
    ? hero.slider_images
    : [];
  customSlides.forEach((url, index) => {
    pushUnique(
      url,
      `জাতীয় নাগরিক পার্টি • সাংগঠনিক মুহূর্ত ${toBengaliDigits(index + 1)}`
    );
  });

  const allowDefaultFallbacks = hero?.include_default_slides ?? true;
  if (
    list.length === 0 ||
    (customSlides.length === 0 && allowDefaultFallbacks)
  ) {
    for (const def of DEFAULT_HERO_SLIDES) {
      pushUnique(def.url, def.caption);
    }
  }

  return list;
}

export async function HeroSection() {
  const heroRes = await getHeroSettings();
  const hero = heroRes.data;
  const slides = buildHeroSlides(hero);
  const autoPlayEnabled =
    hero?.hero_mode === "single" ? false : (hero?.slider_autoplay ?? true);

  const heroHeading =
    hero?.title?.trim() ||
    "বাকলিয়ার মানুষের পাশে — নাগরিক মর্যাদা ও সেবার অঙ্গীকার";

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-[#032A1F] via-[#044935] to-[#033628] text-white">
      {/* Subtle Desktop Architectural Dot Texture */}
      <div
        aria-hidden="true"
        className="ncp-civic-pattern pointer-events-none hidden lg:block lg:absolute lg:inset-0 lg:opacity-35"
      />
      {/* Calm Ambient Radial Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(16,185,129,0.20),transparent_58%)]"
      />

      <div className="relative mx-auto max-w-7xl px-3.5 pb-9 pt-3 sm:px-6 sm:pb-10 sm:pt-7 lg:px-8 lg:pb-14 lg:pt-6">
        <h1 className="sr-only">{heroHeading}</h1>

        {!heroRes.isConfigured && (
          <div className="mb-4">
            <SetupRequiredBanner context="হোমপেজের হিরো ব্যানার, সংবাদ ও অন্যান্য সকল ডায়নামিক তথ্য" />
          </div>
        )}

        {/* Mobile Hero Carousel (< 1024px): 100% Untouched Original */}
        <div className="lg:hidden">
          <HeroCarouselClient slides={slides} autoPlayEnabled={autoPlayEnabled} />
        </div>

        {/* Desktop Cinema Hero Showcase (1024px+): Zero Left-Side Text Clutter */}
        <div className="hidden lg:block">
          <HeroDesktopBannerClient
            slides={slides}
            autoPlayEnabled={autoPlayEnabled}
          />
        </div>
      </div>
      {hero?.popup?.enabled && <HomePopupModal popup={hero.popup} />}
    </section>
  );
}
