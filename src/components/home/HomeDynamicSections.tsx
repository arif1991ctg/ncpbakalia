import React from "react";
import Link from "next/link";
import {
  getGalleryImages,
  getPublicCitizenIssues,
  getPublishedNews,
  getPublishedNotices,
  getPublishedPrograms,
} from "@/lib/data/public-queries";
import {
  formatBengaliDate,
  getCategoryStyle,
  getDayMonthPartsBn,
  getProgramStatusMeta,
} from "@/lib/utils/bengali";
import { ArrowRight, Calendar, Clock, MapPin, Newspaper } from "lucide-react";
import { SectionHeading } from "@/components/ui/StateBlocks";
import { FeaturedNewsCard, NewsCard } from "@/components/news/NewsCard";
import { SmartImage } from "@/components/ui/SmartImage";
import { HomeNoticeSpotlight } from "@/components/home/HomeNoticeSpotlight";
import { HomeIssuesClient } from "@/components/home/HomeIssuesClient";

export async function HomeNoticeSpotlightSection() {
  const res = await getPublishedNotices();
  if (!res.isConfigured || res.error || res.data.length === 0) {
    return null;
  }

  const priorityRank = (priority: string) => {
    if (priority === "urgent") return 0;
    if (priority === "important") return 1;
    return 2;
  };

  const prioritized = [...res.data]
    .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority))
    .slice(0, 10);

  return (
    <HomeNoticeSpotlight
      notices={prioritized}
      totalCount={res.data.length}
    />
  );
}

export async function HomeCitizenIssuesSection() {
  const res = await getPublicCitizenIssues();
  if (!res.isConfigured || res.error || res.data.length === 0) {
    return null;
  }

  return (
    <HomeIssuesClient
      issues={res.data.slice(0, 6)}
      totalCount={res.data.length}
    />
  );
}

