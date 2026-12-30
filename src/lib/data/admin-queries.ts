import { cacheLife, cacheTag } from "next/cache";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import { resolveOfficialWebsiteHost } from "@/lib/seo/site";
import { getPendingAuthorizationRequests } from "@/lib/data/authorization-requests";
import { resolveUserPermissions } from "@/lib/auth/permissions";
import { normalizeTickerLink } from "@/lib/utils/ticker";
import {
  NEWS_CATEGORIES,
  type AdminProfile,
  AnalyticsSummary,
  CommitteeMember,
  ContactMessage,
  GalleryImage,
  HeroSettings,
  NewsArticle,
  NoticeItem,
  PendingReviewItem,
  ProgramItem,
  SiteSettings,
  TickerMessage,
} from "@/types/database";

const ADMIN_SHORT_CACHE = {
  stale: 30,
  revalidate: 60,
  expire: 3600,
};

function sortDescDate(a: string | null | undefined, b: string | null | undefined) {
  return (b ?? "").localeCompare(a ?? "");
}

async function readCachedAdminAnalyticsSummary(
  last7Dates: string[]
): Promise<AnalyticsSummary> {
  "use cache";
  cacheLife(ADMIN_SHORT_CACHE);
  cacheTag("admin-summary");

  const empty: AnalyticsSummary = {
    totalViews: 0,
    recent7DaysViews: 0,
    dailyViews: [],
    totalNews: 0,
    publishedNews: 0,
    totalMembers: 0,
    totalNotices: 0,
    totalPrograms: 0,
    totalGallery: 0,
    unreadMessages: 0,
    pendingMembershipApplications: 0,
    totalMembershipApplications: 0,
    topNews: [],
    topPages: [],
    categoryCounts: [],
  };

  const db = getAdminFirestore();
  if (!db) return empty;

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
    membershipSnap,
  ] = await Promise.all([
    db.collection("analytics_meta").doc("totals").get(),
    db.getAll(
      ...last7Dates.map((dateStr) =>
        db.collection("analytics_daily").doc(dateStr)
      )
    ),
    db.collection("analytics_pages").orderBy("count", "desc").limit(6).get(),
    db
      .collection("news_articles")
      .select("title", "slug", "category", "views_count", "published_at", "is_published")
      .get(),
    db.collection("committee_members").count().get(),
    db.collection("notices").count().get(),
    db.collection("programs").count().get(),
    db.collection("gallery_images").count().get(),
    db
      .collection("contact_messages")
      .where("status", "==", "unread")
      .count()
      .get(),
    db
      .collection("membership_applications")
      .select("is_deleted", "status")
      .get(),
  ]);

  const totalViews = Number(totalsSnap.data()?.total_views ?? 0);
  const dailyViews = last7Dates
    .map((date, idx) => ({
      date,
      views: Number(dailySnaps[idx]?.data()?.views ?? 0),
    }))
    .reverse();
  const recent7DaysViews = dailyViews.reduce((sum, d) => sum + d.views, 0);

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

  const activeMembershipDocs = membershipSnap.docs.filter(
    (d) => !d.data().is_deleted
  );
  const pendingMembershipCount = activeMembershipDocs.filter(
    (d) => (d.data().status ?? "pending") === "pending"
  ).length;

  return {
    totalViews,
    recent7DaysViews,
    dailyViews,
    totalNews: newsRows.length,
    publishedNews: newsRows.filter((n) => n.is_published).length,
    totalMembers: membersCountSnap.data().count,
    totalNotices: noticesCountSnap.data().count,
    totalPrograms: programsCountSnap.data().count,
    totalGallery: galleryCountSnap.data().count,
    unreadMessages: unreadCountSnap.data().count,
    pendingMembershipApplications: pendingMembershipCount,
    totalMembershipApplications: activeMembershipDocs.length,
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

export async function getAdminAnalyticsSummary(): Promise<AnalyticsSummary> {
  const empty: AnalyticsSummary = {
    totalViews: 0,
    recent7DaysViews: 0,
    dailyViews: [],
    totalNews: 0,
    publishedNews: 0,
    totalMembers: 0,
    totalNotices: 0,
    totalPrograms: 0,
    totalGallery: 0,
    unreadMessages: 0,
    pendingMembershipApplications: 0,
    totalMembershipApplications: 0,
    topNews: [],
    topPages: [],
    categoryCounts: [],
  };
  if (!getFirebaseAdminConfig().isConfigured) return empty;
  const last7Dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  try {
    return await readCachedAdminAnalyticsSummary(last7Dates);
  } catch {
    return empty;
  }
}

export async function getAdminNewsList(): Promise<NewsArticle[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db
    .collection("news_articles")
    .orderBy("created_at", "desc")
    .limit(150)
    .get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, "id">) }))
    .sort((a, b) => sortDescDate(a.created_at, b.created_at));
}

