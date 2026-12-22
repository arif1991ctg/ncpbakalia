import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CheckCircle2,
  LifeBuoy,
  MapPin,
  PhoneCall,
  UserPlus,
  Users,
  Bell,
} from "lucide-react";
import { getPublicCitizenIssues } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { absoluteUrl, buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import { BAKALIA_WARDS, getBakaliaWardBySlug } from "@/lib/seo/wards";
import { CITIZEN_ISSUE_STATUS_META } from "@/lib/issues/constants";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { getPublicVoterDemographics } from "@/lib/data/voter-demographics";
import {
  aggregateDemographics,
  formatIsoDateBnEn,
} from "@/lib/voters/demographics";
import { PageBanner } from "@/components/layout/PageBanner";
import { WardLinksStrip } from "@/components/seo/WardLinksStrip";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { WardVoterStatsCard } from "@/components/voters/WardVoterStatsCard";

export function generateStaticParams() {
  return BAKALIA_WARDS.map((w) => ({ ward: w.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ward: string }>;
}): Promise<Metadata> {
  const { ward: slug } = await params;
  const ward = getBakaliaWardBySlug(slug);
  const [heroImg, voterStats] = await Promise.all([
    getActiveHeroOgImage(),
    getPublicVoterDemographics(),
  ]);
  if (!ward) {
    return buildPageMetadata({
      title: "ওয়ার্ড তথ্য",
      description: "বাকলিয়া থানা কমিটির ওয়ার্ডভিত্তিক তথ্য ও নাগরিক সেবা।",
      path: `/ward/${encodeURIComponent(slug)}`,
      image: heroImg,
      noIndex: true,
    });
  }

  let voterSnippet = "";
  if (voterStats) {
    const agg = aggregateDemographics(voterStats, {
      ward: Number(ward.slug),
      gender: "all",
    });
    if (agg.officialTotal > 0) {
      voterSnippet = ` মোট ভোটার: ${toBengaliDigits(
        agg.officialTotal.toLocaleString("en-IN")
      )} (পুরুষ ${toBengaliDigits(
        agg.officialMale.toLocaleString("en-IN")
      )}, নারী ${toBengaliDigits(
        agg.officialFemale.toLocaleString("en-IN")
      )}) — হালনাগাদ ${formatIsoDateBnEn(voterStats.published_date, "bn")}।`;
    }
  }

  return buildPageMetadata({
    title: `${ward.nameBn} — নাগরিক সেবা ও ভোটার তথ্য`,
    description: `${ward.nameBn}, বাকলিয়া থানা, চট্টগ্রাম — নাগরিক সমস্যা, জরুরি হেল্পলাইন, এনসিপি সদস্যপদ ও ভোটার পরিসংখ্যান।${voterSnippet}`,
    path: `/ward/${ward.slug}`,
    image: heroImg,
    imageAlt: `${ward.nameBn} — এনসিপি বাকলিয়া থানা কমিটি`,
    keywords: [...ward.keywords, `${ward.shortNameBn} ভোটার সংখ্যা`],
  });
}

async function WardPublicIssues({
  issueValue,
  wardNameBn,
}: {
  issueValue: string;
  wardNameBn: string;
}) {
  const issuesRes = await getPublicCitizenIssues();
  const wardIssues = issuesRes.data
    .filter((item) => item.ward === issueValue)
    .slice(0, 6);

  const resolvedCount = issuesRes.data.filter(
    (i) => i.ward === issueValue && i.status === "resolved"
  ).length;
  const totalCount = issuesRes.data.filter((i) => i.ward === issueValue).length;

  return (
    <section className="space-y-4 rounded-3xl border border-[#DBE7E1] bg-white p-5 shadow-xs sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0D1B16] sm:text-xl">
            {wardNameBn}-এর সাম্প্রতিক নাগরিক সমস্যা
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
            মোট প্রতিবেদন: {toBengaliDigits(totalCount)}টি • সমাধান হয়েছে:{" "}
            {toBengaliDigits(resolvedCount)}টি
          </p>
        </div>
        <Link
          href="/issues?report=1"
          prefetch={false}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#004D38] sm:text-sm"
        >
          <LifeBuoy className="h-4 w-4" />
          <span>সমস্যা জানান</span>
        </Link>
      </div>

      {wardIssues.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DBE7E1] bg-[#F4F8F6]/70 px-4 py-6 text-center text-sm text-slate-600">
          এই ওয়ার্ডে এখনো কোনো প্রকাশ্য নাগরিক সমস্যা তালিকাভুক্ত হয়নি। এলাকার যেকোনো সমস্যা জানাতে উপরের &ldquo;সমস্যা জানান&rdquo; বাটনে ক্লিক করুন।
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {wardIssues.map((issue) => {
            const st = CITIZEN_ISSUE_STATUS_META[issue.status];
            return (
              <Link
                key={issue.id}
                href="/issues"
                prefetch={false}
                className="flex flex-col gap-2 rounded-2xl border border-[#DBE7E1] bg-[#F9FCFA] p-4 transition hover:border-[#006A4E]/50"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#006A4E]">
                    {issue.category}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${st.badgeClass}`}
                  >
                    {st.labelBn}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#0D1B16]">{issue.title}</h3>
                <div className="mt-auto flex items-center justify-between text-[11px] text-slate-500">
                  <span className="truncate">{issue.area_name}</span>
                  <span className="shrink-0">{formatBengaliDate(issue.created_at)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default async function WardDetailPage({
  params,
}: {
  params: Promise<{ ward: string }>;
}) {
  const { ward: slug } = await params;
  const ward = getBakaliaWardBySlug(slug);
  if (!ward) {
    notFound();
  }

  const pageUrl = absoluteUrl(`/ward/${ward.slug}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "কমিটি পরিচিতি", item: absoluteUrl("/committee") },
          { "@type": "ListItem", position: 3, name: ward.nameBn, item: pageUrl },
        ],
      },
      {
        "@type": "WebPage",
        name: `${ward.nameBn} — এনসিপি বাকলিয়া থানা কমিটি`,
        url: pageUrl,
        description: ward.summaryBn,
        inLanguage: "bn-BD",
        about: {
          "@type": "AdministrativeArea",
          name: `${ward.nameBn} (${ward.nameEn})`,
          containedInPlace: {
            "@type": "AdministrativeArea",
            name: "বাকলিয়া থানা, চট্টগ্রাম মহানগর, বাংলাদেশ",
          },
        },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <PageViewTracker
        pagePath={`/ward/${ward.slug}`}
        pageTitle={`${ward.nameBn} — এনসিপি বাকলিয়া`}
      />

      <PageBanner
        badge={`বাকলিয়া থানা • ${ward.nameEn}`}
        title={ward.nameBn}
        subtitle={`চট্টগ্রাম মহানগরীর ${ward.nameBn}-এ এনসিপি বাকলিয়া থানা কমিটির কার্যক্রম, নাগরিক সমস্যা ও জরুরি সেবা।`}
        breadcrumbLabel={ward.shortNameBn}
      />

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <section className="rounded-3xl border border-[#DBE7E1] bg-white p-5 shadow-xs sm:p-8">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#006A4E]/10 px-3 py-1 text-xs font-bold text-[#006A4E]">
            <MapPin className="h-3.5 w-3.5 text-[#E63946]" />
            <span>চট্টগ্রাম সিটি কর্পোরেশন • বাকলিয়া থানা</span>
          </div>
          <p className="mt-4 max-w-4xl text-sm leading-relaxed text-slate-700 sm:text-base">
            {ward.summaryBn}
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {ward.focusPointsBn.map((point, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-3.5 text-xs font-medium text-[#0D1B16] sm:text-sm"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#006A4E]" />
                <span>{point}</span>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link
              href="/join"
              prefetch={false}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#004D38] sm:text-sm"
            >
              <UserPlus className="h-4 w-4" />
              <span>Join NCP — সদস্য হোন</span>
            </Link>
            <Link
              href="/emergency"
              prefetch={false}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E63946]/30 bg-rose-50 px-4 py-2.5 text-xs font-bold text-[#C82834] transition hover:bg-[#C82834] hover:text-white sm:text-sm"
            >
              <PhoneCall className="h-4 w-4" />
              <span>জরুরি সেবা ও হেল্পলাইন</span>
            </Link>
            <Link
              href="/leaders"
              prefetch={false}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-white px-4 py-2.5 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] sm:text-sm"
            >
              <Users className="h-4 w-4" />
              <span>কমিটি নেতৃবৃন্দ</span>
            </Link>
            <Link
              href="/notices"
              prefetch={false}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-white px-4 py-2.5 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] sm:text-sm"
            >
              <Bell className="h-4 w-4" />
              <span>নোটিশ বোর্ড</span>
            </Link>
          </div>
        </section>

        <WardVoterStatsCard
          wardNumber={Number(ward.slug)}
          wardNameBn={ward.nameBn}
        />

        <WardPublicIssues
          issueValue={ward.issueValue}
          wardNameBn={ward.nameBn}
        />

        <WardLinksStrip activeSlug={ward.slug} heading="অন্যান্য ওয়ার্ড দেখুন" />
      </div>
    </>
  );
}
