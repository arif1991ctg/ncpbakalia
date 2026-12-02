import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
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

function sortDescDate(a: string | null | undefined, b: string | null | undefined) {
  return (b ?? "").localeCompare(a ?? "");
}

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

  if (!getFirebaseAdminConfig().isConfigured) return empty;
  const db = getAdminFirestore();
  if (!db) return empty;

  const last7Dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });

  const [
    totalsSnap,
    dailySnaps,
    pagesSnap,
    newsSnap,
    membersCountSnap,
    noticesCountSnap,
    programsCountSnap,
    galleryCountSnap,
    unreadCountSnap,
  ] = await Promise.all([
    db.collection("analytics_meta").doc("totals").get(),
    Promise.all(
      last7Dates.map((dateStr) =>
        db.collection("analytics_daily").doc(dateStr).get()
      )
    ),
    db.collection("analytics_pages").orderBy("count", "desc").limit(6).get(),
    db.collection("news_articles").get(),
    db.collection("committee_members").count().get(),
    db.collection("notices").count().get(),
    db.collection("programs").count().get(),
    db.collection("gallery_images").count().get(),
    db
      .collection("contact_messages")
      .where("status", "==", "unread")
      .count()
      .get(),
  ]);

  const totalViews = Number(totalsSnap.data()?.total_views ?? 0);
  const recent7DaysViews = dailySnaps.reduce(
    (sum, snap) => sum + Number(snap.data()?.views ?? 0),
    0
  );

  const newsRows = newsSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, "id">) }))
    .sort((a, b) => (b.views_count ?? 0) - (a.views_count ?? 0));

  const categoryMap = new Map<string, number>();
  for (const row of newsRows) {
    categoryMap.set(row.category, (categoryMap.get(row.category) ?? 0) + 1);
  }

  const topPages = pagesSnap.docs.map((d) => ({
    page_path: String(d.data().page_path ?? "/"),
    count: Number(d.data().count ?? 0),
  }));

  return {
    totalViews,
    recent7DaysViews,
    totalNews: newsRows.length,
    publishedNews: newsRows.filter((n) => n.is_published).length,
    totalMembers: membersCountSnap.data().count,
    totalNotices: noticesCountSnap.data().count,
    totalPrograms: programsCountSnap.data().count,
    totalGallery: galleryCountSnap.data().count,
    unreadMessages: unreadCountSnap.data().count,
    topNews: newsRows.slice(0, 5).map((n) => ({
      id: n.id,
      title: n.title,
      slug: n.slug,
      category: n.category,
      views_count: n.views_count ?? 0,
      published_at: n.published_at,
    })),
    topPages,
    categoryCounts: Array.from(categoryMap.entries()).map(([category, count]) => ({
      category,
      count,
    })),
  };
}

export async function getAdminNewsList(): Promise<NewsArticle[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db.collection("news_articles").get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, "id">) }))
    .sort((a, b) => sortDescDate(a.created_at, b.created_at));
}

export async function getAdminMembersList(): Promise<CommitteeMember[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db.collection("committee_members").get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<CommitteeMember, "id">) }))
    .sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) ||
        (a.created_at ?? "").localeCompare(b.created_at ?? "")
    );
}

export async function getAdminNoticesList(): Promise<NoticeItem[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db.collection("notices").get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<NoticeItem, "id">) }))
    .sort((a, b) => sortDescDate(a.published_at, b.published_at));
}

export async function getAdminProgramsList(): Promise<ProgramItem[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db.collection("programs").get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<ProgramItem, "id">) }))
    .sort((a, b) => sortDescDate(a.program_date, b.program_date));
}

export async function getAdminTickerList(): Promise<TickerMessage[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db.collection("ticker_messages").get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<TickerMessage, "id">) }))
    .sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) ||
        sortDescDate(a.created_at, b.created_at)
    );
}

export async function getAdminHeroSettings(): Promise<HeroSettings | null> {
  const db = getAdminFirestore();
  if (!db) return null;
  const snap = await db.collection("hero_settings").get();
  const rows = snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<HeroSettings, "id">) }))
    .sort((a, b) => sortDescDate(a.updated_at, b.updated_at));
  return rows[0] ?? null;
}

export async function getAdminSiteSettings(): Promise<SiteSettings | null> {
  const db = getAdminFirestore();
  if (!db) return null;
  const snap = await db.collection("site_settings").doc("main").get();
  if (!snap.exists) return null;
  return { id: snap.id, ...(snap.data() as Omit<SiteSettings, "id">) };
}

export async function getAdminGalleryList(): Promise<GalleryImage[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db.collection("gallery_images").get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryImage, "id">) }))
    .sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) ||
        sortDescDate(a.created_at, b.created_at)
    );
}

export async function getAdminContactMessages(): Promise<ContactMessage[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db.collection("contact_messages").get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, "id">) }))
    .sort((a, b) => sortDescDate(a.created_at, b.created_at));
}

export async function getAdminProfilesList(): Promise<AdminProfile[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db.collection("admin_profiles").get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<AdminProfile, "id">) }))
    .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""));
}
