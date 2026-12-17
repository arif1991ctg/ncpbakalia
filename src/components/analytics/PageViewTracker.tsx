"use client";

import { useEffect, useRef } from "react";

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
    const key = `${pagePath}|${newsId ?? ""}`;
    if (trackedRef.current === key) return;
    trackedRef.current = key;

    const run = () => {
      const payload = {
        pagePath,
        pageTitle,
        newsId,
        referrer: typeof document !== "undefined" ? document.referrer : "",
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
