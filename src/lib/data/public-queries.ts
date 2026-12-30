import { cacheLife, cacheTag } from "next/cache";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import { resolveOfficialWebsiteHost } from "@/lib/seo/site";
import type {
  CommitteeMember,
  GalleryImage,
  HeroSettings,
  NewsArticle,
  NoticeItem,
  ProgramItem,
  QueryResult,
  SiteSettings,
  TickerMessage,
} from "@/types/database";

const PUBLIC_CACHE_PROFILE = {
  stale: 120,
  revalidate: 600,
  expire: 86400,
};

function unconfiguredResult<T>(fallback: T): QueryResult<T> {
  return {
    data: fallback,
    error: null,
    isConfigured: false,
  };
}

function sortDescDate(a: string | null | undefined, b: string | null | undefined) {
  return (b ?? "").localeCompare(a ?? "");
}

function requireDb(): FirebaseFirestore.Firestore {
  const db = getAdminFirestore();
  if (!db) {
    throw new Error("ডাটাবেস সংযোগ উপলব্ধ নয়।");
  }
  return db;
}

async function readCachedSiteSettings(): Promise<SiteSettings | null> {
  "use cache";
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag("public-site");

  const db = requireDb();
  const snap = await db.collection("site_settings").doc("main").get();
  if (!snap.exists) return null;
  const raw = snap.data() as Omit<SiteSettings, "id">;
  return {
    id: snap.id,
    ...raw,
    website: resolveOfficialWebsiteHost(raw.website),
  };
}

export async function getSiteSettings(): Promise<QueryResult<SiteSettings | null>> {
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult(null);
  try {
    const data = await readCachedSiteSettings();
    return { data, error: null, isConfigured: true };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

async function readCachedHeroSettings(): Promise<HeroSettings | null> {
  "use cache";
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag("public-hero");

  const db = requireDb();
  const snap = await db.collection("hero_settings").get();
  const active = snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<HeroSettings, "id">) }))
    .filter((h) => h.is_active)
    .sort((a, b) => sortDescDate(a.updated_at, b.updated_at));

  return active[0] ?? null;
}

export async function getHeroSettings(): Promise<QueryResult<HeroSettings | null>> {
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult(null);
  try {
    const data = await readCachedHeroSettings();
    return { data, error: null, isConfigured: true };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

async function readCachedTickerMessages(): Promise<TickerMessage[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag("public-ticker");

  const db = requireDb();
  const snap = await db
    .collection("ticker_messages")
    .where("is_active", "==", true)
    .get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<TickerMessage, "id">) }))
    .sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) ||
        sortDescDate(a.created_at, b.created_at)
    );
}

export async function getTickerMessages(): Promise<QueryResult<TickerMessage[]>> {
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult([]);
  try {
    const data = await readCachedTickerMessages();
    return { data, error: null, isConfigured: true };
  } catch (err) {
    return {
      data: [],
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

async function readCachedPublishedNews(): Promise<NewsArticle[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag("public-news");

  const db = requireDb();
  // Select summary/card fields only (omit heavy full HTML `content` on list queries)
  const snap = await db
    .collection("news_articles")
    .where("is_published", "==", true)
    .select(
      "title",
      "slug",
      "excerpt",
      "category",
      "thumbnail_url",
      "thumbnail_caption",
      "is_featured",
      "is_published",
      "published_at",
      "author_name",
      "author_id",
      "views_count",
      "seo_title_en",
      "seo_description_en",
      "seo_keywords",
      "approval_status",
      "created_at",
      "updated_at"
    )
    .limit(200)
    .get();

  return snap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<NewsArticle, "id" | "content">),
      content: "",
    }))
    .sort((a, b) =>
      sortDescDate(a.published_at || a.created_at, b.published_at || b.created_at)
    );
}

