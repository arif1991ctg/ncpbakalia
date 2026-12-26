import React, { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, MapPin, UserCheck } from "lucide-react";
import { getProgramById } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { absoluteUrl, buildOgImageUrl, buildPageMetadata, safeJsonLd } from "@/lib/seo/site";
import { formatBengaliDate, getProgramStatusMeta } from "@/lib/utils/bengali";
import { SmartImage } from "@/components/ui/SmartImage";
import { ShareButtons } from "@/components/news/ShareButtons";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { BilingualSeoCard } from "@/components/seo/BilingualSeoCard";
import {
  ErrorStateCard,
  SectionSkeleton,
  SetupRequiredBanner,
} from "@/components/ui/StateBlocks";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const fallbackImg = await getActiveHeroOgImage();
  try {
    const res = await getProgramById(id);
    if (res.data) {
      const p = res.data;
      return buildPageMetadata({
        title: p.title,
        description:
          p.description.slice(0, 160).replace(/\s+/g, " ").trim() ||
          "এনসিপি বাকলিয়া থানা কমিটির সাংগঠনিক কর্মসূচি।",
        path: `/programs/${encodeURIComponent(p.id)}`,
        image: p.image_url || fallbackImg,
        imageAlt: p.title,
        type: "article",
        publishedTime: p.created_at,
        keywords: p.seo_keywords ?? undefined,
      });
    }
  } catch {
    // Fallback below
  }

  return buildPageMetadata({
    title: "সাংগঠনিক কর্মসূচি",
    description: "জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা কমিটির কর্মসূচি বিস্তারিত।",
    path: `/programs/${encodeURIComponent(id)}`,
    image: fallbackImg,
  });
}

async function ProgramDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const res = await getProgramById(id);

  if (!res.isConfigured) {
    return <SetupRequiredBanner context="সাংগঠনিক কর্মসূচি" />;
  }
  if (res.error) {
    return <ErrorStateCard message={res.error} />;
  }
  const program = res.data;
  if (!program) {
    notFound();
  }

  const statusMeta = getProgramStatusMeta(program.status);
  const programUrl = absoluteUrl(`/programs/${encodeURIComponent(program.id)}`);
  const eventJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "কর্মসূচি", item: absoluteUrl("/programs") },
          { "@type": "ListItem", position: 3, name: program.title, item: programUrl },
        ],
      },
      {
        "@type": "Event",
        name: program.title,
        ...(program.seo_title_en
          ? { alternateName: program.seo_title_en }
          : {}),
        description: program.description,
        ...(program.seo_keywords?.length
          ? { keywords: program.seo_keywords.join(", ") }
          : {}),
        startDate: program.program_date,
        url: programUrl,
        inLanguage: ["bn-BD", "en"],
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        location: {
          "@type": "Place",
          name: program.venue,
          address: {
            "@type": "PostalAddress",
            addressLocality: "Bakalia, Chattogram",
            addressCountry: "BD",
          },
        },
        organizer: {
          "@type": "Organization",
          name: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
          url: absoluteUrl("/"),
        },
        ...(program.image_url ? { image: [buildOgImageUrl(program.image_url)] } : {}),
      },
    ],
  };

  return (
    <article className="mx-auto max-w-4xl space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(eventJsonLd) }}
      />
      <PageViewTracker
        pagePath={`/programs/${encodeURIComponent(program.id)}`}
        pageTitle={program.title}
      />

      <div>
        <Link
          href="/programs"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-1.5 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] hover:bg-[#006A4E] hover:text-white sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>সকল কর্মসূচিতে ফিরে যান</span>
        </Link>
      </div>

      {program.image_url && (
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-3xl border border-[#DBE7E1] bg-slate-100 shadow-sm">
          <SmartImage
            src={program.image_url}
            alt={program.title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 896px"
            className="object-cover"
          />
        </div>
      )}

      <div className="space-y-5 rounded-3xl border border-[#DBE7E1] bg-white p-5 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}>
            {statusMeta.label}
          </span>
          <span className="rounded-full bg-[#006A4E]/10 px-3 py-0.5 text-xs font-semibold text-[#006A4E]">
            {program.category}
          </span>
        </div>

        <h1 className="text-2xl font-bold leading-snug text-[#0D1B16] sm:text-3xl">
          {program.title}
        </h1>

        <div className="grid gap-3 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-4 text-sm text-slate-700 sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-[#006A4E]" />
            <span>{formatBengaliDate(program.program_date, { includeWeekday: true })}</span>
          </div>
          {program.time_label && (
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-[#006A4E]" />
              <span>{program.time_label}</span>
            </div>
          )}
          <div className="flex items-center gap-2 sm:col-span-2">
            <MapPin className="h-4 w-4 shrink-0 text-[#E63946]" />
            <span>{program.venue}</span>
          </div>
          {program.organizer && (
            <div className="flex items-center gap-2 sm:col-span-2">
              <UserCheck className="h-4 w-4 shrink-0 text-[#006A4E]" />
              <span>আয়োজক: {program.organizer}</span>
            </div>
          )}
        </div>

        <p className="whitespace-pre-line text-base leading-[1.85] text-[#1A2823]">
          {program.description}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <ShareButtons title={program.title} />
          <div className="flex flex-wrap gap-2 text-xs">
            <Link
              href="/join"
              prefetch={false}
              className="rounded-lg bg-[#006A4E] px-3 py-1.5 font-semibold text-white transition hover:bg-[#004D38]"
            >
              Join NCP
            </Link>
            <Link
              href="/notices"
              prefetch={false}
              className="rounded-lg border border-[#DBE7E1] bg-[#F4F8F6] px-3 py-1.5 font-semibold text-[#004D38] transition hover:border-[#006A4E]"
            >
              নোটিশ বোর্ড
            </Link>
          </div>
        </div>
      </div>

      <BilingualSeoCard
        titleEn={program.seo_title_en}
        descriptionEn={program.seo_description_en}
        keywords={program.seo_keywords}
      />
    </article>
  );
}

export default function ProgramDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Suspense fallback={<SectionSkeleton cards={1} />}>
        <ProgramDetailContent params={params} />
      </Suspense>
    </div>
  );
}
