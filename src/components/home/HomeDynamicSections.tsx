import React from "react";
import Link from "next/link";
import {
  Bell,
  Calendar,
  MapPin,
  Clock,
  ArrowRight,
  Users,
  Image as ImageIcon,
  Newspaper,
  FileText,
  Compass,
  PhoneCall,
} from "lucide-react";
import { formatTelHref, sortTopPairFirst } from "@/lib/utils/members";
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
  formatBengaliDate,
  getDayMonthPartsBn,
  getPriorityMeta,
  getProgramStatusMeta,
} from "@/lib/utils/bengali";
import {
  EmptyStateCard,
  ErrorStateCard,
  SectionHeading,
} from "@/components/ui/StateBlocks";
import { FeaturedNewsCard, NewsCard } from "@/components/news/NewsCard";
import { SmartImage } from "@/components/ui/SmartImage";

export async function HomeNewsSection() {
  const res = await getPublishedNews({ limit: 7 });

  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeading
        badge="সংবাদ ও রাজনৈতিক আপডেট"
        title="সর্বশেষ সংবাদ ও সাংগঠনিক কার্যক্রম"
        subtitle="জাতীয় রাজনীতি, এনসিপি সংবাদ এবং চট্টগ্রাম ও বাকলিয়া থানার সর্বশেষ সাংগঠনিক খবরাখবর"
        actionHref="/news"
        actionLabel="সকল সংবাদ দেখুন"
      />

      {/* Category Quick Filter Pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          href="/news"
          className="rounded-full border border-[#006A4E] bg-[#006A4E] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#004D38]"
        >
          সকল সংবাদ
        </Link>
        {NEWS_CATEGORIES.map((category) => (
          <Link
            key={category}
            href={`/news?category=${encodeURIComponent(category)}`}
            className="rounded-full border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-1.5 text-xs font-semibold text-[#004D38] transition hover:border-[#006A4E] hover:bg-[#006A4E]/10"
          >
            {category}
          </Link>
        ))}
      </div>

      <div className="mt-8">
        {res.error ? (
          <ErrorStateCard message={res.error} />
        ) : res.data.length === 0 ? (
          <EmptyStateCard
            icon={<Newspaper className="h-6 w-6" />}
            title="এখনো কোনো সংবাদ প্রকাশিত হয়নি"
            description="এডমিন ড্যাশবোর্ড থেকে নতুন সংবাদ প্রকাশ করলে এখানে প্রদর্শিত হবে।"
            actionHref="/admin/news"
            actionLabel="সংবাদ ব্যবস্থাপনা"
          />
        ) : (
          <div className="space-y-8">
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
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {others.map((article) => (
                        <NewsCard key={article.id} article={article} />
                      ))}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}
      </div>
    </section>
  );
}

export async function HomeNoticesAndProgramsSection() {
  const [noticesRes, programsRes] = await Promise.all([
    getPublishedNotices({ limit: 4 }),
    getPublishedPrograms({ limit: 4 }),
  ]);

  return (
    <section className="border-y border-[#DBE7E1] bg-[#F4F8F6] py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          {/* Notice Board Column */}
          <div>
            <SectionHeading
              badge="দাপ্তরিক ঘোষণা"
              title="নোটিশ বোর্ড"
              actionHref="/notices"
              actionLabel="সব নোটিশ"
            />
            <div className="mt-6 space-y-3.5">
              {noticesRes.error ? (
                <ErrorStateCard message={noticesRes.error} />
              ) : noticesRes.data.length === 0 ? (
                <EmptyStateCard
                  icon={<Bell className="h-6 w-6" />}
                  title="কোনো সক্রিয় নোটিশ নেই"
                  description="দাপ্তরিক নোটিশ প্রকাশিত হলে এখানে দেখা যাবে।"
                />
              ) : (
                noticesRes.data.map((notice) => {
                  const priority = getPriorityMeta(notice.priority);
                  return (
                    <Link
                      key={notice.id}
                      href={`/notices?id=${notice.id}`}
                      className="group block rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs transition hover:border-[#006A4E]/40 hover:shadow-md sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${priority.badgeClass}`}
                          >
                            {priority.label}
                          </span>
                          {notice.notice_number && (
                            <span className="text-xs font-medium text-slate-500">
                              স্মারক: {notice.notice_number}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-500">
                          {formatBengaliDate(notice.published_at)}
                        </span>
                      </div>

                      <h3 className="mt-2.5 flex items-start justify-between gap-2 text-base font-bold text-[#0D1B16] group-hover:text-[#006A4E]">
                        <span className="line-clamp-2">{notice.title}</span>
                        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#006A4E] opacity-60 transition group-hover:translate-x-1 group-hover:opacity-100" />
                      </h3>

                      {notice.summary && (
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                          {notice.summary}
                        </p>
                      )}
                    </Link>
                  );
                })
              )}
            </div>
          </div>

          {/* Upcoming & Recent Programs Column */}
          <div>
            <SectionHeading
              badge="মাঠ পর্যায়ের উদ্যোগ"
              title="কর্মসূচি ও সভা"
              actionHref="/programs"
              actionLabel="সব কর্মসূচি"
            />
            <div className="mt-6 space-y-3.5">
              {programsRes.error ? (
                <ErrorStateCard message={programsRes.error} />
              ) : programsRes.data.length === 0 ? (
                <EmptyStateCard
                  icon={<Calendar className="h-6 w-6" />}
                  title="কোনো কর্মসূচি যুক্ত করা হয়নি"
                  description="আসন্ন সভা, গণসংযোগ বা সাংগঠনিক কর্মসূচি প্রকাশিত হলে এখানে প্রদর্শিত হবে।"
                />
              ) : (
                programsRes.data.map((program) => {
                  const dateParts = getDayMonthPartsBn(program.program_date);
                  const statusMeta = getProgramStatusMeta(program.status);

                  return (
                    <Link
                      key={program.id}
                      href="/programs"
                      className="group flex items-start gap-4 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs transition hover:border-[#006A4E]/40 hover:shadow-md sm:p-5"
                    >
                      {/* Bengali Calendar Tile */}
                      <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-[#006A4E]/20 bg-[#006A4E] text-white shadow-xs">
                        <span className="text-xl font-bold leading-none">
                          {dateParts.day}
                        </span>
                        <span className="mt-1 text-[11px] font-medium text-emerald-100">
                          {dateParts.month}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                          <span className="text-xs font-medium text-slate-500">
                            {program.category}
                          </span>
                        </div>

                        <h3 className="mt-1.5 line-clamp-1 text-base font-bold text-[#0D1B16] group-hover:text-[#006A4E]">
                          {program.title}
                        </h3>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-[#E63946]" />
                            {program.venue}
                          </span>
                          {program.time_label && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-[#006A4E]" />
                              {program.time_label}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export async function HomeAboutVisionSection() {
  const { data: settings, error } = await getSiteSettings();

  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      {error ? (
        <ErrorStateCard message={error} />
      ) : !settings || (!settings.about_content_bn && !settings.mission_bn) ? (
        <EmptyStateCard
          icon={<Compass className="h-6 w-6" />}
          title="সংগঠন পরিচিতি ও লক্ষ্য এখনো সেট করা হয়নি"
          description="এডমিন ড্যাশবোর্ডের সেটিংস অংশ থেকে সংগঠনের লক্ষ্য, উদ্দেশ্য এবং কমিটি পরিচিতি যোগ করুন।"
          actionHref="/admin/settings"
          actionLabel="সেটিংস আপডেট করুন"
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#DBE7E1] bg-gradient-to-br from-[#004D38] via-[#006A4E] to-[#003829] p-6 text-white shadow-lg sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-100">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E63946]" />
                আমাদের আদর্শ ও অঙ্গীকার
              </div>
              <h2 className="text-2xl font-bold leading-snug sm:text-3xl">
                {settings.about_title_bn ||
                  "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি"}
              </h2>
              {settings.about_subtitle_bn && (
                <p className="text-sm font-semibold text-emerald-200 sm:text-base">
                  {settings.about_subtitle_bn}
                </p>
              )}
              {settings.about_content_bn && (
                <p className="line-clamp-4 text-sm leading-relaxed text-emerald-50/90 sm:text-base">
                  {settings.about_content_bn}
                </p>
              )}
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/about"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#004D38] transition hover:bg-emerald-50"
                >
                  <span>আমাদের সম্পর্কে জানুন</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/committee"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/20"
                >
                  <FileText className="h-4 w-4" />
                  <span>কমিটি পরিচিতি</span>
                </Link>
              </div>
            </div>

            <div className="grid gap-4 lg:col-span-5">
              {settings.mission_bn && (
                <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
                  <h3 className="text-sm font-bold text-emerald-200">
                    আমাদের লক্ষ্য (Mission)
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/95">
                    {settings.mission_bn}
                  </p>
                </div>
              )}
              {settings.vision_bn && (
                <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
                  <h3 className="text-sm font-bold text-emerald-200">
                    আমাদের রূপকল্প (Vision)
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/95">
                    {settings.vision_bn}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export async function HomeLeadersSection() {
  const res = await getCommitteeMembers();
  const topLeaders = sortTopPairFirst(res.data).slice(0, 4);

  return (
    <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
      <SectionHeading
        badge="বাকলিয়া থানা নেতৃত্ব"
        title="কমিটি নেতৃবৃন্দ"
        subtitle="চট্টগ্রাম মহানগরীর বাকলিয়া থানা কমিটির দায়িত্বশীল নেতৃবৃন্দ ও সংগঠকবৃন্দ"
        actionHref="/leaders"
        actionLabel="সকল নেতৃবৃন্দ দেখুন"
      />

      <div className="mt-8">
        {res.error ? (
          <ErrorStateCard message={res.error} />
        ) : topLeaders.length === 0 ? (
          <EmptyStateCard
            icon={<Users className="h-6 w-6" />}
            title="কমিটি সদস্যদের তালিকা এখনো যুক্ত হয়নি"
            description="এডমিন ড্যাশবোর্ড থেকে বাকলিয়া থানা কমিটির নেতৃবৃন্দের প্রোফাইল যোগ করুন।"
            actionHref="/admin/members"
            actionLabel="সদস্য যোগ করুন"
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {topLeaders.map((member) => (
              <div
                key={member.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs transition hover:-translate-y-1 hover:border-[#006A4E]/40 hover:shadow-lg"
              >
                <div className="relative aspect-[4/4.2] w-full overflow-hidden bg-[#F4F8F6]">
                  {member.photo_url ? (
                    <SmartImage
                      src={member.photo_url}
                      alt={member.full_name}
                      fill
                      sizes="(max-width: 768px) 100vw, 25vw"
                      className="object-cover object-top transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#006A4E]/15 to-[#004D38]/20 text-[#006A4E]">
                      <Users className="h-12 w-12 opacity-60" />
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#003325]/90 via-[#003325]/40 to-transparent p-4 pt-10 text-white">
                    <span className="inline-block rounded bg-[#E63946] px-2 py-0.5 text-[11px] font-bold">
                      {member.designation}
                    </span>
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="text-base font-bold text-[#0D1B16]">
                    {member.full_name}
                  </h3>
                  {member.unit_name && (
                    <p className="mt-0.5 text-xs font-medium text-[#006A4E]">
                      {member.unit_name}
                    </p>
                  )}
                  {member.phone && (
                    <div className="mt-auto pt-3">
                      <div className="flex flex-col gap-2 rounded-xl border border-[#006A4E]/15 bg-[#F4F8F6] p-2.5">
                        <span className="text-base font-extrabold tracking-wide text-[#004D38] tabular-nums">
                          {member.phone}
                        </span>
                        <a
                          href={formatTelHref(member.phone)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#006A4E] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#004D38]"
                        >
                          <PhoneCall className="h-3.5 w-3.5" />
                          <span>কল করুন</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export async function HomeGallerySection() {
  const res = await getGalleryImages({ limit: 6 });

  return (
    <section className="border-t border-[#DBE7E1] bg-[#F4F8F6] py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge="দৃশ্যমান মুহূর্ত"
          title="ফটো গ্যালারি"
          subtitle="বাকলিয়া থানায় অনুষ্ঠিত সভা, জনসংযোগ ও সাংগঠনিক কার্যক্রমের স্থিরচিত্র"
          actionHref="/gallery"
          actionLabel="সম্পূর্ণ গ্যালারি"
        />

        <div className="mt-8">
          {res.error ? (
            <ErrorStateCard message={res.error} />
          ) : res.data.length === 0 ? (
            <EmptyStateCard
              icon={<ImageIcon className="h-6 w-6" />}
              title="গ্যালারিতে এখনো কোনো ছবি আপলোড হয়নি"
              description="এডমিন ড্যাশবোর্ড থেকে সাংগঠনিক কার্যক্রমের ছবি আপলোড করুন।"
              actionHref="/admin/gallery"
              actionLabel="ছবি আপলোড করুন"
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {res.data.map((img) => (
                <Link
                  key={img.id}
                  href="/gallery"
                  className="group relative aspect-[16/10] overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs"
                >
                  <SmartImage
                    src={img.image_url}
                    alt={img.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#003325]/90 via-transparent to-transparent opacity-85 transition group-hover:opacity-100" />
                  <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                    <span className="inline-block rounded bg-[#006A4E]/90 px-2 py-0.5 text-[10px] font-semibold">
                      {img.category}
                    </span>
                    <h3 className="mt-1 line-clamp-1 text-sm font-bold sm:text-base">
                      {img.title}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