export async function getPublishedNews(options?: {
  category?: string;
  search?: string;
  limit?: number;
  featuredOnly?: boolean;
}): Promise<QueryResult<NewsArticle[]>> {
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult([]);
  try {
    let items = await readCachedPublishedNews();

    if (options?.category && options.category !== "all") {
      items = items.filter((n) => n.category === options.category);
    }
    if (options?.featuredOnly) {
      items = items.filter((n) => n.is_featured);
    }
    if (options?.search && options.search.trim()) {
      const q = options.search.trim().toLowerCase();
      items = items.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.excerpt.toLowerCase().includes(q) ||
          (n.content ?? "").toLowerCase().includes(q) ||
          (n.seo_title_en ?? "").toLowerCase().includes(q) ||
          (n.seo_description_en ?? "").toLowerCase().includes(q) ||
          (n.seo_keywords ?? []).some((k) => k.toLowerCase().includes(q))
      );
    }
    if (options?.limit) {
      items = items.slice(0, options.limit);
    }

    return { data: items, error: null, isConfigured: true };
  } catch (err) {
    return {
      data: [],
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

async function readCachedNewsBySlug(decodedSlug: string): Promise<NewsArticle | null> {
  "use cache";
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag("public-news");

  const db = requireDb();
  const snap = await db
    .collection("news_articles")
    .where("slug", "==", decodedSlug)
    .limit(5)
    .get();

  return (
    snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, "id">) }))
      .find((n) => n.is_published) ?? null
  );
}

export async function getNewsBySlug(
  slug: string
): Promise<QueryResult<NewsArticle | null>> {
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult(null);
  try {
    const decodedSlug = decodeURIComponent(slug);
    const data = await readCachedNewsBySlug(decodedSlug);
    return { data, error: null, isConfigured: true };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

async function readCachedCommitteeMembers(): Promise<CommitteeMember[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag("public-members");

  const db = requireDb();
  const snap = await db
    .collection("committee_members")
    .where("is_active", "==", true)
    .get();

  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<CommitteeMember, "id">) }))
    .sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) ||
        (a.created_at ?? "").localeCompare(b.created_at ?? "")
    );
}

export async function getCommitteeMembers(options?: {
  search?: string;
  group?: string;
  limit?: number;
}): Promise<QueryResult<CommitteeMember[]>> {
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult([]);
  try {
    let items = await readCachedCommitteeMembers();

    if (options?.group && options.group !== "all") {
      items = items.filter((m) => m.designation_group === options.group);
    }
    if (options?.search && options.search.trim()) {
      const q = options.search.trim().toLowerCase();
      items = items.filter(
        (m) =>
          m.full_name.toLowerCase().includes(q) ||
          m.designation.toLowerCase().includes(q) ||
          (m.unit_name ?? "").toLowerCase().includes(q)
      );
    }
    if (options?.limit) {
      items = items.slice(0, options.limit);
    }

    return { data: items, error: null, isConfigured: true };
  } catch (err) {
    return {
      data: [],
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

async function readCachedPublishedNotices(): Promise<NoticeItem[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag("public-notices");

  const db = requireDb();
  const snap = await db
    .collection("notices")
    .where("is_published", "==", true)
    .limit(150)
    .get();

  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<NoticeItem, "id">) }))
    .sort((a, b) => sortDescDate(a.published_at, b.published_at));
}

export async function getPublishedNotices(options?: {
  limit?: number;
  priority?: string;
}): Promise<QueryResult<NoticeItem[]>> {
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult([]);
  try {
    let items = await readCachedPublishedNotices();

    if (options?.priority && options.priority !== "all") {
      items = items.filter((n) => n.priority === options.priority);
    }
    if (options?.limit) {
      items = items.slice(0, options.limit);
    }

    return { data: items, error: null, isConfigured: true };
  } catch (err) {
    return {
      data: [],
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

export async function getNoticeById(
  id: string
): Promise<QueryResult<NoticeItem | null>> {
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult(null);
  try {
    const cleanId = decodeURIComponent(id).trim();
    const items = await readCachedPublishedNotices();
    return {
      data: items.find((n) => n.id === cleanId) ?? null,
      error: null,
      isConfigured: true,
    };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

async function readCachedPublishedPrograms(): Promise<ProgramItem[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag("public-programs");

  const db = requireDb();
  const snap = await db
    .collection("programs")
    .where("is_published", "==", true)
    .limit(120)
    .get();

  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<ProgramItem, "id">) }))
    .sort((a, b) => sortDescDate(a.program_date, b.program_date));
}

export async function getPublishedPrograms(options?: {
  limit?: number;
  status?: string;
}): Promise<QueryResult<ProgramItem[]>> {
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult([]);
  try {
    let items = await readCachedPublishedPrograms();

    if (options?.status && options.status !== "all") {
      items = items.filter((p) => p.status === options.status);
    }
    if (options?.limit) {
      items = items.slice(0, options.limit);
    }

    return { data: items, error: null, isConfigured: true };
  } catch (err) {
    return {
      data: [],
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

export async function getProgramById(
  id: string
): Promise<QueryResult<ProgramItem | null>> {
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult(null);
  try {
    const cleanId = decodeURIComponent(id).trim();
    const items = await readCachedPublishedPrograms();
    return {
      data: items.find((p) => p.id === cleanId) ?? null,
      error: null,
      isConfigured: true,
    };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

async function readCachedGalleryImages(): Promise<GalleryImage[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag("public-gallery");

  const db = requireDb();
  const snap = await db
    .collection("gallery_images")
    .where("is_published", "==", true)
    .limit(150)
    .get();

  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryImage, "id">) }))
    .sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) ||
        sortDescDate(a.created_at, b.created_at)
    );
}

