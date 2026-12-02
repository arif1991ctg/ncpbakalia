import { connection } from "next/server";
import { cache } from "react";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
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

export async function getSiteSettings(): Promise<QueryResult<SiteSettings | null>> {
  await connection();
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult(null);
  const db = getAdminFirestore();
  if (!db) return unconfiguredResult(null);

  try {
    const snap = await db.collection("site_settings").doc("main").get();
    if (!snap.exists) {
      return { data: null, error: null, isConfigured: true };
    }
    return {
      data: { id: snap.id, ...(snap.data() as Omit<SiteSettings, "id">) },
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

export async function getHeroSettings(): Promise<QueryResult<HeroSettings | null>> {
  await connection();
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult(null);
  const db = getAdminFirestore();
  if (!db) return unconfiguredResult(null);

  try {
    const snap = await db.collection("hero_settings").get();
    const active = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<HeroSettings, "id">) }))
      .filter((h) => h.is_active)
      .sort((a, b) => sortDescDate(a.updated_at, b.updated_at));

    return {
      data: active[0] ?? null,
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

export async function getTickerMessages(): Promise<QueryResult<TickerMessage[]>> {
  await connection();
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult([]);
  const db = getAdminFirestore();
  if (!db) return unconfiguredResult([]);

  try {
    const snap = await db.collection("ticker_messages").get();
    const items = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TickerMessage, "id">) }))
      .filter((t) => t.is_active)
      .sort(
        (a, b) =>
          (a.display_order ?? 0) - (b.display_order ?? 0) ||
          sortDescDate(a.created_at, b.created_at)
      );
    return { data: items, error: null, isConfigured: true };
  } catch (err) {
    return {
      data: [],
      error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
      isConfigured: true,
    };
  }
}

export async function getPublishedNews(options?: {
  category?: string;
  search?: string;
  limit?: number;
  featuredOnly?: boolean;
}): Promise<QueryResult<NewsArticle[]>> {
  await connection();
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult([]);
  const db = getAdminFirestore();
  if (!db) return unconfiguredResult([]);

  try {
    const snap = await db.collection("news_articles").get();
    let items = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, "id">) }))
      .filter((n) => n.is_published);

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
          n.content.toLowerCase().includes(q)
      );
    }

    items.sort((a, b) =>
      sortDescDate(a.published_at || a.created_at, b.published_at || b.created_at)
    );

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

export const getNewsBySlug = cache(
  async (slug: string): Promise<QueryResult<NewsArticle | null>> => {
    await connection();
    if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult(null);
    const db = getAdminFirestore();
    if (!db) return unconfiguredResult(null);

    try {
      const decodedSlug = decodeURIComponent(slug);
      const snap = await db
        .collection("news_articles")
        .where("slug", "==", decodedSlug)
        .limit(5)
        .get();

      const match = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, "id">) }))
        .find((n) => n.is_published);

      return { data: match ?? null, error: null, isConfigured: true };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : "ডাটাবেস ত্রুটি",
        isConfigured: true,
      };
    }
  }
);

export async function getCommitteeMembers(options?: {
  search?: string;
  group?: string;
  limit?: number;
}): Promise<QueryResult<CommitteeMember[]>> {
  await connection();
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult([]);
  const db = getAdminFirestore();
  if (!db) return unconfiguredResult([]);

  try {
    const snap = await db.collection("committee_members").get();
    let items = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CommitteeMember, "id">) }))
      .filter((m) => m.is_active);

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

    items.sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) ||
        (a.created_at ?? "").localeCompare(b.created_at ?? "")
    );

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

export async function getPublishedNotices(options?: {
  limit?: number;
  priority?: string;
}): Promise<QueryResult<NoticeItem[]>> {
  await connection();
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult([]);
  const db = getAdminFirestore();
  if (!db) return unconfiguredResult([]);

  try {
    const snap = await db.collection("notices").get();
    let items = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NoticeItem, "id">) }))
      .filter((n) => n.is_published);

    if (options?.priority && options.priority !== "all") {
      items = items.filter((n) => n.priority === options.priority);
    }

    items.sort((a, b) => sortDescDate(a.published_at, b.published_at));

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

export async function getPublishedPrograms(options?: {
  limit?: number;
  status?: string;
}): Promise<QueryResult<ProgramItem[]>> {
  await connection();
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult([]);
  const db = getAdminFirestore();
  if (!db) return unconfiguredResult([]);

  try {
    const snap = await db.collection("programs").get();
    let items = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ProgramItem, "id">) }))
      .filter((p) => p.is_published);

    if (options?.status && options.status !== "all") {
      items = items.filter((p) => p.status === options.status);
    }

    items.sort((a, b) => sortDescDate(a.program_date, b.program_date));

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

export async function getGalleryImages(options?: {
  category?: string;
  limit?: number;
}): Promise<QueryResult<GalleryImage[]>> {
  await connection();
  if (!getFirebaseAdminConfig().isConfigured) return unconfiguredResult([]);
  const db = getAdminFirestore();
  if (!db) return unconfiguredResult([]);

  try {
    const snap = await db.collection("gallery_images").get();
    let items = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryImage, "id">) }))
      .filter((g) => g.is_published);

    if (options?.category && options.category !== "all") {
      items = items.filter((g) => g.category === options.category);
    }

    items.sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) ||
        sortDescDate(a.created_at, b.created_at)
    );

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

export async function getOrganizationStats(): Promise<{
  newsCount: number;
  membersCount: number;
  noticesCount: number;
  programsCount: number;
}> {
  await connection();
  if (!getFirebaseAdminConfig().isConfigured) {
    return { newsCount: 0, membersCount: 0, noticesCount: 0, programsCount: 0 };
  }
  const db = getAdminFirestore();
  if (!db) {
    return { newsCount: 0, membersCount: 0, noticesCount: 0, programsCount: 0 };
  }

  try {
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
  } catch {
    return { newsCount: 0, membersCount: 0, noticesCount: 0, programsCount: 0 };
  }
}
