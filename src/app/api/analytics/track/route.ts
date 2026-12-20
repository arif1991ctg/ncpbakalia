import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import {
  extractClientIp,
  getDhakaDateKey,
  parseGeoFromHeaders,
  parseReferrerSource,
  parseUserAgent,
  REFRESH_WINDOW_MS,
  VISITOR_COOKIE_NAME,
  type VisitorSessionPageHit,
} from "@/lib/analytics/parse";

// Layer 2: Lightweight in-memory guards per warm server instance (0 Firestore quota on hits!)
const MAX_CACHE_ENTRIES = 2500;
const IP_RATE_WINDOW_MS = 60 * 1000;
const IP_MAX_EVENTS_PER_WINDOW = 15;

const recentPageHits = new Map<string, number>();
const ipRateBuckets = new Map<string, { count: number; resetAt: number }>();

function pruneMapIfLarge<K, V>(map: Map<K, V>, shouldDelete: (val: V) => boolean) {
  if (map.size < MAX_CACHE_ENTRIES) return;
  for (const [k, v] of map) {
    if (shouldDelete(v)) map.delete(k);
  }
  if (map.size >= MAX_CACHE_ENTRIES) {
    map.clear();
  }
}

function isIpRateLimited(ip: string, nowMs: number): boolean {
  pruneMapIfLarge(ipRateBuckets, (b) => b.resetAt <= nowMs);
  const existing = ipRateBuckets.get(ip);
  if (!existing || existing.resetAt <= nowMs) {
    ipRateBuckets.set(ip, { count: 1, resetAt: nowMs + IP_RATE_WINDOW_MS });
    return false;
  }
  existing.count += 1;
  return existing.count > IP_MAX_EVENTS_PER_WINDOW;
}

function isInMemoryCooldown(dedupKey: string, nowMs: number): boolean {
  pruneMapIfLarge(recentPageHits, (ts) => nowMs - ts >= REFRESH_WINDOW_MS);
  const last = recentPageHits.get(dedupKey);
  if (typeof last === "number" && nowMs - last < REFRESH_WINDOW_MS) {
    return true;
  }
  recentPageHits.set(dedupKey, nowMs);
  return false;
}

function isSameOriginRequest(headers: Headers): boolean {
  const origin = headers.get("origin");
  if (!origin) return true; // Some privacy browsers omit Origin on same-origin POST
  const host = headers.get("x-forwarded-host") || headers.get("host");
  if (!host) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    return originHost === host.toLowerCase();
  } catch {
    return false;
  }
}

function readCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) {
      const value = rest.join("=").trim();
      return value && /^[a-zA-Z0-9_-]{8,80}$/.test(value) ? value : null;
    }
  }
  return null;
}

