import type { MetadataRoute } from "next";
import {
  getCommitteeMembers,
  getGalleryImages,
  getPublicCitizenIssues,
  getPublishedNews,
  getPublishedNotices,
  getPublishedPrograms,
  getSiteSettings,
} from "@/lib/data/public-queries";
import { getPublicVoterDemographics } from "@/lib/data/voter-demographics";
import { buildOgImageUrl, getSiteUrl } from "@/lib/seo/site";
import { isPdfAttachment } from "@/lib/utils/attachments";

function safeDate(input?: string | null): Date | undefined {
  if (!input) return undefined;
  const parsed = new Date(input);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function maxDate(dates: Array<Date | undefined>): Date | undefined {
  return dates
    .filter((d): d is Date => Boolean(d))
    .sort((a, b) => b.getTime() - a.getTime())[0];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();

  // Focus initial crawl budget on high-value content & civic service pages
  const staticRoutes: Array<{
    path: string;
    changeFrequency: "daily" | "weekly" | "monthly";
    priority: number;
  }> = [
    { path: "", changeFrequency: "daily", priority: 1.0 },
    { path: "/notices", changeFrequency: "daily", priority: 0.9 },
    { path: "/news", changeFrequency: "daily", priority: 0.9 },
    { path: "/leaders", changeFrequency: "weekly", priority: 0.85 },
    { path: "/programs", changeFrequency: "daily", priority: 0.85 },
    { path: "/gallery", changeFrequency: "weekly", priority: 0.8 },
    { path: "/issues", changeFrequency: "daily", priority: 0.85 },
    { path: "/blood", changeFrequency: "daily", priority: 0.85 },
    { path: "/emergency", changeFrequency: "monthly", priority: 0.85 },
    { path: "/voters", changeFrequency: "monthly", priority: 0.85 },
    { path: "/committee", changeFrequency: "weekly", priority: 0.85 },
    { path: "/ward/17", changeFrequency: "weekly", priority: 0.8 },
    { path: "/ward/18", changeFrequency: "weekly", priority: 0.8 },
    { path: "/ward/19", changeFrequency: "weekly", priority: 0.8 },
    { path: "/ward/35", changeFrequency: "weekly", priority: 0.8 },
    { path: "/about", changeFrequency: "monthly", priority: 0.8 },
    { path: "/join", changeFrequency: "monthly", priority: 0.8 },
    { path: "/verify", changeFrequency: "monthly", priority: 0.7 },
    { path: "/contact", changeFrequency: "monthly", priority: 0.75 },
    { path: "/privacy", changeFrequency: "monthly", priority: 0.4 },
    { path: "/terms", changeFrequency: "monthly", priority: 0.4 },
  ];

  const [
    newsRes,
    noticesRes,
    programsRes,
    galleryRes,
    voterStats,
    settingsRes,
    membersRes,
    issuesRes,
  ] = await Promise.all([
    getPublishedNews(),
    getPublishedNotices(),
    getPublishedPrograms(),
    getGalleryImages(),
    getPublicVoterDemographics(),
    getSiteSettings(),
    getCommitteeMembers(),
    getPublicCitizenIssues(),
  ]);

  const latestNewsDate = safeDate(
    newsRes.data[0]?.updated_at ||
      newsRes.data[0]?.published_at ||
      newsRes.data[0]?.created_at
  );
  const latestNoticeDate = safeDate(
    noticesRes.data[0]?.updated_at ||
      noticesRes.data[0]?.published_at ||
      noticesRes.data[0]?.created_at
  );
  const latestProgramDate = safeDate(
    programsRes.data[0]?.updated_at ||
      programsRes.data[0]?.program_date ||
      programsRes.data[0]?.created_at
  );
  const latestGalleryDate = safeDate(galleryRes.data[0]?.created_at);
  const settingsUpdatedDate = safeDate(settingsRes.data?.updated_at);
  const latestLeaderDate = maxDate(
    membersRes.data.map((m) => safeDate(m.updated_at || m.created_at))
  );
  const latestIssueDate = maxDate(
    issuesRes.data.map((i) => safeDate(i.updated_at || i.created_at))
  );
  const voterPublishedDate = safeDate(voterStats?.published_date);

  const freshestHomeDate = maxDate([
    latestNewsDate,
    latestNoticeDate,
    latestProgramDate,
    latestGalleryDate,
    latestIssueDate,
    settingsUpdatedDate,
  ]);
  const fallbackStaticDate = settingsUpdatedDate ?? freshestHomeDate;

  const lastModByPath: Record<string, Date | undefined> = {
    "": freshestHomeDate,
    "/news": latestNewsDate,
    "/notices": latestNoticeDate,
    "/programs": latestProgramDate ?? fallbackStaticDate,
    "/gallery": latestGalleryDate,
    "/leaders": latestLeaderDate ?? fallbackStaticDate,
    "/issues": latestIssueDate ?? fallbackStaticDate,
    "/about": settingsUpdatedDate ?? fallbackStaticDate,
    "/committee": settingsUpdatedDate ?? fallbackStaticDate,
    "/contact": settingsUpdatedDate ?? fallbackStaticDate,
    "/emergency": fallbackStaticDate,
    "/join": fallbackStaticDate,
    "/verify": fallbackStaticDate,
    "/privacy": fallbackStaticDate,
    "/voters": voterPublishedDate,
    "/ward/17": voterPublishedDate,
    "/ward/18": voterPublishedDate,
    "/ward/19": voterPublishedDate,
    "/ward/35": voterPublishedDate,
  };

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${baseUrl}${route.path}`,
    ...(lastModByPath[route.path] ? { lastModified: lastModByPath[route.path] } : {}),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  for (const article of newsRes.data) {
    entries.push({
      url: `${baseUrl}/news/${encodeURIComponent(article.slug)}`,
      lastModified: safeDate(article.updated_at || article.published_at || article.created_at),
      changeFrequency: "weekly",
      priority: 0.85,
      ...(article.thumbnail_url && !isPdfAttachment(article.thumbnail_url)
        ? { images: [buildOgImageUrl(article.thumbnail_url)] }
        : {}),
    });
  }

  for (const notice of noticesRes.data) {
    entries.push({
      url: `${baseUrl}/notices/${encodeURIComponent(notice.id)}`,
      lastModified: safeDate(notice.updated_at || notice.published_at || notice.created_at),
      changeFrequency: "weekly",
      priority: 0.8,
      ...(notice.attachment_url && !isPdfAttachment(notice.attachment_url)
        ? { images: [buildOgImageUrl(notice.attachment_url, "contain")] }
        : {}),
    });
  }

  for (const program of programsRes.data) {
    entries.push({
      url: `${baseUrl}/programs/${encodeURIComponent(program.id)}`,
      lastModified: safeDate(program.updated_at || program.program_date || program.created_at),
      changeFrequency: "weekly",
      priority: 0.75,
      ...(program.image_url && !isPdfAttachment(program.image_url)
        ? { images: [buildOgImageUrl(program.image_url)] }
        : {}),
    });
  }

  for (const img of galleryRes.data) {
    entries.push({
      url: `${baseUrl}/gallery/${encodeURIComponent(img.id)}`,
      lastModified: safeDate(img.created_at),
      changeFrequency: "monthly",
      priority: 0.7,
      ...(img.image_url && !isPdfAttachment(img.image_url)
        ? { images: [buildOgImageUrl(img.image_url)] }
        : {}),
    });
  }

  return entries;
}