export async function getAdminNewsById(id: string): Promise<NewsArticle | null> {
  const cleanId = decodeURIComponent(id).trim();
  if (!cleanId) return null;
  const db = getAdminFirestore();
  if (!db) return null;
  const doc = await db.collection("news_articles").doc(cleanId).get();
  if (!doc.exists) return null;
  return { id: doc.id, ...(doc.data() as Omit<NewsArticle, "id">) };
}

/** Merges preset news categories, saved custom categories, and categories used in existing articles. */
export async function getAdminNewsCategories(
  articles: Pick<NewsArticle, "category">[] = []
): Promise<string[]> {
  const merged = new Set<string>(NEWS_CATEGORIES);
  const db = getAdminFirestore();
  if (db) {
    try {
      const snap = await db
        .collection("news_categories")
        .select("name", "created_at")
        .get();
      const customRows = snap.docs
        .map((d) => ({
          name: String(d.data().name ?? "").trim(),
          created_at: String(d.data().created_at ?? ""),
        }))
        .filter((r) => Boolean(r.name))
        .sort((a, b) => a.created_at.localeCompare(b.created_at));
      for (const row of customRows) {
        merged.add(row.name);
      }
    } catch {
      // Ignore collection lookup failure and fall back to articles + presets
    }
  }
  for (const article of articles) {
    const clean = (article.category ?? "").trim();
    if (clean) merged.add(clean);
  }
  return Array.from(merged);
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
  const snap = await db
    .collection("notices")
    .orderBy("created_at", "desc")
    .limit(150)
    .get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<NoticeItem, "id">) }))
    .sort((a, b) => sortDescDate(a.published_at, b.published_at));
}

export async function getAdminProgramsList(): Promise<ProgramItem[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db
    .collection("programs")
    .orderBy("created_at", "desc")
    .limit(150)
    .get();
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

/** Normalized active ticker link_url values for 1-click admin status badges. */
export async function getAdminActiveTickerUrls(): Promise<string[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db
    .collection("ticker_messages")
    .where("is_active", "==", true)
    .select("link_url")
    .get();
  const urls = new Set<string>();
  for (const doc of snap.docs) {
    const norm = normalizeTickerLink(String(doc.data().link_url ?? ""));
    if (norm) urls.add(norm);
  }
  return Array.from(urls);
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
  const raw = snap.data() as Omit<SiteSettings, "id">;
  return {
    id: snap.id,
    ...raw,
    website: resolveOfficialWebsiteHost(raw.website),
  };
}

export async function getAdminGalleryList(): Promise<GalleryImage[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db
    .collection("gallery_images")
    .orderBy("created_at", "desc")
    .limit(200)
    .get();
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
  const snap = await db
    .collection("contact_messages")
    .orderBy("created_at", "desc")
    .limit(200)
    .get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, "id">) }))
    .sort((a, b) => sortDescDate(a.created_at, b.created_at));
}

export async function getAdminProfilesList(): Promise<AdminProfile[]> {
  const db = getAdminFirestore();
  if (!db) return [];
  const snap = await db
    .collection("admin_profiles")
    .select(
      "username",
      "full_name",
      "email",
      "email_verified",
      "email_verified_at",
      "role",
      "designation",
      "photo_url",
      "permissions",
      "session_version",
      "is_active",
      "created_at",
      "updated_at"
    )
    .get();
  return snap.docs
    .map((d) => {
      const raw = d.data() as Omit<AdminProfile, "id" | "permissions"> & {
        email_verified?: boolean;
        email_verified_at?: string | null;
        permissions?: Partial<Record<string, unknown>>;
        session_version?: number;
      };
      return {
        id: d.id,
        username: raw.username ?? null,
        full_name: raw.full_name,
        email: raw.email,
        email_verified: Boolean(raw.email_verified),
        email_verified_at: raw.email_verified_at ?? null,
        role: raw.role,
        designation: raw.designation ?? null,
        photo_url: raw.photo_url ?? null,
        permissions: resolveUserPermissions(raw.role, raw.permissions),
        session_version: Number(raw.session_version ?? 1),
        is_active: raw.is_active,
        created_at: raw.created_at,
        updated_at: raw.updated_at,
      };
    })
    .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""));
}

