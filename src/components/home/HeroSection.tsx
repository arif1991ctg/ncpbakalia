import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Newspaper,
  PhoneCall,
  Info,
  Users,
  Bell,
  CalendarCheck,
  Sparkles,
} from "lucide-react";
import {
  getHeroSettings,
  getOrganizationStats,
} from "@/lib/data/public-queries";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { LocalizedDigits, T } from "@/components/i18n/LanguageProvider";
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
  const [heroRes, stats] = await Promise.all([
    getHeroSettings(),
    getOrganizationStats(),
  ]);

  const hero = heroRes.data;
  const slides = buildHeroSlides(hero);
  const autoPlayEnabled =
    hero?.hero_mode === "single" ? false : (hero?.slider_autoplay ?? true);

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-[#02241a] via-[#004D38] to-[#022c20] text-white">
      {/* Subtle Ambient Civic Radial Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(16,185,129,0.22),transparent_55%)]"
      />

      {/* Ambient Civic Glows */}
      <div
        aria-hidden="true"
        className="ncp-civic-pattern pointer-events-none absolute inset-0 opacity-35"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#E63946]/20 blur-3xl sm:h-[26rem] sm:w-[26rem]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-3.5 pb-4 pt-3 sm:px-6 sm:pb-12 sm:pt-9 lg:px-8 lg:pb-14 lg:pt-11">
        {!heroRes.isConfigured && (
          <div className="mb-5">
            <SetupRequiredBanner context="হোমপেজের হিরো ব্যানার, সংবাদ ও অন্যান্য সকল ডায়নামিক তথ্য" />
          </div>
        )}

        {/* Main Hero Grid: Bright Sliding Carousel on top for mobile, side-by-side for desktop */}
        <div className="grid items-center gap-3.5 sm:gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Showcase Image Carousel (First in mobile viewport so picture is immediately crystal clear!) */}
          <div className="order-1 min-w-0 lg:order-2 lg:col-span-6">
            <HeroCarouselClient slides={slides} autoPlayEnabled={autoPlayEnabled} />
          </div>

          {/* Editorial Copy & Sparkling NCP Branding (hidden on mobile per streamlined hero layout; preserved on desktop) */}
          <div className="hidden animate-fade-up order-2 min-w-0 space-y-4 lg:order-1 lg:col-span-6 lg:block">
            {/* Sparkling NCP Pill */}
            <div className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-emerald-200/25 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-emerald-50 shadow-sm backdrop-blur-md sm:gap-2 sm:px-4 sm:py-1.5 sm:text-xs">
              <Sparkles className="ncp-sparkle-dot h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span className="ncp-shimmer-text text-xs font-black tracking-[0.16em] sm:text-sm">
                NCP
              </span>
              <span className="h-3 w-px bg-white/25" aria-hidden="true" />
              <span className="truncate">
                {hero?.badge_text ||
                  "জাতীয় নাগরিক পার্টি • চট্টগ্রাম মহানগর"}
              </span>
            </div>

            {hero ? (
              <div className="space-y-2 sm:space-y-3">
                {hero.subtitle && (
                  <p className="hidden text-xs font-bold tracking-wide text-emerald-200 sm:block sm:text-base">
                    {hero.subtitle}
                  </p>
                )}
                <h1 className="text-[22px] font-extrabold leading-[1.24] tracking-tight text-white sm:text-4xl lg:text-[42px]">
                  {hero.title}
                </h1>
                {hero.description && (
                  <p className="max-w-xl text-xs leading-relaxed text-emerald-50/90 sm:text-base">
                    {hero.description}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2 sm:space-y-3">
                <p className="hidden text-xs font-bold tracking-wide text-emerald-200 sm:block sm:text-base">
                  <T
                    bn="বাকলিয়া থানা কমিটি — চট্টগ্রাম মহানগর, বাংলাদেশ"
                    en="Bakalia Thana Committee — Chattogram Metropolitan, Bangladesh"
                  />
                </p>
                <h1 className="text-[22px] font-extrabold leading-[1.24] tracking-tight text-white sm:text-4xl lg:text-[42px]">
                  <T
                    bn="নাগরিক মর্যাদা ও ন্যায়ভিত্তিক নতুন বাংলাদেশ গড়ার অঙ্গীকার"
                    en="Committed to Building a Just New Bangladesh with Civic Dignity"
                  />
                </h1>
                <p className="max-w-xl text-xs leading-relaxed text-emerald-50/90 sm:text-base">
                  <T
                    bn="বাকলিয়া থানার প্রতিটি ওয়ার্ডে জনগণের অধিকার, সুশাসন ও গণতান্ত্রিক মূল্যবোধ প্রতিষ্ঠায় ঐক্যবদ্ধ সাংগঠনিক প্রয়াস।"
                    en="United organizational effort for citizens' rights, good governance, and democratic values across every ward of Bakalia Thana."
                  />
                </p>
              </div>
            )}

            {/* 3 Accessible CTA Buttons (compact on mobile) */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5 sm:gap-3 sm:pt-1">
              <Link
                href="/about"
                className="inline-flex min-h-[40px] flex-1 basis-[calc(50%-0.25rem)] items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#004D38] shadow-md transition hover:-translate-y-0.5 hover:bg-emerald-50 sm:min-h-[44px] sm:flex-initial sm:basis-auto sm:gap-2 sm:px-5 sm:py-3 sm:text-sm"
              >
                <Info className="h-3.5 w-3.5 shrink-0 text-[#006A4E] sm:h-4 sm:w-4" />
                <span className="truncate">
                  <T
                    bn={hero?.cta_about_label || "আমাদের সম্পর্কে"}
                    en="About Us"
                  />
                </span>
              </Link>

              <Link
                href="/news"
                className="inline-flex min-h-[40px] flex-1 basis-[calc(50%-0.25rem)] items-center justify-center gap-1.5 rounded-xl bg-[#E63946] px-3 py-2 text-xs font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#C81E2B] sm:min-h-[44px] sm:flex-initial sm:basis-auto sm:gap-2 sm:px-5 sm:py-3 sm:text-sm"
              >
                <Newspaper className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span className="truncate">
                  <T
                    bn={hero?.cta_news_label || "সর্বশেষ সংবাদ"}
                    en="Latest News"
                  />
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              </Link>

              <Link
                href="/contact"
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-xs font-bold text-white backdrop-blur-md transition hover:-translate-y-0.5 hover:border-white hover:bg-white/20 sm:min-h-[44px] sm:w-auto sm:gap-2 sm:px-5 sm:py-3 sm:text-sm"
              >
                <PhoneCall className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span>
                  <T
                    bn={hero?.cta_contact_label || "যোগাযোগ করুন"}
                    en="Contact Us"
                  />
                </span>
              </Link>
            </div>
          </div>
        </div>

        {/* Compact 4-Metric Organization Strip */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-6 sm:grid-cols-4 sm:gap-3.5 lg:mt-8">
          <Link
            href="/news"
            className="group flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.07] p-2.5 backdrop-blur-md transition hover:border-white/30 hover:bg-white/[0.12] sm:rounded-2xl sm:p-3.5"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-200 sm:h-10 sm:w-10 sm:rounded-xl">
              <Newspaper className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-extrabold leading-none text-white sm:text-xl">
                <LocalizedDigits value={stats.newsCount} />
              </div>
              <div className="mt-0.5 truncate text-[10px] font-medium text-emerald-100/80 sm:mt-1 sm:text-xs">
                <T bn="প্রকাশিত সংবাদ" en="Published News" />
              </div>
            </div>
          </Link>

          <Link
            href="/leaders"
            className="group flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.07] p-2.5 backdrop-blur-md transition hover:border-white/30 hover:bg-white/[0.12] sm:rounded-2xl sm:p-3.5"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-200 sm:h-10 sm:w-10 sm:rounded-xl">
              <Users className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-extrabold leading-none text-white sm:text-xl">
                <LocalizedDigits value={stats.membersCount} />
              </div>
              <div className="mt-0.5 truncate text-[10px] font-medium text-emerald-100/80 sm:mt-1 sm:text-xs">
                <T bn="কমিটি সদস্য" en="Committee Members" />
              </div>
            </div>
          </Link>

          <Link
            href="/notices"
            className="group flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.07] p-2.5 backdrop-blur-md transition hover:border-white/30 hover:bg-white/[0.12] sm:rounded-2xl sm:p-3.5"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E63946]/20 text-rose-200 sm:h-10 sm:w-10 sm:rounded-xl">
              <Bell className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-extrabold leading-none text-white sm:text-xl">
                <LocalizedDigits value={stats.noticesCount} />
              </div>
              <div className="mt-0.5 truncate text-[10px] font-medium text-emerald-100/80 sm:mt-1 sm:text-xs">
                <T bn="দাপ্তরিক নোটিশ" en="Official Notices" />
              </div>
            </div>
          </Link>

          <Link
            href="/programs"
            className="group flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.07] p-2.5 backdrop-blur-md transition hover:border-white/30 hover:bg-white/[0.12] sm:rounded-2xl sm:p-3.5"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-200 sm:h-10 sm:w-10 sm:rounded-xl">
              <CalendarCheck className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-extrabold leading-none text-white sm:text-xl">
                <LocalizedDigits value={stats.programsCount} />
              </div>
              <div className="mt-0.5 truncate text-[10px] font-medium text-emerald-100/80 sm:mt-1 sm:text-xs">
                <T bn="কর্মসূচি" en="Programs" />
              </div>
            </div>
          </Link>
        </div>
      </div>
      <HomePopupModal popup={hero?.popup ?? null} />
    </section>
  );
}
