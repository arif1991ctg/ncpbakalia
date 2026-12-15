import React from "react";
import Link from "next/link";
import {
  MapPin,
  Clock,
  ArrowRight,
  Users,
  FileText,
  PhoneCall,
} from "lucide-react";
import {
  formatTelHref,
  isCallablePhone,
  sortTopPairFirst,
} from "@/lib/utils/members";
import {
  getCommitteeMembers,
  getGalleryImages,
  getPublishedNews,
  getPublishedNotices,
  getPublishedPrograms,
  getSiteSettings,
} from "@/lib/data/public-queries";
import { NEWS_CATEGORIES } from "@/types/database";
import {
  getDayMonthPartsBn,
  getProgramStatusMeta,
} from "@/lib/utils/bengali";
import { SectionHeading } from "@/components/ui/StateBlocks";
import { FeaturedNewsCard, NewsCard } from "@/components/news/NewsCard";
import { SmartImage } from "@/components/ui/SmartImage";
import { HomeNoticeSpotlight } from "@/components/home/HomeNoticeSpotlight";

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
    .slice(0, 4);

  return <HomeNoticeSpotlight notices={prioritized} />;
}

export async function HomeNewsSection() {
  const res = await getPublishedNews({ limit: 7 });
  if (!res.isConfigured || res.error || res.data.length === 0) {
    return null;
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <SectionHeading
        badge="সংবাদ ও রাজনৈতিক আপডেট"
        title="সর্বশেষ সংবাদ ও সাংগঠনিক কার্যক্রম"
        subtitle="জাতীয় রাজনীতি, এনসিপি সংবাদ এবং চট্টগ্রাম ও বাকলিয়া থানার সর্বশেষ সাংগঠনিক খবরাখবর"
        actionHref="/news"
        actionLabel="সকল সংবাদ দেখুন"
      />

      {/* Category Quick Filter Pills */}
      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1 sm:mt-6 sm:flex-wrap sm:overflow-visible sm:pb-0">
        <Link
          href="/news"
          className="shrink-0 whitespace-nowrap rounded-full border border-[#006A4E] bg-[#006A4E] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#004D38]"
        >
          সকল সংবাদ
        </Link>
        {NEWS_CATEGORIES.map((category) => (
          <Link
            key={category}
            href={`/news?category=${encodeURIComponent(category)}`}
            className="shrink-0 whitespace-nowrap rounded-full border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-1.5 text-xs font-semibold text-[#004D38] transition hover:border-[#006A4E] hover:bg-[#006A4E]/10"
          >
            {category}
          </Link>
        ))}
      </div>

      <div className="mt-6">
        <div className="space-y-6 sm:space-y-8">
          {/* Featured News */}
          {(() => {
            const featured =
              res.data.find((item) => item.is_featured) ?? res.data[0];
            const others = res.data
              .filter((item) => item.id !== featured.id)
              .slice(0, 6);

            return (
              <>
                <FeaturedNewsCard article={featured} />
                {others.length > 0 && (
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {others.map((article) => (
                      <NewsCard key={article.id} article={article} />
                    ))}
                  </div>
                )}
              </>
            );
          })()}
        </div>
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
    <section className="border-y border-[#DBE7E1] bg-[#F4F8F6] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge="মাঠ পর্যায়ের উদ্যোগ"
          title="কর্মসূচি ও সভা"
          actionHref="/programs"
          actionLabel="সব কর্মসূচি"
        />
        <div className="mt-5 grid gap-3.5 sm:mt-6 sm:grid-cols-2 lg:grid-cols-3">
          {programsRes.data.map((program) => {
            const dateParts = getDayMonthPartsBn(program.program_date);
            const statusMeta = getProgramStatusMeta(program.status);

            return (
              <Link
                key={program.id}
                href="/programs"
                className="group flex items-start gap-3.5 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs transition hover:border-[#006A4E]/40 hover:shadow-md"
              >
                {/* Bengali Calendar Tile */}
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-[#006A4E]/20 bg-[#006A4E] text-white shadow-xs sm:h-16 sm:w-16">
                  <span className="text-lg font-bold leading-none sm:text-xl">
                    {dateParts.day}
                  </span>
                  <span className="mt-1 text-[10px] font-medium text-emerald-100 sm:text-[11px]">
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

                  <h3 className="mt-1 line-clamp-1 text-sm font-bold text-[#0D1B16] group-hover:text-[#006A4E] sm:text-base">
                    {program.title}
                  </h3>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 sm:text-xs">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-[#E63946]" />
                      {program.venue}
                    </span>
                    {program.time_label && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-[#006A4E]" />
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

export async function HomeAboutVisionSection() {
  const { data: settings, error } = await getSiteSettings();
  if (error || !settings || (!settings.about_content_bn && !settings.mission_bn)) {
    return null;
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-gradient-to-br from-[#004D38] via-[#006A4E] to-[#003829] p-5 text-white shadow-lg sm:rounded-3xl sm:p-9">
        <div className="grid items-center gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-3 sm:space-y-4 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-100">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E63946]" />
              আমাদের আদর্শ ও অঙ্গীকার
            </div>
            <h2 className="text-xl font-bold leading-snug sm:text-3xl">
              {settings.about_title_bn ||
                "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি"}
            </h2>
            {settings.about_subtitle_bn && (
              <p className="text-xs font-semibold text-emerald-200 sm:text-base">
                {settings.about_subtitle_bn}
              </p>
            )}
            {settings.about_content_bn && (
              <p className="line-clamp-3 text-xs leading-relaxed text-emerald-50/90 sm:line-clamp-4 sm:text-base">
                {settings.about_content_bn}
              </p>
            )}
            <div className="flex flex-wrap gap-2.5 pt-1 sm:gap-3">
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#004D38] transition hover:bg-emerald-50 sm:py-2.5 sm:text-sm"
              >
                <span>আমাদের সম্পর্কে জানুন</span>
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </Link>
              <Link
                href="/committee"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20 sm:py-2.5 sm:text-sm"
              >
                <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>কমিটি পরিচিতি</span>
              </Link>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1 lg:gap-4">
            {settings.mission_bn && (
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm sm:rounded-2xl sm:p-5">
                <h3 className="text-xs font-bold text-emerald-200 sm:text-sm">
                  আমাদের লক্ষ্য (Mission)
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-white/95 sm:mt-1.5 sm:text-sm">
                  {settings.mission_bn}
                </p>
              </div>
            )}
            {settings.vision_bn && (
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm sm:rounded-2xl sm:p-5">
                <h3 className="text-xs font-bold text-emerald-200 sm:text-sm">
                  আমাদের রূপকল্প (Vision)
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-white/95 sm:mt-1.5 sm:text-sm">
                  {settings.vision_bn}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export async function HomeLeadersSection() {
  const res = await getCommitteeMembers();
  const topLeaders = sortTopPairFirst(res.data).slice(0, 4);
  if (res.error || topLeaders.length === 0) {
    return null;
  }

  return (
    <section className="mx-auto max-w-7xl px-4 pb-8 pt-2 sm:px-6 sm:pb-12 lg:px-8">
      <SectionHeading
        badge="বাকলিয়া থানা নেতৃত্ব"
        title="কমিটি নেতৃবৃন্দ"
        subtitle="চট্টগ্রাম মহানগরীর বাকলিয়া থানা কমিটির দায়িত্বশীল নেতৃবৃন্দ ও সংগঠকবৃন্দ"
        actionHref="/leaders"
        actionLabel="সকল নেতৃবৃন্দ"
      />

      <div className="mt-5 sm:mt-7">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-4">
          {topLeaders.map((member) => (
            <div
              key={member.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-[#DBE7E1] bg-white shadow-xs transition hover:-translate-y-1 hover:border-[#006A4E]/40 hover:shadow-lg sm:rounded-2xl"
            >
              <div className="relative aspect-[4/4.2] w-full overflow-hidden bg-[#F4F8F6]">
                {member.photo_url ? (
                  <SmartImage
                    src={member.photo_url}
                    alt={member.full_name}
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="object-cover object-top transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#006A4E]/15 to-[#004D38]/20 text-[#006A4E]">
                    <Users className="h-10 w-10 opacity-60 sm:h-12 sm:w-12" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#003325]/90 via-[#003325]/40 to-transparent p-2.5 pt-8 text-white sm:p-4 sm:pt-10">
                  <span className="inline-block rounded bg-[#E63946] px-1.5 py-0.5 text-[10px] font-bold sm:px-2 sm:text-[11px]">
                    {member.designation}
                  </span>
                </div>
              </div>
              <div className="flex flex-1 flex-col p-2.5 sm:p-4">
                <h3 className="line-clamp-2 text-xs font-bold leading-snug text-[#0D1B16] sm:text-base">
                  {member.full_name}
                </h3>
                {member.unit_name && (
                  <p className="mt-0.5 line-clamp-1 text-[10px] font-medium text-[#006A4E] sm:text-xs">
                    {member.unit_name}
                  </p>
                )}
                {member.phone && (
                  <div className="mt-auto pt-2 sm:pt-3">
                    <div className="flex flex-col gap-1.5 rounded-lg border border-[#006A4E]/15 bg-[#F4F8F6] p-1.5 sm:gap-2 sm:rounded-xl sm:p-2.5">
                      <span className="truncate text-xs font-extrabold tracking-wide text-[#004D38] tabular-nums sm:text-base">
                        {member.phone}
                      </span>
                      {isCallablePhone(member.phone) ? (
                        <a
                          href={formatTelHref(member.phone)}
                          className="inline-flex w-full items-center justify-center gap-1 rounded-md bg-[#006A4E] px-2 py-1 text-[11px] font-bold text-white transition hover:bg-[#004D38] sm:gap-1.5 sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-xs"
                        >
                          <PhoneCall className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                          <span>কল করুন</span>
                        </a>
                      ) : (
                        <span className="inline-flex w-full items-center justify-center rounded-md border border-[#DBE7E1] bg-white px-2 py-1 text-[10px] font-semibold text-slate-500 sm:rounded-lg sm:text-xs">
                          নম্বর অপ্রকাশিত
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export async function HomeGallerySection() {
  const res = await getGalleryImages({ limit: 6 });
  if (res.error || res.data.length === 0) {
    return null;
  }

  return (
    <section className="border-t border-[#DBE7E1] bg-[#F4F8F6] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge="দৃশ্যমান মুহূর্ত"
          title="ফটো গ্যালারি"
          subtitle="বাকলিয়া থানায় অনুষ্ঠিত সভা, জনসংযোগ ও সাংগঠনিক কার্যক্রমের স্থিরচিত্র"
          actionHref="/gallery"
          actionLabel="সম্পূর্ণ গ্যালারি"
        />

        <div className="mt-5 sm:mt-7">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {res.data.map((img) => (
              <Link
                key={img.id}
                href="/gallery"
                className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-[#DBE7E1] bg-white shadow-xs sm:aspect-[16/10] sm:rounded-2xl"
              >
                <SmartImage
                  src={img.image_url}
                  alt={img.title}
                  fill
                  sizes="(max-width: 768px) 50vw, 33vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#003325]/90 via-transparent to-transparent opacity-85 transition group-hover:opacity-100" />
                <div className="absolute inset-x-0 bottom-0 p-2.5 text-white sm:p-4">
                  <span className="inline-block rounded bg-[#006A4E]/90 px-1.5 py-0.5 text-[9px] font-semibold sm:px-2 sm:text-[10px]">
                    {img.category}
                  </span>
                  <h3 className="mt-1 line-clamp-1 text-xs font-bold sm:text-base">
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
