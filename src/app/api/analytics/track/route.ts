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
  if (!getFirebaseAdminConfig().isConfigured) {
    return NextResponse.json({ ok: false, skipped: "unconfigured" });
  }
  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json({ ok: false, skipped: "db_unavailable" });
  }

  let body: {
    pagePath?: string;
    pageTitle?: string;
    newsId?: string;
    referrer?: string;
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

  const headers = request.headers;
  const ip = extractClientIp(headers);
  const rawUa = (headers.get("user-agent") ?? "").slice(0, 500);
  const parsedUa = parseUserAgent(rawUa);
  const geo = parseGeoFromHeaders(headers, ip);
  const siteHost = headers.get("host");
  const ref = parseReferrerSource(body.referrer, siteHost);

  const existingVid = readCookieValue(headers.get("cookie"), VISITOR_COOKIE_NAME);
  const visitorId = existingVid || crypto.randomUUID().replace(/-/g, "");
  const shouldSetCookie = !existingVid && !parsedUa.isBot;

  // Identify same visitor per day safely: cookie-backed when available, else IP + UA
  const identitySeed = existingVid
    ? `vid:${existingVid}`
    : `ip:${ip}|ua:${rawUa.slice(0, 120)}`;
  const visitorHash = crypto
    .createHash("sha256")
    .update(identitySeed)
    .digest("hex")
    .slice(0, 16);

  const now = new Date();
  const nowIso = now.toISOString();
  const nowMs = now.getTime();
  const dateKey = getDhakaDateKey(now);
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
          is_bot: parsedUa.isBot,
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
        pages[existingIdx] = {
          ...entry,
          title: pageTitle || entry.title,
          hits: (entry.hits ?? 0) + 1,
          refreshes: (entry.refreshes ?? 0) + (withinWindow ? 1 : 0),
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
        // Keep doc lightweight (latest 25 unique pages per visitor/day)
        if (pages.length > 25) {
          pages.sort((a, b) => b.last_at.localeCompare(a.last_at));
          pages.length = 25;
        }
      }

      const keepReferrer =
        data.referrer_source && !data.referrer_source.startsWith("Direct")
          ? { source: data.referrer_source, url: data.referrer_url ?? null }
          : !ref.source.startsWith("Internal") && !ref.source.startsWith("Direct")
            ? ref
            : { source: data.referrer_source || ref.source, url: data.referrer_url ?? ref.url };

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
        refresh_count: (data.refresh_count ?? 0) + (isRefreshHit ? 1 : 0),
        unique_pages_count: (data.unique_pages_count ?? 0) + (isFirstVisitToPageToday ? 1 : 0),
        last_seen_at: nowIso,
        last_page_path: pagePath,
        last_page_title: pageTitle,
        pages_visited: pages,
      });
    });

    // Aggregate counters (bots counted separately so real audience stays accurate)
    const writes: Promise<unknown>[] = [];

    if (!parsedUa.isBot) {
      writes.push(
        db
          .collection("analytics_meta")
          .doc("totals")
          .set(
            {
              total_views: FieldValue.increment(1),
              ...(isNewUniqueToday
                ? { total_unique_visits: FieldValue.increment(1) }
                : {}),
              ...(isRefreshHit
                ? { total_refresh_hits: FieldValue.increment(1) }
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
              ...(isRefreshHit
                ? { refresh_hits: FieldValue.increment(1) }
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
              ...(isRefreshHit
                ? { refresh_count: FieldValue.increment(1) }
                : {}),
              last_viewed_at: nowIso,
            },
            { merge: true }
          )
      );

      // Only increment news views_count when NOT a rapid refresh (prevents refresh inflation)
      if (newsId && !isRefreshHit) {
        writes.push(
          db
            .collection("news_articles")
            .doc(newsId)
            .update({ views_count: FieldValue.increment(1) })
            .catch(() => null)
        );
      }
    } else {
      writes.push(
        db
          .collection("analytics_daily")
          .doc(dateKey)
          .set(
            {
              date: dateKey,
              bot_hits: FieldValue.increment(1),
            },
            { merge: true }
          )
      );
    }

    await Promise.all(writes);
  } catch {
    // Non-fatal analytics error
    return NextResponse.json({ ok: false }, { status: 200 });
  }

  const response = NextResponse.json({
    ok: true,
    isUniqueToday: isNewUniqueToday,
    isRefresh: isRefreshHit,
    isBot: parsedUa.isBot,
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