export async function getPendingApprovalsList(): Promise<PendingReviewItem[]> {
  "use cache";
  cacheLife(ADMIN_SHORT_CACHE);
  cacheTag("admin-badges");

  const db = getAdminFirestore();
  if (!db) return [];

    const [newsSnap, noticesSnap, programsSnap, tickerSnap, gallerySnap] =
      await Promise.all([
        db
          .collection("news_articles")
          .where("approval_status", "==", "pending")
          .select("title", "category", "submitted_by_name", "author_name", "submitted_by_designation", "updated_at", "created_at")
          .get(),
        db
          .collection("notices")
          .where("approval_status", "==", "pending")
          .select("title", "category", "submitted_by_name", "submitted_by_designation", "updated_at", "created_at")
          .get(),
        db
          .collection("programs")
          .where("approval_status", "==", "pending")
          .select("title", "venue", "submitted_by_name", "submitted_by_designation", "updated_at", "created_at")
          .get(),
        db
          .collection("ticker_messages")
          .where("approval_status", "==", "pending")
          .select("text", "tag", "submitted_by_name", "submitted_by_designation", "updated_at", "created_at")
          .get(),
        db
          .collection("gallery_images")
          .where("approval_status", "==", "pending")
          .select("title", "category", "submitted_by_name", "submitted_by_designation", "created_at")
          .get(),
      ]);

    const items: PendingReviewItem[] = [];

    for (const d of newsSnap.docs) {
      const data = d.data() as Omit<NewsArticle, "id">;
      items.push({
        id: d.id,
        collection: "news_articles",
        typeLabel: "সংবাদ",
        title: data.title,
        subtitle: data.category,
        submittedByName: data.submitted_by_name || data.author_name || "সম্পাদক",
        submittedByDesignation: data.submitted_by_designation || "প্রচার ও প্রকাশনা",
        createdAt: data.updated_at || data.created_at,
        adminHref: "/admin/news",
      });
    }

    for (const d of noticesSnap.docs) {
      const data = d.data() as Omit<NoticeItem, "id">;
      items.push({
        id: d.id,
        collection: "notices",
        typeLabel: "নোটিশ",
        title: data.title,
        subtitle: data.category,
        submittedByName: data.submitted_by_name || "দপ্তর",
        submittedByDesignation: data.submitted_by_designation || "দপ্তর সম্পাদক",
        createdAt: data.updated_at || data.created_at,
        adminHref: "/admin/notices",
      });
    }

    for (const d of programsSnap.docs) {
      const data = d.data() as Omit<ProgramItem, "id">;
      items.push({
        id: d.id,
        collection: "programs",
        typeLabel: "কর্মসূচি",
        title: data.title,
        subtitle: data.venue,
        submittedByName: data.submitted_by_name || "দপ্তর",
        submittedByDesignation: data.submitted_by_designation || "দপ্তর সম্পাদক",
        createdAt: data.updated_at || data.created_at,
        adminHref: "/admin/notices",
      });
    }

    for (const d of tickerSnap.docs) {
      const data = d.data() as Omit<TickerMessage, "id">;
      items.push({
        id: d.id,
        collection: "ticker_messages",
        typeLabel: "ঘোষণা টিকার",
        title: data.text,
        subtitle: data.tag,
        submittedByName: data.submitted_by_name || "ব্যবহারকারী",
        submittedByDesignation: data.submitted_by_designation || "দপ্তর / প্রচার",
        createdAt: data.updated_at || data.created_at,
        adminHref: "/admin/ticker",
      });
    }

    for (const d of gallerySnap.docs) {
      const data = d.data() as Omit<GalleryImage, "id">;
      items.push({
        id: d.id,
        collection: "gallery_images",
        typeLabel: "ফটো গ্যালারি",
        title: data.title,
        subtitle: data.category,
        submittedByName: data.submitted_by_name || "প্রচার ও প্রকাশনা",
        submittedByDesignation:
          data.submitted_by_designation || "প্রচার ও প্রকাশনা সম্পাদক",
        createdAt: data.created_at,
        adminHref: "/admin/gallery",
      });
    }

    return items.sort((a, b) => sortDescDate(a.createdAt, b.createdAt));
}

