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
  Shield,
} from "lucide-react";
import {
  getHeroSettings,
  getOrganizationStats,
} from "@/lib/data/public-queries";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { SmartImage } from "@/components/ui/SmartImage";
import { SetupRequiredBanner } from "@/components/ui/StateBlocks";

export async function HeroSection() {
  const [heroRes, stats] = await Promise.all([
    getHeroSettings(),
    getOrganizationStats(),
  ]);

  const hero = heroRes.data;
  const overlayOpacity = hero?.overlay_opacity ?? 0.78;
  const bgUrl = hero?.background_image_url;

  return (
    <section className="relative overflow-hidden bg-[#003829] text-white">
      {/* Dynamic Background Image from Database */}
      {bgUrl ? (
        <div className="absolute inset-0">
          <SmartImage
            src={bgUrl}
            alt={hero?.title || "এনসিপি বাকলিয়া থানা কমিটি"}
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="ncp-civic-pattern absolute inset-0 bg-gradient-to-br from-[#003325] via-[#006A4E] to-[#004D38]"
        />
      )}

      {/* Subtle Deep Green & Red Civic Overlay */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background: `linear-gradient(125deg, rgba(0, 51, 37, ${Math.min(
            0.94,
            overlayOpacity + 0.08
          )}) 0%, rgba(0, 106, 78, ${overlayOpacity}) 55%, rgba(0, 56, 41, ${Math.min(
            0.92,
            overlayOpacity + 0.06
          )}) 100%)`,
        }}
      />

      {/* Subtle Red Crescent/Arc Accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#E63946]/18 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-emerald-400/12 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-9 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        {!heroRes.isConfigured && (
          <div className="mb-8">
            <SetupRequiredBanner context="হোমপেজের হিরো ব্যানার, সংবাদ ও অন্যান্য সকল ডায়নামিক তথ্য" />
          </div>
        )}

        <div className="grid items-center gap-7 sm:gap-10 lg:grid-cols-12">
          {/* Left Hero Copy */}
          <div className="animate-fade-up min-w-0 space-y-5 sm:space-y-6 lg:col-span-8">
            {/* Official NCP Pill */}
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-emerald-50 backdrop-blur-sm sm:px-4 sm:py-1.5 sm:text-sm">
              <span className="h-2 w-2 rounded-full bg-[#E63946]" />
              <span>
                {hero?.badge_text ||
                  "জাতীয় নাগরিক পার্টি (এনসিপি) • চট্টগ্রাম মহানগর"}
              </span>
            </div>

            {hero ? (
              <>
                <div className="space-y-2.5 sm:space-y-3">
                  {hero.subtitle && (
                    <p className="text-sm font-bold tracking-wide text-emerald-200 sm:text-lg">
                      {hero.subtitle}
                    </p>
                  )}
                  <h1 className="text-[26px] font-bold leading-[1.24] tracking-tight text-white sm:text-4xl lg:text-5xl">
                    {hero.title}
                  </h1>
                </div>

                {hero.description && (
                  <p className="max-w-2xl text-sm leading-relaxed text-emerald-50/90 sm:text-lg">
                    {hero.description}
                  </p>
                )}
              </>
            ) : (
              <div className="space-y-2.5 sm:space-y-3">
                <p className="text-sm font-bold tracking-wide text-emerald-200 sm:text-lg">
                  বাকলিয়া থানা কমিটি — চট্টগ্রাম মহানগর, বাংলাদেশ
                </p>
                <h1 className="text-[26px] font-bold leading-[1.24] tracking-tight text-white sm:text-4xl lg:text-5xl">
                  জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি
                </h1>
                <p className="max-w-2xl rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-emerald-100">
                  {heroRes.isConfigured
                    ? "হিরো ব্যানারের শিরোনাম ও সাংগঠনিক বার্তা এখনো ডাটাবেসে যুক্ত করা হয়নি। এডমিন ড্যাশবোর্ড থেকে হিরো ব্যানার সেট করুন।"
                    : "ডাটাবেস সংযোগ করার পর এডমিন ড্যাশবোর্ড থেকে এই হিরো ব্যানারের ছবি, শিরোনাম ও বার্তা সরাসরি পরিবর্তন করা যাবে।"}
                </p>
              </div>
            )}

            {/* Required 3 CTA Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1 sm:gap-3.5 sm:pt-2">
              <Link
                href="/about"
                className="inline-flex min-h-[44px] flex-1 basis-[calc(50%-0.35rem)] items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-xs font-bold text-[#004D38] shadow-md transition hover:-translate-y-0.5 hover:bg-emerald-50 sm:flex-initial sm:basis-auto sm:gap-2 sm:px-5 sm:py-3 sm:text-base"
              >
                <Info className="h-4 w-4 shrink-0 text-[#006A4E]" />
                <span className="truncate">{hero?.cta_about_label || "আমাদের সম্পর্কে"}</span>
              </Link>

              <Link
                href="/news"
                className="inline-flex min-h-[44px] flex-1 basis-[calc(50%-0.35rem)] items-center justify-center gap-1.5 rounded-xl bg-[#E63946] px-3.5 py-2.5 text-xs font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#C81E2B] sm:flex-initial sm:basis-auto sm:gap-2 sm:px-5 sm:py-3 sm:text-base"
              >
                <Newspaper className="h-4 w-4 shrink-0" />
                <span className="truncate">{hero?.cta_news_label || "সর্বশেষ সংবাদ"}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              </Link>

              <Link
                href="/contact"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/35 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-white hover:bg-white/20 sm:w-auto sm:px-5 sm:py-3 sm:text-base"
              >
                <PhoneCall className="h-4 w-4 shrink-0" />
                <span>{hero?.cta_contact_label || "যোগাযোগ করুন"}</span>
              </Link>
            </div>
          </div>

          {/* Right Civic Snapshot Card (Live DB Counts) */}
          <div className="min-w-0 lg:col-span-4">
            <div className="rounded-2xl border border-white/15 bg-[#002B1F]/75 p-4 shadow-2xl backdrop-blur-md sm:p-6">
              <div className="mb-3.5 flex items-center justify-between border-b border-white/15 pb-3 sm:mb-4">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 shrink-0 text-[#E63946] sm:h-5 sm:w-5" />
                  <h2 className="text-sm font-bold text-white sm:text-base">
                    সাংগঠনিক তথ্যচিত্র
                  </h2>
                </div>
                <span className="rounded-full bg-[#006A4E] px-2.5 py-0.5 text-[11px] font-semibold text-emerald-100">
                  লাইভ ডাটা
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <Link
                  href="/news"
                  className="group rounded-xl border border-white/10 bg-white/5 p-3 transition hover:border-white/25 hover:bg-white/10 sm:p-3.5"
                >
                  <div className="flex items-center justify-between text-emerald-200">
                    <Newspaper className="h-4 w-4" />
                    <ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                  </div>
                  <div className="mt-1.5 text-xl font-bold text-white sm:mt-2 sm:text-2xl">
                    {toBengaliDigits(stats.newsCount)}
                  </div>
                  <div className="text-[11px] text-emerald-100/80 sm:text-xs">প্রকাশিত সংবাদ</div>
                </Link>

                <Link
                  href="/leaders"
                  className="group rounded-xl border border-white/10 bg-white/5 p-3 transition hover:border-white/25 hover:bg-white/10 sm:p-3.5"
                >
                  <div className="flex items-center justify-between text-emerald-200">
                    <Users className="h-4 w-4" />
                    <ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                  </div>
                  <div className="mt-1.5 text-xl font-bold text-white sm:mt-2 sm:text-2xl">
                    {toBengaliDigits(stats.membersCount)}
                  </div>
                  <div className="text-[11px] text-emerald-100/80 sm:text-xs">কমিটি সদস্য</div>
                </Link>

                <Link
                  href="/notices"
                  className="group rounded-xl border border-white/10 bg-white/5 p-3 transition hover:border-white/25 hover:bg-white/10 sm:p-3.5"
                >
                  <div className="flex items-center justify-between text-[#E63946]">
                    <Bell className="h-4 w-4" />
                    <ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                  </div>
                  <div className="mt-1.5 text-xl font-bold text-white sm:mt-2 sm:text-2xl">
                    {toBengaliDigits(stats.noticesCount)}
                  </div>
                  <div className="text-[11px] text-emerald-100/80 sm:text-xs">দাপ্তরিক নোটিশ</div>
                </Link>

                <Link
                  href="/programs"
                  className="group rounded-xl border border-white/10 bg-white/5 p-3 transition hover:border-white/25 hover:bg-white/10 sm:p-3.5"
                >
                  <div className="flex items-center justify-between text-emerald-200">
                    <CalendarCheck className="h-4 w-4" />
                    <ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                  </div>
                  <div className="mt-1.5 text-xl font-bold text-white sm:mt-2 sm:text-2xl">
                    {toBengaliDigits(stats.programsCount)}
                  </div>
                  <div className="text-[11px] text-emerald-100/80 sm:text-xs">কর্মসূচি</div>
                </Link>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl bg-white/5 px-3.5 py-2.5 text-xs text-emerald-100">
                <span>সাংগঠনিক ইউনিট পরিচিতি</span>
                <Link
                  href="/committee"
                  className="font-bold text-white underline-offset-4 hover:underline"
                >
                  কমিটি দেখুন →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
