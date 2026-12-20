import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Users, ArrowRight, Layers } from "lucide-react";
import {
  getCommitteeMembers,
  getSiteSettings,
} from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildBreadcrumbJsonLd } from "@/lib/seo/schema";
import { buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import { WardLinksStrip } from "@/components/seo/WardLinksStrip";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { sortTopPairFirst } from "@/lib/utils/members";
import { PageBanner } from "@/components/layout/PageBanner";
import {
  EmptyStateCard,
  ErrorStateCard,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";
import { SmartImage } from "@/components/ui/SmartImage";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "কমিটি পরিচিতি",
    description:
      "বাকলিয়া থানা কমিটি ও ওয়ার্ড ইউনিটসমূহের সাংগঠনিক কাঠামো ও নেতৃত্বের পরিচিতি দেখুন।",
    path: "/committee",
    image: heroImg,
    imageAlt: "কমিটি পরিচিতি — এনসিপি বাকলিয়া থানা কমিটি",
    keywords: [
      "এনসিপি কমিটি পরিচিতি",
      "বাকলিয়া থানা কমিটি",
      "NCP Bakalia committee",
      "চট্টগ্রাম এনসিপি কমিটি",
    ],
  });
}

async function CommitteeContent() {
  const [settingsRes, membersRes] = await Promise.all([
    getSiteSettings(),
    getCommitteeMembers(),
  ]);

  if (!settingsRes.isConfigured) {
    return <SetupRequiredBanner context="কমিটি পরিচিতি ও সাংগঠনিক কাঠামো" />;
  }

  if (settingsRes.error) {
    return <ErrorStateCard message={settingsRes.error} />;
  }

  const s = settingsRes.data;
  const members = membersRes.data;
  const units = Array.isArray(s?.committee_units) ? s.committee_units : [];

  if (!s?.committee_intro_content_bn && units.length === 0 && members.length === 0) {
    return (
      <EmptyStateCard
        icon={<Building2 className="h-6 w-6" />}
        title="কমিটি পরিচিতির তথ্য এখনো যুক্ত করা হয়নি"
        description="শীঘ্রই বাকলিয়া থানা কমিটির সাংগঠনিক কাঠামো ও দায়িত্বশীল নেতৃত্বের তালিকা এখানে যুক্ত করা হবে।"
      />
    );
  }

  // Group count by designation_group
  const groupSummary = Array.from(
    members.reduce((acc, member) => {
      const grp = member.designation_group || "কার্যনির্বাহী কমিটি";
      acc.set(grp, (acc.get(grp) ?? 0) + 1);
      return acc;
    }, new Map<string, number>())
  );

  return (
    <div className="space-y-12">
      {/* Committee Overview */}
      {s && (s.committee_intro_title_bn || s.committee_intro_content_bn) && (
      <div className="rounded-3xl border border-[#DBE7E1] bg-white p-5 shadow-xs sm:p-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl space-y-3">
              <span className="inline-flex flex-wrap items-center gap-2 rounded-full bg-[#006A4E]/10 px-3 py-1 text-xs font-bold text-[#006A4E]">
                <Building2 className="h-4 w-4 shrink-0" />
                <span>{s.committee_name_bn} • {s.location_bn}</span>
              </span>
              <h2 className="text-xl font-bold text-[#0D1B16] sm:text-3xl">
                {s.committee_intro_title_bn ||
                  "বাকলিয়া থানা সাংগঠনিক কাঠামো"}
              </h2>
              {s.committee_intro_content_bn && (
                <p className="whitespace-pre-line text-base leading-relaxed text-slate-700">
                  {s.committee_intro_content_bn}
                </p>
              )}
            </div>

            <div className="shrink-0 rounded-2xl border border-[#006A4E]/20 bg-[#F4F8F6] p-5 text-center sm:min-w-[220px]">
              <div className="text-3xl font-bold text-[#006A4E]">
                {toBengaliDigits(members.length)}
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-700">
                সক্রিয় কমিটি সদস্য
              </div>
              <Link
                href="/leaders"
                className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#E63946] hover:underline"
              >
                <span>সম্পূর্ণ তালিকা দেখুন</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Organizational Units / Wards */}
      <WardLinksStrip />
      {units.length > 0 && (
        <div className="space-y-5">
          <div>
            <h2 className="text-2xl font-bold text-[#0D1B16]">
              থানা ও ওয়ার্ড পর্যায়ের সাংগঠনিক ইউনিটসমূহ
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              বাকলিয়া থানার অন্তর্গত সক্রিয় ওয়ার্ড ও সাংগঠনিক সেলসমূহ
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {units.map((unit, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-[#DBE7E1] bg-white p-6 shadow-xs transition hover:border-[#006A4E]/45"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#006A4E]/10 text-[#006A4E]">
                      <Layers className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-bold text-[#0D1B16]">
                      {unit.name}
                    </h3>
                  </div>
                  {unit.status && (
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#006A4E]">
                      {unit.status}
                    </span>
                  )}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {unit.focus}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Designation Groups Breakdown */}
      {groupSummary.length > 0 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-[#0D1B16]">
                কমিটির স্তরভিত্তিক বিন্যাস ও শীর্ষ নেতৃত্ব
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                বর্তমান কমিটির বিভিন্ন স্তরে দায়িত্বপ্রাপ্ত সদস্য সংখ্যা
              </p>
            </div>
            <Link
              href="/leaders"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#004D38]"
            >
              <span>সকল নেতৃবৃন্দ</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {groupSummary.map(([grp, count]) => (
              <div
                key={grp}
                className="rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-5"
              >
                <div className="text-xs font-semibold text-[#006A4E]">
                  সাংগঠনিক স্তর
                </div>
                <div className="mt-1 text-base font-bold text-[#0D1B16]">
                  {grp}
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-sm font-bold text-[#E63946]">
                  <Users className="h-4 w-4" />
                  <span>{toBengaliDigits(count)} জন সদস্য</span>
                </div>
              </div>
            ))}
          </div>

          {/* Top 4 Key Leaders Preview */}
          <div className="grid gap-5 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            {sortTopPairFirst(members)
              .slice(0, 4)
              .map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-3.5 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs"
              >
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#006A4E]/20 bg-[#F4F8F6]">
                  {m.photo_url ? (
                    <SmartImage
                      src={m.photo_url}
                      alt={m.full_name}
                      fill
                      sizes="56px"
                      className="object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#006A4E] font-bold text-white">
                      {m.full_name.trim().charAt(0)}
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[#0D1B16]">
                    {m.full_name}
                  </div>
                  <div className="truncate text-xs font-semibold text-[#E63946]">
                    {m.designation}
                  </div>
                  {m.unit_name && (
                    <div className="truncate text-[11px] text-slate-500">
                      {m.unit_name}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CommitteePage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "হোম", path: "/" },
    { name: "কমিটি পরিচিতি", path: "/committee" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <PageViewTracker pagePath="/committee" pageTitle="কমিটি পরিচিতি" />
      <PageBanner
        badge="সাংগঠনিক কাঠামো"
        title="কমিটি পরিচিতি"
        subtitle="জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটির সাংগঠনিক বিন্যাস ও ওয়ার্ড ইউনিটসমূহ"
        breadcrumbLabel="কমিটি পরিচিতি"
      />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <CommitteeContent />
      </div>
    </>
  );
}
