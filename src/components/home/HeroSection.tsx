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
import { SetupRequiredBanner } from "@/components/ui/StateBlocks";
import {
  HeroCarouselClient,
  type HeroSlideItem,
} from "@/components/home/HeroCarouselClient";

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
      {/* Subtle Blurred Ambient Backdrop from Lead Visual */}
      {slides[0]?.url && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden opacity-20"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={slides[0].url}
            alt=""
            className="h-full w-full scale-110 object-cover blur-2xl"
          />
        </div>
      )}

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

      <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-5 sm:px-6 sm:pb-14 sm:pt-10 lg:px-8 lg:pb-16 lg:pt-12">
        {!heroRes.isConfigured && (
          <div className="mb-6">
            <SetupRequiredBanner context="হোমপেজের হিরো ব্যানার, সংবাদ ও অন্যান্য সকল ডায়নামিক তথ্য" />
          </div>
        )}

        {/* Main Hero Grid: Bright Sliding Carousel on top for mobile, side-by-side for desktop */}
        <div className="grid items-center gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Showcase Image Carousel (First in mobile viewport so picture is immediately crystal clear!) */}
          <div className="order-1 min-w-0 lg:order-2 lg:col-span-6">
            <HeroCarouselClient slides={slides} autoPlayEnabled={autoPlayEnabled} />
          </div>

          {/* Editorial Copy & Sparkling NCP Branding */}
          <div className="animate-fade-up order-2 min-w-0 space-y-4 sm:space-y-5 lg:order-1 lg:col-span-6">
            {/* Sparkling NCP Pill */}
            <div className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-emerald-200/25 bg-white/10 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-emerald-50 shadow-sm backdrop-blur-md sm:px-4 sm:text-xs">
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
              <div className="space-y-2.5 sm:space-y-3">
                {hero.subtitle && (
                  <p className="text-xs font-bold tracking-wide text-emerald-200 sm:text-base">
                    {hero.subtitle}
                  </p>
                )}
                <h1 className="text-2xl font-extrabold leading-[1.24] tracking-tight text-white sm:text-4xl lg:text-[42px]">
                  {hero.title}
                </h1>
                {hero.description && (
                  <p className="max-w-xl text-sm leading-relaxed text-emerald-50/90 sm:text-base">
                    {hero.description}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2.5 sm:space-y-3">
                <p className="text-xs font-bold tracking-wide text-emerald-200 sm:text-base">
                  বাকলিয়া থানা কমিটি — চট্টগ্রাম মহানগর, বাংলাদেশ
                </p>
                <h1 className="text-2xl font-extrabold leading-[1.24] tracking-tight text-white sm:text-4xl lg:text-[42px]">
                  নাগরিক মর্যাদা ও ন্যায়ভিত্তিক নতুন বাংলাদেশ গড়ার অঙ্গীকার
                </h1>
                <p className="max-w-xl text-sm leading-relaxed text-emerald-50/90 sm:text-base">
                  {heroRes.isConfigured
                    ? "বাকলিয়া থানার প্রতিটি ওয়ার্ডে জনগণের অধিকার, সুশাসন ও গণতান্ত্রিক মূল্যবোধ প্রতিষ্ঠায় ঐক্যবদ্ধ সাংগঠনিক প্রয়াস।"
                    : "ডাটাবেস সংযোগ করার পর এডমিন ড্যাশবোর্ড থেকে এই হিরো ব্যানারের ছবি, শিরোনাম ও বার্তা সরাসরি পরিবর্তন করা যাবে।"}
                </p>
              </div>
            )}

            {/* 3 Accessible CTA Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1 sm:gap-3">
              <Link
                href="/about"
                className="inline-flex min-h-[44px] flex-1 basis-[calc(50%-0.35rem)] items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-xs font-bold text-[#004D38] shadow-md transition hover:-translate-y-0.5 hover:bg-emerald-50 sm:flex-initial sm:basis-auto sm:gap-2 sm:px-5 sm:py-3 sm:text-sm"
              >
                <Info className="h-4 w-4 shrink-0 text-[#006A4E]" />
                <span className="truncate">
                  {hero?.cta_about_label || "আমাদের সম্পর্কে"}
                </span>
              </Link>

              <Link
                href="/news"
                className="inline-flex min-h-[44px] flex-1 basis-[calc(50%-0.35rem)] items-center justify-center gap-1.5 rounded-xl bg-[#E63946] px-3.5 py-2.5 text-xs font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#C81E2B] sm:flex-initial sm:basis-auto sm:gap-2 sm:px-5 sm:py-3 sm:text-sm"
              >
                <Newspaper className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {hero?.cta_news_label || "সর্বশেষ সংবাদ"}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              </Link>

              <Link
                href="/contact"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:-translate-y-0.5 hover:border-white hover:bg-white/20 sm:w-auto sm:px-5 sm:py-3 sm:text-sm"
              >
                <PhoneCall className="h-4 w-4 shrink-0" />
                <span>{hero?.cta_contact_label || "যোগাযোগ করুন"}</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Sleek Glassmorphic 4-Metric Organization Bar */}
        <div className="mt-7 grid grid-cols-2 gap-2.5 sm:mt-10 sm:grid-cols-4 sm:gap-4">
          <Link
            href="/news"
            className="group flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.07] p-3.5 backdrop-blur-md transition hover:border-white/30 hover:bg-white/[0.12] sm:p-4"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-200">
              <Newspaper className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-lg font-extrabold leading-none text-white sm:text-2xl">
                {toBengaliDigits(stats.newsCount)}
              </div>
              <div className="mt-1 truncate text-[11px] font-medium text-emerald-100/80 sm:text-xs">
                প্রকাশিত সংবাদ
              </div>
            </div>
          </Link>

          <Link
            href="/leaders"
            className="group flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.07] p-3.5 backdrop-blur-md transition hover:border-white/30 hover:bg-white/[0.12] sm:p-4"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-200">
              <Users className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-lg font-extrabold leading-none text-white sm:text-2xl">
                {toBengaliDigits(stats.membersCount)}
              </div>
              <div className="mt-1 truncate text-[11px] font-medium text-emerald-100/80 sm:text-xs">
                কমিটি সদস্য
              </div>
            </div>
          </Link>

          <Link
            href="/notices"
            className="group flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.07] p-3.5 backdrop-blur-md transition hover:border-white/30 hover:bg-white/[0.12] sm:p-4"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E63946]/20 text-rose-200">
              <Bell className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-lg font-extrabold leading-none text-white sm:text-2xl">
                {toBengaliDigits(stats.noticesCount)}
              </div>
              <div className="mt-1 truncate text-[11px] font-medium text-emerald-100/80 sm:text-xs">
                দাপ্তরিক নোটিশ
              </div>
            </div>
          </Link>

          <Link
            href="/programs"
            className="group flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.07] p-3.5 backdrop-blur-md transition hover:border-white/30 hover:bg-white/[0.12] sm:p-4"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-200">
              <CalendarCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-lg font-extrabold leading-none text-white sm:text-2xl">
                {toBengaliDigits(stats.programsCount)}
              </div>
              <div className="mt-1 truncate text-[11px] font-medium text-emerald-100/80 sm:text-xs">
                কর্মসূচি
              </div>
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
}
