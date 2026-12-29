import { cacheLife, cacheTag } from "next/cache";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import {
  getDhakaDateKey,
  getRecentDhakaDateKeys,
  REFRESH_WINDOW_MINUTES,
  type AnalyticsBreakdownItem,
  type TopPageDetail,
  type VisitorAnalyticsData,
  type VisitorSessionRecord,
} from "@/lib/analytics/parse";

function incrementBucket(
  map: Map<string, AnalyticsBreakdownItem>,
  key: string,
  label: string,
  hits: number
) {
  const existing = map.get(key);
  if (existing) {
    existing.sessions += 1;
    existing.hits += hits;
  } else {
    map.set(key, { key, label, sessions: 1, hits });
  }
}

function sortBuckets(map: Map<string, AnalyticsBreakdownItem>, limit = 8) {
  return Array.from(map.values())
    .sort((a, b) => b.sessions - a.sessions || b.hits - a.hits)
    .slice(0, limit);
}

const DEVICE_TYPE_LABELS: Record<string, string> = {
  mobile: "মোবাইল",
  desktop: "ডেস্কটপ",
  tablet: "ট্যাবলেট",
  bot: "বট / ক্রলার",
};

const ADMIN_ANALYTICS_CACHE_PROFILE = {
  stale: 30,
  revalidate: 60,
  expire: 3600,
};

async function readCachedSuperAdminVisitorAnalytics(
  todayDateKey: string,
  dateKeys: string[]
): Promise<VisitorAnalyticsData> {
  "use cache";
  cacheLife(ADMIN_ANALYTICS_CACHE_PROFILE);
  cacheTag("admin-analytics");

  const empty: VisitorAnalyticsData = {
    totals: {
      allTimeViews: 0,
      allTimeUniqueVisits: 0,
      allTimeRefreshHits: 0,
      todayViews: 0,
      todayUniqueVisitors: 0,
      todayRefreshHits: 0,
      todayBotHits: 0,
      sampledSessionsCount: 0,
      sampledHumanCount: 0,
      sampledBotCount: 0,
      mobileSharePct: 0,
    },
    dailyTrend: dateKeys.map((date) => ({
      date,
      views: 0,
      unique_visitors: 0,
      refresh_hits: 0,
    })),
    topPages: [],
    devices: [],
    browsers: [],
    operatingSystems: [],
    locations: [],
    referrers: [],
    sessions: [],
    todayDateKey,
    refreshWindowMinutes: REFRESH_WINDOW_MINUTES,
  };

  const db = getAdminFirestore();
  if (!db) return empty;

  const [totalsSnap, dailySnaps, pagesSnap, sessionsSnap] = await Promise.all([
    db.collection("analytics_meta").doc("totals").get(),
    db.getAll(...dateKeys.map((d) => db.collection("analytics_daily").doc(d))),
    db.collection("analytics_pages").orderBy("count", "desc").limit(20).get(),
    db
      .collection("visitor_sessions")
      .orderBy("last_seen_at", "desc")
      .limit(80)
      .get(),
  ]);

    const totalsData = (totalsSnap.data() ?? {}) as {
      total_views?: number;
      total_unique_visits?: number;
      total_refresh_hits?: number;
    };

    const dailyTrend = dateKeys.map((date, idx) => {
      const d = (dailySnaps[idx]?.data() ?? {}) as {
        views?: number;
        unique_visitors?: number;
        refresh_hits?: number;
        bot_hits?: number;
      };
      return {
        date,
        views: Number(d.views ?? 0),
        unique_visitors: Number(d.unique_visitors ?? 0),
        refresh_hits: Number(d.refresh_hits ?? 0),
        bot_hits: Number(d.bot_hits ?? 0),
      };
    });

    const todayEntry = dailyTrend[dailyTrend.length - 1] ?? {
      views: 0,
      unique_visitors: 0,
      refresh_hits: 0,
      bot_hits: 0,
    };

    const topPages: TopPageDetail[] = pagesSnap.docs.map((doc) => {
      const p = doc.data() as {
        page_path?: string;
        title?: string;
        count?: number;
        unique_count?: number;
        refresh_count?: number;
      };
      return {
        page_path: p.page_path ?? "/",
        title: p.title ?? p.page_path ?? "/",
        total_views: Number(p.count ?? 0),
        unique_views: Number(p.unique_count ?? 0),
        refresh_hits: Number(p.refresh_count ?? 0),
      };
    });

    const sessions: VisitorSessionRecord[] = sessionsSnap.docs.map((doc) => {
      const s = doc.data() as Omit<VisitorSessionRecord, "id">;
      return {
        id: doc.id,
        date_key: s.date_key ?? todayDateKey,
        visitor_hash: s.visitor_hash ?? doc.id.slice(-8),
        ip_address: s.ip_address ?? "অজানা",
        device_type: s.device_type ?? "desktop",
        device_label: s.device_label ?? "ডেস্কটপ",
        os: s.os ?? "অজানা",
        browser: s.browser ?? "অজানা",
        is_bot: Boolean(s.is_bot),
        user_agent: s.user_agent ?? "",
        country: s.country ?? "অজানা",
        country_code: s.country_code ?? null,
        region: s.region ?? null,
        city: s.city ?? null,
        timezone: s.timezone ?? null,
        latitude: s.latitude ?? null,
        longitude: s.longitude ?? null,
        location_label: s.location_label ?? "অজানা অবস্থান",
        referrer_source: s.referrer_source ?? "Direct (সরাসরি)",
        referrer_url: s.referrer_url ?? null,
        screen: s.screen ?? null,
        total_hits: Number(s.total_hits ?? 1),
        refresh_count: Number(s.refresh_count ?? 0),
        unique_pages_count: Number(s.unique_pages_count ?? 1),
        first_seen_at: s.first_seen_at ?? "",
        last_seen_at: s.last_seen_at ?? "",
        last_page_path: s.last_page_path ?? "/",
        last_page_title: s.last_page_title ?? s.last_page_path ?? "/",
        pages_visited: Array.isArray(s.pages_visited) ? s.pages_visited : [],
      };
    });

    const deviceMap = new Map<string, AnalyticsBreakdownItem>();
    const browserMap = new Map<string, AnalyticsBreakdownItem>();
    const osMap = new Map<string, AnalyticsBreakdownItem>();
    const locationMap = new Map<string, AnalyticsBreakdownItem>();
    const referrerMap = new Map<string, AnalyticsBreakdownItem>();

    let humanCount = 0;
    let botCount = 0;
    let mobileCount = 0;

    for (const s of sessions) {
      if (s.is_bot) {
        botCount += 1;
        continue;
      }
      humanCount += 1;
      if (s.device_type === "mobile") mobileCount += 1;

      incrementBucket(
        deviceMap,
        s.device_type,
        DEVICE_TYPE_LABELS[s.device_type] ?? s.device_type,
        s.total_hits
      );
      incrementBucket(browserMap, s.browser, s.browser, s.total_hits);
      incrementBucket(osMap, s.os, s.os, s.total_hits);
      incrementBucket(locationMap, s.location_label, s.location_label, s.total_hits);
      incrementBucket(referrerMap, s.referrer_source, s.referrer_source, s.total_hits);
    }

    const mobileSharePct =
      humanCount > 0 ? Math.round((mobileCount / humanCount) * 100) : 0;

    return {
      totals: {
        allTimeViews: Number(totalsData.total_views ?? 0),
        allTimeUniqueVisits: Number(totalsData.total_unique_visits ?? 0),
        allTimeRefreshHits: Number(totalsData.total_refresh_hits ?? 0),
        todayViews: todayEntry.views,
        todayUniqueVisitors: todayEntry.unique_visitors,
        todayRefreshHits: todayEntry.refresh_hits,
        todayBotHits: todayEntry.bot_hits,
        sampledSessionsCount: sessions.length,
        sampledHumanCount: humanCount,
        sampledBotCount: botCount,
        mobileSharePct,
      },
      dailyTrend: dailyTrend.map(({ date, views, unique_visitors, refresh_hits }) => ({
        date,
        views,
        unique_visitors,
        refresh_hits,
      })),
      topPages,
      devices: sortBuckets(deviceMap, 6),
      browsers: sortBuckets(browserMap, 8),
      operatingSystems: sortBuckets(osMap, 8),
      locations: sortBuckets(locationMap, 10),
      referrers: sortBuckets(referrerMap, 8),
      sessions,
      todayDateKey,
      refreshWindowMinutes: REFRESH_WINDOW_MINUTES,
    };
}

