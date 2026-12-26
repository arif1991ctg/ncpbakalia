import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Newspaper,
  PhoneCall,
  Sparkles,
} from "lucide-react";
import { getHeroSettings } from "@/lib/data/public-queries";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { T } from "@/components/i18n/LanguageProvider";
import { SetupRequiredBanner } from "@/components/ui/StateBlocks";
import {
  HeroCarouselClient,
  type HeroSlideItem,
} from "@/components/home/HeroCarouselClient";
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

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-[#032A1F] via-[#044935] to-[#033628] text-white">
      {/* Calm Ambient Radial Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(16,185,129,0.18),transparent_58%)]"
      />

      <div className="relative mx-auto max-w-7xl px-3.5 pb-9 pt-3 sm:px-6 sm:pb-10 sm:pt-7 lg:px-8 lg:pb-14 lg:pt-8">
        {!heroRes.isConfigured && (
          <div className="mb-4">
            <SetupRequiredBanner context="হোমপেজের হিরো ব্যানার, সংবাদ ও অন্যান্য সকল ডায়নামিক তথ্য" />
          </div>
        )}

        {/* Main Hero Grid: Showcase Carousel + Desktop Identity Copy */}
        <div className="grid items-center gap-4 sm:gap-6 lg:grid-cols-12 lg:gap-10">
          {/* Showcase Image Carousel */}
          <div className="order-1 min-w-0 lg:order-2 lg:col-span-6">
            <HeroCarouselClient slides={slides} autoPlayEnabled={autoPlayEnabled} />
          </div>

          {/* Desktop Identity Copy (Hidden on Mobile per preference so white quick cards sit directly under banner) */}
          <div className="hidden animate-fade-up order-2 min-w-0 space-y-3.5 lg:order-1 lg:col-span-6 lg:block">
            <div className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-emerald-50 sm:px-3.5 sm:text-xs">
              <Sparkles className="ncp-sparkle-dot h-3 w-3 shrink-0 text-emerald-200 sm:h-3.5 sm:w-3.5" />
              <span className="ncp-shimmer-text text-xs font-black tracking-[0.14em] sm:text-sm">
                NCP
              </span>
              <span className="h-3 w-px bg-white/25" aria-hidden="true" />
              <span className="truncate">
                {hero?.badge_text || "বাকলিয়া থানা কমিটি • ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫"}
              </span>
            </div>

            {hero ? (
              <div className="space-y-1.5 sm:space-y-2.5">
                <h1 className="text-[21px] font-extrabold leading-[1.26] tracking-tight text-white sm:text-3xl xl:text-[38px]">
                  {hero.title}
                </h1>
                {(hero.subtitle || hero.description) && (
                  <p className="line-clamp-2 max-w-xl text-[12.5px] leading-relaxed text-emerald-50/90 sm:text-sm xl:text-base">
                    {hero.subtitle || hero.description}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5 sm:space-y-2.5">
                <h1 className="text-[21px] font-extrabold leading-[1.26] tracking-tight text-white sm:text-3xl xl:text-[38px]">
                  <T
                    bn="বাকলিয়ার মানুষের পাশে — নাগরিক মর্যাদা ও সেবার অঙ্গীকার"
                    en="Standing with Bakalia — Dignity, Service & Progress"
                  />
                </h1>
                <p className="line-clamp-2 max-w-xl text-[12.5px] leading-relaxed text-emerald-50/90 sm:text-sm xl:text-base">
                  <T
                    bn="ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫-এর নাগরিক সেবা, সাংগঠনিক আপডেট ও সরাসরি সহায়তার অফিশিয়াল পোর্টাল।"
                    en="Official citizen service and organizational hub for Wards 17, 18, 19 & 35 in Bakalia Thana."
                  />
                </p>
              </div>
            )}

            {/* Desktop Secondary Action Links (mobile relies on the 4 crisp Quick Service cards right below) */}
            <div className="hidden items-center gap-2.5 pt-2 lg:flex">
              <Link
                href="/news"
                prefetch={false}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C82834] px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#B21F2A]"
              >
                <Newspaper className="h-4 w-4 shrink-0" />
                <span>
                  <T bn={hero?.cta_news_label || "সর্বশেষ সংবাদ"} en="Latest News" />
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>

              <Link
                href="/contact"
                prefetch={false}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-white/20"
              >
                <PhoneCall className="h-4 w-4 shrink-0 text-emerald-200" />
                <span>
                  <T bn={hero?.cta_contact_label || "সরাসরি যোগাযোগ"} en="Direct Contact" />
                </span>
              </Link>
            </div>
          </div>
        </div>
      </div>
      {hero?.popup?.enabled && <HomePopupModal popup={hero.popup} />}
    </section>
  );
}