export async function POST(request: Request) {
  const headers = request.headers;

  // Reject cross-origin abuse requests before touching Firestore
  if (!isSameOriginRequest(headers)) {
    return NextResponse.json({ ok: false, skipped: "cross_origin" }, { status: 403 });
  }

  if (!getFirebaseAdminConfig().isConfigured) {
    return NextResponse.json({ ok: false, skipped: "unconfigured" });
  }

  let body: {
    pagePath?: string;
    pageTitle?: string;
    newsId?: string;
    referrer?: string;
    utmSource?: string;
    utmCampaign?: string;
    screen?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, skipped: "invalid_json" }, { status: 400 });
  }

  const rawPath = (body.pagePath ?? "").trim().slice(0, 200);
  if (!rawPath || rawPath.startsWith("/admin") || rawPath.startsWith("/api")) {
    return NextResponse.json({ ok: true, skipped: "ignored_path" });
  }
  const pagePath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  const pageTitle = (body.pageTitle ?? pagePath).trim().slice(0, 140);
  const newsId =
    typeof body.newsId === "string" && /^[a-zA-Z0-9_-]{4,80}$/.test(body.newsId)
      ? body.newsId
      : null;
  const screen =
    typeof body.screen === "string" && /^\d{2,5}x\d{2,5}$/.test(body.screen.trim())
      ? body.screen.trim()
      : null;

  const rawUa = (headers.get("user-agent") ?? "").slice(0, 500);
  const parsedUa = parseUserAgent(rawUa);

  // Layer 3: Drop bots/crawlers BEFORE touching Firestore to protect free-tier daily quota
  if (parsedUa.isBot) {
    return NextResponse.json({ ok: true, skipped: "bot" });
  }

  const now = new Date();
  const nowMs = now.getTime();
  const ip = extractClientIp(headers);

  // Rate limit aggressive scripts / rapid hammering per IP
  if (isIpRateLimited(ip, nowMs)) {
    return NextResponse.json({ ok: true, skipped: "rate_limited" });
  }

  const existingVid = readCookieValue(headers.get("cookie"), VISITOR_COOKIE_NAME);
  const visitorId = existingVid || crypto.randomUUID().replace(/-/g, "");
  const shouldSetCookie = !existingVid;

  const identitySeed = existingVid
    ? `vid:${existingVid}`
    : `ip:${ip}|ua:${rawUa.slice(0, 120)}`;
  const visitorHash = crypto
    .createHash("sha256")
    .update(identitySeed)
    .digest("hex")
    .slice(0, 16);

  const dateKey = getDhakaDateKey(now);
  const dedupKey = `${dateKey}:${visitorHash}:${pagePath}`;

  // Skip Firestore completely if same visitor already recorded this page within 30 minutes
  if (isInMemoryCooldown(dedupKey, nowMs)) {
    return NextResponse.json({
      ok: true,
      skipped: "cooldown",
      isRefresh: true,
    });
  }

  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json({ ok: false, skipped: "db_unavailable" });
  }

  const geo = parseGeoFromHeaders(headers, ip);
  const siteHost = headers.get("host");
  const utmSource =
    typeof body.utmSource === "string" ? body.utmSource.slice(0, 40) : null;
  const utmCampaign =
    typeof body.utmCampaign === "string" ? body.utmCampaign.slice(0, 40) : null;
  const ref = parseReferrerSource(
    body.referrer,
    siteHost,
    utmSource,
    parsedUa.browser,
    utmCampaign
  );

  const nowIso = now.toISOString();
  const sessionDocId = `${dateKey}_${visitorHash}`;
  const pageKey =
    encodeURIComponent(pagePath).replace(/%/g, "_").slice(0, 180) || "root";

  let isNewUniqueToday = false;
  let isRefreshHit = false;
  let isFirstVisitToPageToday = false;

  try {
    const sessionRef = db.collection("visitor_sessions").doc(sessionDocId);

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(sessionRef);

      if (!snap.exists) {
        isNewUniqueToday = true;
        isFirstVisitToPageToday = true;
        const firstPage: VisitorSessionPageHit = {
          path: pagePath,
          title: pageTitle,
          hits: 1,
          refreshes: 0,
          first_at: nowIso,
          last_at: nowIso,
        };
        tx.set(sessionRef, {
          date_key: dateKey,
          visitor_hash: visitorHash,
          ip_address: ip,
          device_type: parsedUa.deviceType,
          device_label: parsedUa.deviceLabel,
          os: parsedUa.os,
          browser: parsedUa.browser,
          is_bot: false,
          user_agent: rawUa,
          country: geo.country,
          country_code: geo.countryCode,
          region: geo.region,
          city: geo.city,
          timezone: geo.timezone,
          latitude: geo.latitude,
          longitude: geo.longitude,
          location_label: geo.displayLabel,
          referrer_source: ref.source,
          referrer_url: ref.url,
          screen,
          total_hits: 1,
          refresh_count: 0,
          unique_pages_count: 1,
          first_seen_at: nowIso,
          last_seen_at: nowIso,
          last_page_path: pagePath,
          last_page_title: pageTitle,
          pages_visited: [firstPage],
        });
        return;
      }

      const data = snap.data() as {
        pages_visited?: VisitorSessionPageHit[];
        total_hits?: number;
        refresh_count?: number;
        unique_pages_count?: number;
        location_label?: string;
        screen?: string | null;
        referrer_source?: string;
        referrer_url?: string | null;
      };

      const pages: VisitorSessionPageHit[] = Array.isArray(data.pages_visited)
        ? [...data.pages_visited]
        : [];
      const existingIdx = pages.findIndex((p) => p.path === pagePath);

      if (existingIdx !== -1) {
        const entry = pages[existingIdx]!;
        const lastMs = Date.parse(entry.last_at);
        const withinWindow = !Number.isNaN(lastMs) && nowMs - lastMs < REFRESH_WINDOW_MS;
        isRefreshHit = withinWindow;
        if (withinWindow) {
          // Cold-start safety: record refresh count on session only, skip aggregate writes below!
          pages[existingIdx] = {
            ...entry,
            refreshes: (entry.refreshes ?? 0) + 1,
          };
          tx.update(sessionRef, {
            refresh_count: (data.refresh_count ?? 0) + 1,
            pages_visited: pages,
          });
          return;
        }
        pages[existingIdx] = {
          ...entry,
          title: pageTitle || entry.title,
          hits: (entry.hits ?? 0) + 1,
          last_at: nowIso,
        };
      } else {
        isFirstVisitToPageToday = true;
        pages.push({
          path: pagePath,
          title: pageTitle,
          hits: 1,
          refreshes: 0,
          first_at: nowIso,
          last_at: nowIso,
        });
        if (pages.length > 25) {
          pages.sort((a, b) => b.last_at.localeCompare(a.last_at));
          pages.length = 25;
        }
      }

      const isWeakSource = (s?: string) =>
        !s || s.startsWith("Direct") || s.startsWith("Internal");
      const shouldUpgradeReferrer =
        isWeakSource(data.referrer_source) && !isWeakSource(ref.source);
      const keepReferrer = shouldUpgradeReferrer
        ? ref
        : data.referrer_source
          ? { source: data.referrer_source, url: data.referrer_url ?? null }
          : ref;

      tx.update(sessionRef, {
        ip_address: ip,
        location_label:
          geo.countryCode || geo.city ? geo.displayLabel : data.location_label || geo.displayLabel,
        ...(geo.countryCode || geo.city
          ? {
              country: geo.country,
              country_code: geo.countryCode,
              region: geo.region,
              city: geo.city,
              timezone: geo.timezone,
              latitude: geo.latitude,
              longitude: geo.longitude,
            }
          : {}),
        referrer_source: keepReferrer.source,
        referrer_url: keepReferrer.url,
        screen: screen || data.screen || null,
        total_hits: (data.total_hits ?? 0) + 1,
        unique_pages_count: (data.unique_pages_count ?? 0) + (isFirstVisitToPageToday ? 1 : 0),
        last_seen_at: nowIso,
        last_page_path: pagePath,
        last_page_title: pageTitle,
        pages_visited: pages,
      });
    });

    // Layer 4: On cold-start repeat refreshes within 30m, skip all 3 aggregate writes (saves 75% quota!)
    if (!isRefreshHit) {
      const writes: Promise<unknown>[] = [
        db
          .collection("analytics_meta")
          .doc("totals")
          .set(
            {
              total_views: FieldValue.increment(1),
              ...(isNewUniqueToday
                ? { total_unique_visits: FieldValue.increment(1) }
                : {}),
            },
            { merge: true }
          ),
        db
          .collection("analytics_daily")
          .doc(dateKey)
          .set(
            {
              date: dateKey,
              views: FieldValue.increment(1),
              ...(isNewUniqueToday
                ? { unique_visitors: FieldValue.increment(1) }
                : {}),
            },
            { merge: true }
          ),
        db
          .collection("analytics_pages")
          .doc(pageKey)
          .set(
            {
              page_path: pagePath,
              title: pageTitle,
              count: FieldValue.increment(1),
              ...(isFirstVisitToPageToday
                ? { unique_count: FieldValue.increment(1) }
                : {}),
              last_viewed_at: nowIso,
            },
            { merge: true }
          ),
      ];

      if (newsId) {
        writes.push(
          db
            .collection("news_articles")
            .doc(newsId)
            .update({ views_count: FieldValue.increment(1) })
            .catch(() => null)
        );
      }

      await Promise.all(writes);
    }
  } catch {
    // Non-fatal analytics error
    return NextResponse.json({ ok: false }, { status: 200 });
  }

  const response = NextResponse.json({
    ok: true,
    isUniqueToday: isNewUniqueToday,
    isRefresh: isRefreshHit,
  });

  if (shouldSetCookie) {
    response.cookies.set(VISITOR_COOKIE_NAME, visitorId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return response;
}
