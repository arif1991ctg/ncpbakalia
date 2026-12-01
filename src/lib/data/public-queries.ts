import { connection } from "next/server";
import { cache } from "react";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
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

export async function getSiteSettings(): Promise<QueryResult<SiteSettings | null>> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) return unconfiguredResult(null);

  const supabase = createPublicSupabaseClient();
  if (!supabase) return unconfiguredResult(null);

  const { data, error } = await supabase
    .from("site_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message, isConfigured: true };
  }
  return { data: (data as SiteSettings | null) ?? null, error: null, isConfigured: true };
}

export async function getHeroSettings(): Promise<QueryResult<HeroSettings | null>> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) return unconfiguredResult(null);

  const supabase = createPublicSupabaseClient();
  if (!supabase) return unconfiguredResult(null);

  const { data, error } = await supabase
    .from("hero_settings")
    .select("*")
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message, isConfigured: true };
  }
  return { data: (data as HeroSettings | null) ?? null, error: null, isConfigured: true };
}

export async function getTickerMessages(): Promise<QueryResult<TickerMessage[]>> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) return unconfiguredResult([]);

  const supabase = createPublicSupabaseClient();
  if (!supabase) return unconfiguredResult([]);

  const { data, error } = await supabase
    .from("ticker_messages")
    .select("*")
    .eq("is_active", true)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    return { data: [], error: error.message, isConfigured: true };
  }
  return { data: (data as TickerMessage[]) ?? [], error: null, isConfigured: true };
}

export async function getPublishedNews(options?: {
  category?: string;
  search?: string;
  limit?: number;
  featuredOnly?: boolean;
}): Promise<QueryResult<NewsArticle[]>> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) return unconfiguredResult([]);

  const supabase = createPublicSupabaseClient();
  if (!supabase) return unconfiguredResult([]);

  let query = supabase
    .from("news_articles")
    .select("*")
    .eq("is_published", true)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (options?.category && options.category !== "all") {
    query = query.eq("category", options.category);
  }
  if (options?.featuredOnly) {
    query = query.eq("is_featured", true);
  }
  if (options?.search && options.search.trim()) {
    const q = options.search.trim();
    query = query.or(`title.ilike.%${q}%,excerpt.ilike.%${q}%,content.ilike.%${q}%`);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) {
    return { data: [], error: error.message, isConfigured: true };
  }
  return { data: (data as NewsArticle[]) ?? [], error: null, isConfigured: true };
}

export const getNewsBySlug = cache(
  async (slug: string): Promise<QueryResult<NewsArticle | null>> => {
    await connection();
    const { isConfigured } = getSupabaseConfig();
    if (!isConfigured) return unconfiguredResult(null);

    const supabase = createPublicSupabaseClient();
    if (!supabase) return unconfiguredResult(null);

    const decodedSlug = decodeURIComponent(slug);

    const { data, error } = await supabase
      .from("news_articles")
      .select("*")
      .eq("slug", decodedSlug)
      .eq("is_published", true)
      .maybeSingle();

    if (error) {
      return { data: null, error: error.message, isConfigured: true };
    }
    return { data: (data as NewsArticle | null) ?? null, error: null, isConfigured: true };
  }
);

export async function getCommitteeMembers(options?: {
  search?: string;
  group?: string;
  limit?: number;
}): Promise<QueryResult<CommitteeMember[]>> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) return unconfiguredResult([]);

  const supabase = createPublicSupabaseClient();
  if (!supabase) return unconfiguredResult([]);

  let query = supabase
    .from("committee_members")
    .select("*")
    .eq("is_active", true)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (options?.group && options.group !== "all") {
    query = query.eq("designation_group", options.group);
  }
  if (options?.search && options.search.trim()) {
    const q = options.search.trim();
    query = query.or(
      `full_name.ilike.%${q}%,designation.ilike.%${q}%,unit_name.ilike.%${q}%`
    );
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) {
    return { data: [], error: error.message, isConfigured: true };
  }
  return { data: (data as CommitteeMember[]) ?? [], error: null, isConfigured: true };
}

export async function getPublishedNotices(options?: {
  limit?: number;
  priority?: string;
}): Promise<QueryResult<NoticeItem[]>> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) return unconfiguredResult([]);

  const supabase = createPublicSupabaseClient();
  if (!supabase) return unconfiguredResult([]);

  let query = supabase
    .from("notices")
    .select("*")
    .eq("is_published", true)
    .order("published_at", { ascending: false });

  if (options?.priority && options.priority !== "all") {
    query = query.eq("priority", options.priority);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) {
    return { data: [], error: error.message, isConfigured: true };
  }
  return { data: (data as NoticeItem[]) ?? [], error: null, isConfigured: true };
}

export async function getPublishedPrograms(options?: {
  limit?: number;
  status?: string;
}): Promise<QueryResult<ProgramItem[]>> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) return unconfiguredResult([]);

  const supabase = createPublicSupabaseClient();
  if (!supabase) return unconfiguredResult([]);

  let query = supabase
    .from("programs")
    .select("*")
    .eq("is_published", true)
    .order("program_date", { ascending: false });

  if (options?.status && options.status !== "all") {
    query = query.eq("status", options.status);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) {
    return { data: [], error: error.message, isConfigured: true };
  }
  return { data: (data as ProgramItem[]) ?? [], error: null, isConfigured: true };
}

export async function getGalleryImages(options?: {
  category?: string;
  limit?: number;
}): Promise<QueryResult<GalleryImage[]>> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) return unconfiguredResult([]);

  const supabase = createPublicSupabaseClient();
  if (!supabase) return unconfiguredResult([]);

  let query = supabase
    .from("gallery_images")
    .select("*")
    .eq("is_published", true)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (options?.category && options.category !== "all") {
    query = query.eq("category", options.category);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) {
    return { data: [], error: error.message, isConfigured: true };
  }
  return { data: (data as GalleryImage[]) ?? [], error: null, isConfigured: true };
}

export async function getOrganizationStats(): Promise<{
  newsCount: number;
  membersCount: number;
  noticesCount: number;
  programsCount: number;
}> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return { newsCount: 0, membersCount: 0, noticesCount: 0, programsCount: 0 };
  }

  const supabase = createPublicSupabaseClient();
  if (!supabase) {
    return { newsCount: 0, membersCount: 0, noticesCount: 0, programsCount: 0 };
  }

  const [newsRes, membersRes, noticesRes, programsRes] = await Promise.all([
    supabase
      .from("news_articles")
      .select("id", { count: "exact", head: true })
      .eq("is_published", true),
    supabase
      .from("committee_members")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    supabase
      .from("notices")
      .select("id", { count: "exact", head: true })
      .eq("is_published", true),
    supabase
      .from("programs")
      .select("id", { count: "exact", head: true })
      .eq("is_published", true),
  ]);

  return {
    newsCount: newsRes.count ?? 0,
    membersCount: membersRes.count ?? 0,
    noticesCount: noticesRes.count ?? 0,
    programsCount: programsRes.count ?? 0,
  };
}