export async function getGalleryImages(options?: {
  category?: string;
  limit?: number;
}): Promise<QueryResult<GalleryImage[]>> {
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult([]);
  try {
    let items = await readCachedGalleryImages();

    if (options?.category && options.category !== "all") {
      items = items.filter((g) => g.category === options.category);
    }
    if (options?.limit) {
      items = items.slice(0, options.limit);
    }

    return { data: items, error: null, isConfigured: true };
  } catch (err) {
    return {
      data: [],
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

export async function getGalleryImageById(
  id: string
): Promise<QueryResult<GalleryImage | null>> {
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult(null);
  try {
    const cleanId = decodeURIComponent(id).trim();
    const items = await readCachedGalleryImages();
    return {
      data: items.find((g) => g.id === cleanId) ?? null,
      error: null,
      isConfigured: true,
    };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

async function readCachedOrganizationStats(): Promise<{
  newsCount: number;
  membersCount: number;
  noticesCount: number;
  programsCount: number;
}> {
  "use cache";
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag("public-stats");

  const db = requireDb();
  const [newsRes, membersRes, noticesRes, programsRes] = await Promise.all([
    db.collection("news_articles").where("is_published", "==", true).count().get(),
    db.collection("committee_members").where("is_active", "==", true).count().get(),
    db.collection("notices").where("is_published", "==", true).count().get(),
    db.collection("programs").where("is_published", "==", true).count().get(),
  ]);

  return {
    newsCount: newsRes.data().count,
    membersCount: membersRes.data().count,
    noticesCount: noticesRes.data().count,
    programsCount: programsRes.data().count,
  };
}

export async function getPublicCitizenIssues() {
  if (!getFirebaseAdminConfig().isConfigured) {
    return unconfiguredResult<import("@/lib/issues/constants").PublicCitizenIssue[]>([]);
  }
  try {
    const data = await readCachedPublicIssues();
    return { data, error: null, isConfigured: true };
  } catch (err) {
    return {
      data: [],
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

async function readCachedPublicIssues(): Promise<
  import("@/lib/issues/constants").PublicCitizenIssue[]
> {
  "use cache";
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag("public-issues");

  const db = requireDb();
  const snap = await db
    .collection("citizen_issues")
    .where("is_public", "==", true)
    .get();

  return snap.docs
    .map((d) => {
      const row = d.data() as Record<string, unknown>;
      // Explicitly omit private reporter_name, reporter_phone, and admin_note
      return {
        id: d.id,
        tracking_id: String(row.tracking_id ?? ""),
        ward: String(row.ward ?? "ward_17"),
        category: String(row.category ?? "অন্যান্য"),
        title: String(row.title ?? ""),
        area_name: String(row.area_name ?? ""),
        description: String(row.description ?? ""),
        before_photo_url:
          typeof row.before_photo_url === "string" ? row.before_photo_url : null,
        after_photo_url:
          typeof row.after_photo_url === "string" ? row.after_photo_url : null,
        status: (row.status as import("@/lib/issues/constants").CitizenIssueStatus) ?? "received",
        resolution_note:
          typeof row.resolution_note === "string" ? row.resolution_note : null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
        resolved_at:
          typeof row.resolved_at === "string" ? row.resolved_at : null,
      };
    })
    .sort((a, b) => sortDescDate(a.updated_at || a.created_at, b.updated_at || b.created_at));
}

export async function getOrganizationStats(): Promise<{
  newsCount: number;
  membersCount: number;
  noticesCount: number;
  programsCount: number;
}> {
  if (!getFirebaseAdminConfig().isConfigured) {
    return { newsCount: 0, membersCount: 0, noticesCount: 0, programsCount: 0 };
  }
  try {
    return await readCachedOrganizationStats();
  } catch {
    return { newsCount: 0, membersCount: 0, noticesCount: 0, programsCount: 0 };
  }
}