export async function getSuperAdminVisitorAnalytics(): Promise<{
  data: VisitorAnalyticsData;
  isConfigured: boolean;
}> {
  const todayDateKey = getDhakaDateKey();
  const dateKeys = getRecentDhakaDateKeys(14);

  const empty: VisitorAnalyticsData = {
    totals: {
      allTimeViews: 0,
      allTimeUniqueVisits: 0,
      allTimeRefreshHits: 0,
      todayViews: 0,
      todayUniqueVisitors: 0,
      todayRefreshHits: 0,
      todayBotHits: 0,
      sampledSessionsCount: 0,
      sampledHumanCount: 0,
      sampledBotCount: 0,
      mobileSharePct: 0,
    },
    dailyTrend: dateKeys.map((date) => ({
      date,
      views: 0,
      unique_visitors: 0,
      refresh_hits: 0,
    })),
    topPages: [],
    devices: [],
    browsers: [],
    operatingSystems: [],
    locations: [],
    referrers: [],
    sessions: [],
    todayDateKey,
    refreshWindowMinutes: REFRESH_WINDOW_MINUTES,
  };

  if (!getFirebaseAdminConfig().isConfigured) {
    return { data: empty, isConfigured: false };
  }

  try {
    const data = await readCachedSuperAdminVisitorAnalytics(
      todayDateKey,
      dateKeys
    );
    return { data, isConfigured: true };
  } catch {
    return { data: empty, isConfigured: true };
  }
}