export async function HomeNewsSection() {
  const res = await getPublishedNews({ limit: 5 });
  if (!res.isConfigured || res.error || res.data.length === 0) {
    return null;
  }

  const items = res.data;
  const featured = items.find((item) => item.is_featured) ?? items[0]!;
  const others = items.filter((item) => item.id !== featured.id);

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
      <SectionHeading
        badge="সংবাদ ও কার্যক্রম"
        title="সর্বশেষ সংবাদ"
        actionHref="/news"
        actionLabel="সকল সংবাদ"
      />

      <div className="mt-5">
        {items.length === 1 && <FeaturedNewsCard article={featured} />}

        {items.length === 2 && (
          <div className="grid gap-4 md:grid-cols-2 sm:gap-5">
            {items.map((article) => (
              <NewsCard key={article.id} article={article} />
            ))}
          </div>
        )}

        {items.length === 3 && (
          <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
            <div className="lg:col-span-7">
              <NewsCard article={featured} />
            </div>
            <div className="flex flex-col gap-3.5 lg:col-span-5">
              {others.slice(0, 2).map((article) => {
                const catStyle = getCategoryStyle(article.category);
                const href = `/news/${encodeURIComponent(article.slug)}`;
                return (
                  <article
                    key={article.id}
                    className="group flex flex-1 flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-2xs transition hover:-translate-y-0.5 hover:border-[#05513A]/45 hover:shadow-md sm:flex-row"
                  >
                    <Link
                      href={href}
                      prefetch={false}
                      className="relative block aspect-[16/9] w-full shrink-0 overflow-hidden bg-[#004D38]/10 sm:aspect-auto sm:w-40"
                    >
                      {article.thumbnail_url ? (
                        <SmartImage
                          src={article.thumbnail_url}
                          alt={article.title}
                          fill
                          sizes="(max-width: 640px) 100vw, 160px"
                          className="object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full min-h-[120px] w-full items-center justify-center bg-[#05513A] text-white/80">
                          <Newspaper className="h-8 w-8" />
                        </div>
                      )}
                    </Link>
                    <div className="flex flex-1 flex-col justify-between gap-2 p-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={`rounded-full border px-2 py-0.5 font-semibold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
                          >
                            {article.category}
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Calendar className="h-3 w-3 text-[#05513A]" />
                            {formatBengaliDate(article.published_at || article.created_at)}
                          </span>
                        </div>
                        <h3 className="line-clamp-2 text-sm font-extrabold leading-snug text-[#0D1B16] group-hover:text-[#05513A] sm:text-base">
                          <Link href={href} prefetch={false}>
                            {article.title}
                          </Link>
                        </h3>
                        <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {article.excerpt}
                        </p>
                      </div>
                      <Link
                        href={href}
                        prefetch={false}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#05513A]"
                      >
                        <span>বিস্তারিত পড়ুন</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {items.length >= 4 && (
          <div className="space-y-5">
            <FeaturedNewsCard article={featured} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
              {others.slice(0, 3).map((article) => (
                <NewsCard key={article.id} article={article} />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export async function HomeNoticesAndProgramsSection() {
  const programsRes = await getPublishedPrograms({ limit: 3 });
  if (!programsRes.isConfigured || programsRes.error || programsRes.data.length === 0) {
    return null;
  }

  return (
    <section className="border-y border-[#E1ECE7] bg-[#F6FAF8] py-7 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge="মাঠ পর্যায়ের উদ্যোগ"
          title="আসন্ন ও সাম্প্রতিক কর্মসূচি"
          actionHref="/programs"
          actionLabel="সব কর্মসূচি"
        />
        <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {programsRes.data.map((program) => {
            const dateParts = getDayMonthPartsBn(program.program_date);
            const statusMeta = getProgramStatusMeta(program.status);

            return (
              <Link
                key={program.id}
                href="/programs"
                prefetch={false}
                className="group flex items-start gap-3.5 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-2xs transition hover:border-[#05513A]/40 hover:shadow-md"
              >
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-[#05513A] text-white sm:h-15 sm:w-15">
                  <span className="text-lg font-bold leading-none">
                    {dateParts.day}
                  </span>
                  <span className="mt-1 text-[10px] font-medium text-emerald-100">
                    {dateParts.month}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold sm:text-[11px] ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                    <span className="truncate text-[11px] font-medium text-slate-500">
                      {program.category}
                    </span>
                  </div>

                  <h3 className="mt-1 line-clamp-1 text-sm font-bold text-[#0D1B16] group-hover:text-[#05513A] sm:text-base">
                    {program.title}
                  </h3>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 sm:text-xs">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-[#C82834]" />
                      {program.venue}
                    </span>
                    {program.time_label && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-[#05513A]" />
                        {program.time_label}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export async function HomeGallerySection() {
  const res = await getGalleryImages({ limit: 4 });
  if (res.error || res.data.length === 0) {
    return null;
  }

  return (
    <section className="border-t border-[#E1ECE7] bg-[#F6FAF8] py-7 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge="দৃশ্যমান মুহূর্ত"
          title="ফটো গ্যালারি"
          actionHref="/gallery"
          actionLabel="সম্পূর্ণ গ্যালারি"
        />

        <div className="mt-5">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            {res.data.map((img) => (
              <Link
                key={img.id}
                href="/gallery"
                prefetch={false}
                className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-[#DBE7E1] bg-white shadow-2xs sm:rounded-2xl"
              >
                <SmartImage
                  src={img.image_url}
                  alt={img.title}
                  fill
                  sizes="(max-width: 768px) 50vw, 25vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#022C20]/85 via-transparent to-transparent opacity-80 transition group-hover:opacity-95" />
                <div className="absolute inset-x-0 bottom-0 p-2.5 text-white sm:p-3.5">
                  <span className="inline-block rounded bg-black/45 px-1.5 py-0.5 text-[9px] font-semibold sm:text-[10px]">
                    {img.category}
                  </span>
                  <h3 className="mt-1 line-clamp-1 text-xs font-bold sm:text-sm">
                    {img.title}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