async function readCachedAdminShellBadges(
  includePending: boolean,
  includeMessages: boolean,
  includeMembership: boolean,
  includeTreasuryApproval: boolean,
  includeBlood: boolean
): Promise<{
  pendingCount: number;
  pendingContentCount: number;
  pendingAuthCount: number;
  unreadMessagesCount: number;
  pendingMembershipCount: number;
  treasuryPendingCount: number;
  openBloodRequestsCount: number;
}> {
  "use cache";
  cacheLife(ADMIN_SHORT_CACHE);
  cacheTag("admin-badges");

  const db = getAdminFirestore();
  if (!db) {
    return {
      pendingCount: 0,
      pendingContentCount: 0,
      pendingAuthCount: 0,
      unreadMessagesCount: 0,
      pendingMembershipCount: 0,
      treasuryPendingCount: 0,
      openBloodRequestsCount: 0,
    };
  }

  const pendingContentPromise = includePending
    ? getPendingApprovalsList().then((items) => items.length)
    : Promise.resolve(0);

  const pendingAuthPromise = includePending
    ? getPendingAuthorizationRequests().then((items) => items.length)
    : Promise.resolve(0);

  const messagesPromise = includeMessages
    ? db
        .collection("contact_messages")
        .where("status", "==", "unread")
        .count()
        .get()
        .then((s) => Number(s.data().count ?? 0))
    : Promise.resolve(0);

  const membershipPromise = includeMembership
    ? db
        .collection("membership_applications")
        .where("status", "==", "pending")
        .select("is_deleted")
        .get()
        .then((s) => s.docs.filter((d) => !d.data().is_deleted).length)
    : Promise.resolve(0);

  const treasuryPromise = includeTreasuryApproval
    ? db
        .collection("treasury_transactions")
        .where("status", "==", "pending_approval")
        .count()
        .get()
        .then((s) => Number(s.data().count ?? 0))
    : Promise.resolve(0);

  const bloodPromise = includeBlood
    ? db
        .collection("blood_requests")
        .where("status", "in", ["open", "coordinating"])
        .count()
        .get()
        .then((s) => Number(s.data().count ?? 0))
    : Promise.resolve(0);

  const [
    pendingContentCount,
    pendingAuthCount,
    unreadMessagesCount,
    pendingMembershipCount,
    treasuryPendingCount,
    openBloodRequestsCount,
  ] = await Promise.all([
    pendingContentPromise,
    pendingAuthPromise,
    messagesPromise,
    membershipPromise,
    treasuryPromise,
    bloodPromise,
  ]);

  return {
    pendingCount: pendingContentCount + pendingAuthCount,
    pendingContentCount,
    pendingAuthCount,
    unreadMessagesCount,
    pendingMembershipCount,
    treasuryPendingCount,
    openBloodRequestsCount,
  };
}

export async function getAdminShellBadges(options: {
  includePending: boolean;
  includeMessages: boolean;
  includeMembership?: boolean;
  includeTreasuryApproval?: boolean;
  includeBlood?: boolean;
}): Promise<{
  pendingCount: number;
  pendingContentCount: number;
  pendingAuthCount: number;
  unreadMessagesCount: number;
  pendingMembershipCount: number;
  treasuryPendingCount: number;
  openBloodRequestsCount: number;
}> {
  if (!getFirebaseAdminConfig().isConfigured) {
    return {
      pendingCount: 0,
      pendingContentCount: 0,
      pendingAuthCount: 0,
      unreadMessagesCount: 0,
      pendingMembershipCount: 0,
      treasuryPendingCount: 0,
      openBloodRequestsCount: 0,
    };
  }

  try {
    return await readCachedAdminShellBadges(
      Boolean(options.includePending),
      Boolean(options.includeMessages),
      Boolean(options.includeMembership),
      Boolean(options.includeTreasuryApproval),
      Boolean(options.includeBlood)
    );
  } catch {
    return {
      pendingCount: 0,
      pendingContentCount: 0,
      pendingAuthCount: 0,
      unreadMessagesCount: 0,
      pendingMembershipCount: 0,
      treasuryPendingCount: 0,
      openBloodRequestsCount: 0,
    };
  }
}
