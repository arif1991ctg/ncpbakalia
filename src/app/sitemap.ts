import type { MetadataRoute } from "next";
import {
  getGalleryImages,
  getPublishedNews,
  getPublishedNotices,
  getPublishedPrograms,
} from "@/lib/data/public-queries";
import { getPublicVoterDemographics } from "@/lib/data/voter-demographics";
import { buildOgImageUrl, getSiteUrl } from "@/lib/seo/site";
import { isPdfAttachment } from "@/lib/utils/attachments";

function safeDate(input?: string | null): Date | undefined {
  if (!input) return undefined;
  const parsed = new Date(input);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();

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
    { path: "/emergency", changeFrequency: "monthly", priority: 0.85 },
    { path: "/voters", changeFrequency: "monthly", priority: 0.85 },
    { path: "/committee", changeFrequency: "weekly", priority: 0.8 },
    { path: "/ward/17", changeFrequency: "weekly", priority: 0.8 },
    { path: "/ward/18", changeFrequency: "weekly", priority: 0.8 },
    { path: "/ward/19", changeFrequency: "weekly", priority: 0.8 },
    { path: "/ward/35", changeFrequency: "weekly", priority: 0.8 },
    { path: "/about", changeFrequency: "monthly", priority: 0.75 },
    { path: "/join", changeFrequency: "monthly", priority: 0.8 },
    { path: "/join/track", changeFrequency: "monthly", priority: 0.5 },
    { path: "/verify", changeFrequency: "monthly", priority: 0.65 },
    { path: "/contact", changeFrequency: "monthly", priority: 0.7 },
    { path: "/privacy", changeFrequency: "monthly", priority: 0.4 },
  ];

  const [newsRes, noticesRes, programsRes, galleryRes, voterStats] = await Promise.all([
    getPublishedNews(),
    getPublishedNotices(),
    getPublishedPrograms(),
    getGalleryImages(),
    getPublicVoterDemographics(),
  ]);

  const latestNewsDate = safeDate(
    newsRes.data[0]?.updated_at || newsRes.data[0]?.published_at || newsRes.data[0]?.created_at
  );
  const latestNoticeDate = safeDate(
    noticesRes.data[0]?.updated_at || noticesRes.data[0]?.published_at || noticesRes.data[0]?.created_at
  );
  const latestProgramDate = safeDate(
    programsRes.data[0]?.updated_at || programsRes.data[0]?.program_date || programsRes.data[0]?.created_at
  );
  const latestGalleryDate = safeDate(galleryRes.data[0]?.created_at);

  const freshestHomeDate = [
    latestNewsDate,
    latestNoticeDate,
    latestProgramDate,
    latestGalleryDate,
  ]
    .filter((d): d is Date => Boolean(d))
    .sort((a, b) => b.getTime() - a.getTime())[0];

  const voterPublishedDate = safeDate(voterStats?.published_date);

  const lastModByPath: Record<string, Date | undefined> = {
    "": freshestHomeDate,
    "/news": latestNewsDate,
    "/notices": latestNoticeDate,
    "/programs": latestProgramDate,
    "/gallery": latestGalleryDate,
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
