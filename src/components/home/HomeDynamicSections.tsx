import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  getGalleryImages,
  getPublicCitizenIssues,
  getPublishedNews,
  getPublishedNotices,
  getPublishedPrograms,
} from "@/lib/data/public-queries";
import { SectionHeading } from "@/components/ui/StateBlocks";
import { SmartImage } from "@/components/ui/SmartImage";
import { HomeNewsPortalClient } from "@/components/home/HomeNewsPortalClient";
import { HomeNoticesAndProgramsHub } from "@/components/home/HomeNoticesAndProgramsHub";
import { HomeIssuesClient } from "@/components/home/HomeIssuesClient";

export async function HomeNewsSection() {
  const res = await getPublishedNews({ limit: 24 });
  if (!res.isConfigured || res.error || res.data.length === 0) {
    return null;
  }

  return (
    <section className="bg-white py-6 sm:py-9">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge="সংবাদ ও কার্যক্রম"
          title="সর্বশেষ সংবাদ"
          actionHref="/news"
          actionLabel="সকল সংবাদ"
        />

        <div className="mt-4 sm:mt-5">
          <HomeNewsPortalClient articles={res.data} />
        </div>
      </div>
    </section>
  );
}

export async function HomeNoticesAndProgramsSection() {
  const [noticesRes, programsRes] = await Promise.all([
    getPublishedNotices(),
    getPublishedPrograms({ limit: 3 }),
  ]);

  const noticesOk =
    noticesRes.isConfigured && !noticesRes.error && noticesRes.data.length > 0;
  const programsOk =
    programsRes.isConfigured && !programsRes.error && programsRes.data.length > 0;

  if (!noticesOk && !programsOk) {
    return null;
  }

  const priorityRank = (priority: string) => {
    if (priority === "urgent") return 0;
    if (priority === "important") return 1;
    return 2;
  };

  const prioritizedNotices = noticesOk
    ? [...noticesRes.data]
        .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority))
        .slice(0, 10)
    : [];

  return (
    <HomeNoticesAndProgramsHub
      notices={prioritizedNotices}
      totalNoticesCount={noticesOk ? noticesRes.data.length : 0}
      programs={programsOk ? programsRes.data : []}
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

export async function HomeGallerySection() {
  const res = await getGalleryImages({ limit: 4 });
  if (res.error || res.data.length === 0) {
    return null;
  }

  const count = res.data.length;
  const gridClass =
    count === 2
      ? "grid grid-cols-2 gap-3 sm:gap-4"
      : count === 3
        ? "grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3"
        : "grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4";

  return (
    <section className="bg-white py-7 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge="দৃশ্যমান মুহূর্ত"
          title="ফটো গ্যালারি"
          actionHref="/gallery"
          actionLabel="সম্পূর্ণ গ্যালারি"
        />

        <div className="mt-5">
          {count === 1 ? (
            (() => {
              const img = res.data[0]!;
              return (
                <Link
                  href={`/gallery/${encodeURIComponent(img.id)}`}
                  prefetch={false}
                  className="group grid overflow-hidden rounded-2xl border border-[#DBE7E1] bg-[#F7FAF8] shadow-2xs transition hover:-translate-y-0.5 hover:border-[#05513A]/45 hover:shadow-md md:grid-cols-12"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 md:col-span-6 md:aspect-[16/10]">
                    <SmartImage
                      src={img.image_url}
                      alt={img.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-col justify-between gap-3 p-4 sm:p-6 md:col-span-6">
                    <div className="space-y-2">
                      {img.category && (
                        <span className="inline-block rounded-full bg-[#05513A]/10 px-3 py-0.5 text-[11px] font-bold text-[#044532]">
                          {img.category}
                        </span>
                      )}
                      <h3 className="text-lg font-extrabold leading-snug text-[#0D1B16] group-hover:text-[#05513A] sm:text-xl">
                        {img.title}
                      </h3>
                      {img.caption && (
                        <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                          {img.caption}
                        </p>
                      )}
                    </div>
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#05513A] px-3.5 py-2 text-xs font-bold text-white transition group-hover:bg-[#033F2D]">
                        <span>ছবি দেখুন</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })()
          ) : (
            <div className={gridClass}>
              {res.data.map((img) => (
                <Link
                  key={img.id}
                  href={`/gallery/${encodeURIComponent(img.id)}`}
                  prefetch={false}
                  className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-[#DBE7E1] bg-slate-100 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#05513A]/45 hover:shadow-md sm:rounded-2xl"
                >
                  <SmartImage
                    src={img.image_url}
                    alt={img.title}
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#022C20]/85 via-black/10 to-transparent opacity-80 transition group-hover:opacity-95" />
                  <span
                    aria-hidden="true"
                    className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white opacity-85 transition group-hover:scale-105 group-hover:bg-[#05513A] group-hover:opacity-100 sm:right-2.5 sm:top-2.5"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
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
          )}
        </div>
      </div>
    </section>
  );
}
