import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type {
  AdminProfile,
  AnalyticsSummary,
  CommitteeMember,
  ContactMessage,
  GalleryImage,
  HeroSettings,
  NewsArticle,
  NoticeItem,
  ProgramItem,
  SiteSettings,
  TickerMessage,
} from "@/types/database";

export async function getAdminAnalyticsSummary(): Promise<AnalyticsSummary> {
  const empty: AnalyticsSummary = {
    totalViews: 0,
    recent7DaysViews: 0,
    totalNews: 0,
    publishedNews: 0,
    totalMembers: 0,
    totalNotices: 0,
    totalPrograms: 0,
    totalGallery: 0,
    unreadMessages: 0,
    topNews: [],
    topPages: [],
    categoryCounts: [],
  };

  if (!getSupabaseConfig().isConfigured) return empty;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return empty;

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [
    viewsTotalRes,
    views7dRes,
    newsAllRes,
    membersRes,
    noticesRes,
    programsRes,
    galleryRes,
    unreadRes,
    recentEventsRes,
  ] = await Promise.all([
    supabase.from("analytics_events").select("id", { count: "exact", head: true }),
    supabase
      .from("analytics_events")
      .select("id", { count: "exact", head: true })
      .gte("created_at", sevenDaysAgo),
    supabase
      .from("news_articles")
      .select("id, title, slug, category, views_count, published_at, is_published")
      .order("views_count", { ascending: false }),
    supabase.from("committee_members").select("id", { count: "exact", head: true }),
    supabase.from("notices").select("id", { count: "exact", head: true }),
    supabase.from("programs").select("id", { count: "exact", head: true }),
    supabase.from("gallery_images").select("id", { count: "exact", head: true }),
    supabase
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .eq("status", "unread"),
    supabase
      .from("analytics_events")
      .select("page_path")
      .order("created_at", { ascending: false })
      .limit(500),
  ]);

  const newsRows = (newsAllRes.data ?? []) as Array<{
    id: string;
    title: string;
    slug: string;
    category: string;
    views_count: number;
    published_at: string | null;
    is_published: boolean;
  }>;

  const categoryMap = new Map<string, number>();
  for (const row of newsRows) {
    categoryMap.set(row.category, (categoryMap.get(row.category) ?? 0) + 1);
  }

  const pageMap = new Map<string, number>();
  for (const evt of (recentEventsRes.data ?? []) as Array<{ page_path: string }>) {
    pageMap.set(evt.page_path, (pageMap.get(evt.page_path) ?? 0) + 1);
  }

  const topPages = Array.from(pageMap.entries())
    .map(([page_path, count]) => ({ page_path, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    totalViews: viewsTotalRes.count ?? 0,
    recent7DaysViews: views7dRes.count ?? 0,
    totalNews: newsRows.length,
    publishedNews: newsRows.filter((n) => n.is_published).length,
    totalMembers: membersRes.count ?? 0,
    totalNotices: noticesRes.count ?? 0,
    totalPrograms: programsRes.count ?? 0,
    totalGallery: galleryRes.count ?? 0,
    unreadMessages: unreadRes.count ?? 0,
    topNews: newsRows.slice(0, 5),
    topPages,
    categoryCounts: Array.from(categoryMap.entries()).map(([category, count]) => ({
      category,
      count,
    })),
  };
}

export async function getAdminNewsList(): Promise<NewsArticle[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("news_articles")
    .select("*")
    .order("created_at", { ascending: false });
  return (data as NewsArticle[]) ?? [];
}

export async function getAdminMembersList(): Promise<CommitteeMember[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("committee_members")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });
  return (data as CommitteeMember[]) ?? [];
}

export async function getAdminNoticesList(): Promise<NoticeItem[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("notices")
    .select("*")
    .order("published_at", { ascending: false });
  return (data as NoticeItem[]) ?? [];
}

export async function getAdminProgramsList(): Promise<ProgramItem[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("programs")
    .select("*")
    .order("program_date", { ascending: false });
  return (data as ProgramItem[]) ?? [];
}

export async function getAdminTickerList(): Promise<TickerMessage[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("ticker_messages")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });
  return (data as TickerMessage[]) ?? [];
}

export async function getAdminHeroSettings(): Promise<HeroSettings | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("hero_settings")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as HeroSettings | null) ?? null;
}

export async function getAdminSiteSettings(): Promise<SiteSettings | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("site_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  return (data as SiteSettings | null) ?? null;
}

export async function getAdminGalleryList(): Promise<GalleryImage[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("gallery_images")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });
  return (data as GalleryImage[]) ?? [];
}

export async function getAdminContactMessages(): Promise<ContactMessage[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("contact_messages")
    .select("*")
    .order("created_at", { ascending: false });
  return (data as ContactMessage[]) ?? [];
}

export async function getAdminProfilesList(): Promise<AdminProfile[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("admin_profiles")
    .select("*")
    .order("created_at", { ascending: true });
  return (data as AdminProfile[]) ?? [];
}
