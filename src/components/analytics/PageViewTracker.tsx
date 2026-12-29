"use client";

import { useEffect, useRef } from "react";

const STORAGE_KEY = "ncp_pv_v1";
const COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes — matches server window to protect Firestore quota
const MAX_STORED_PATHS = 40;

function isWithinClientCooldown(pagePath: string, nowMs: number): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw) as Record<string, number>;
    const lastTs = map[pagePath];
    return typeof lastTs === "number" && nowMs - lastTs < COOLDOWN_MS;
  } catch {
    return false;
  }
}

function markClientTracked(pagePath: string, nowMs: number): void {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const pruned: Array<[string, number]> = Object.entries(parsed).filter(
      ([, ts]) => typeof ts === "number" && nowMs - ts < COOLDOWN_MS
    );
    const filtered = pruned.filter(([p]) => p !== pagePath);
    filtered.push([pagePath, nowMs]);
    // Keep storage tiny
    const trimmed = filtered.slice(-MAX_STORED_PATHS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(trimmed)));
  } catch {
    // Storage disabled or full — server-side guard still protects Firestore
  }
}

export function PageViewTracker({
  pagePath,
  pageTitle,
  newsId,
}: {
  pagePath: string;
  pageTitle?: string;
  newsId?: string;
}) {
  const trackedRef = useRef<string | null>(null);

  useEffect(() => {
    // Skip automated headless browsers (Playwright, Puppeteer, Selenium fake traffic)
    if (typeof navigator !== "undefined" && navigator.webdriver) {
      return;
    }
    if (
      typeof document !== "undefined" &&
      (document as Document & { prerendering?: boolean }).prerendering
    ) {
      return;
    }

    const key = `${pagePath}|${newsId ?? ""}`;
    if (trackedRef.current === key) return;
    trackedRef.current = key;

    const nowMs = Date.now();
    // Layer 1: Skip API & Firestore completely when refreshing the same page within 30 minutes
    if (isWithinClientCooldown(pagePath, nowMs)) {
      return;
    }

    const run = () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState !== "visible"
      ) {
        return;
      }
      markClientTracked(pagePath, Date.now());

      let utmSource: string | undefined;
      let utmCampaign: string | undefined;
      try {
        const params = new URLSearchParams(window.location.search);
        const rawSource = (params.get("utm_source") || params.get("ref") || "").trim();
        const rawCampaign = (params.get("utm_campaign") || "").trim();
        if (rawSource) utmSource = rawSource.slice(0, 40);
        if (rawCampaign) utmCampaign = rawCampaign.slice(0, 40);
      } catch {
        // Ignore malformed URL query strings
      }

      const payload: {
        pagePath: string;
        pageTitle?: string;
        newsId?: string;
        referrer: string;
        utmSource?: string;
        utmCampaign?: string;
        screen: string;
      } = {
        pagePath,
        pageTitle,
        newsId,
        referrer: typeof document !== "undefined" ? document.referrer : "",
        ...(utmSource ? { utmSource } : {}),
        ...(utmCampaign ? { utmCampaign } : {}),
        screen:
          typeof window !== "undefined" && window.screen
            ? `${window.screen.width}x${window.screen.height}`
            : "",
      };

      void fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {
        // Non-fatal analytics failure
      });
    };

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof w.requestIdleCallback === "function") {
      const idleId = w.requestIdleCallback(run, { timeout: 2500 });
      return () => w.cancelIdleCallback?.(idleId);
    }

    const timer = window.setTimeout(run, 1000);
    return () => window.clearTimeout(timer);
  }, [pagePath, pageTitle, newsId]);

  return null;
}
