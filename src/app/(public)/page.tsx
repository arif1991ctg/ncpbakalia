import React, { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, PhoneCall } from "lucide-react";
import { HeroSection } from "@/components/home/HeroSection";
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

export const metadata: Metadata = {
  title: "হোম | জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
  description:
    "জাতীয় নাগরিক পার্টি (এনসিপি) – বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর, বাংলাদেশের অফিসিয়াল পোর্টাল।",
};

export default function HomePage() {
  return (
    <>
      <PageViewTracker pagePath="/" pageTitle="হোম | এনসিপি বাকলিয়া" />

      {/* Dynamic Hero Banner */}
      <Suspense
        fallback={
          <div className="min-h-[480px] animate-pulse bg-[#004D38]" />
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
      <section className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-[#DBE7E1] bg-gradient-to-r from-[#F4F8F6] via-white to-emerald-50/70 p-8 shadow-xs md:flex-row md:items-center">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#E63946]/10 px-3 py-1 text-xs font-bold text-[#C81E2B]">
                জনসম্পৃক্ততা ও নাগরিক মতামত
              </span>
              <h2 className="text-2xl font-bold text-[#0D1B16] sm:text-3xl">
                বাকলিয়ার উন্নয়নে আপনার মতামত ও অংশগ্রহণ জরুরি
              </h2>
              <p className="text-sm text-slate-600 sm:text-base">
                নাগরিক সমস্যা, সাংগঠনিক পরামর্শ কিংবা কমিটিতে যুক্ত হতে চাইলে সরাসরি
                আমাদের সাথে যোগাযোগ করুন।
              </p>
            </div>
            <Link
              href="/contact"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#006A4E] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#004D38]"
            >
              <PhoneCall className="h-4 w-4" />
              <span>যোগাযোগ করুন</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
