"use client";

import { useEffect, useRef } from "react";
import { trackPageView } from "@/app/actions/public";

export function PageViewTracker({
  pagePath,
  pageTitle,
  newsId,
}: {
  pagePath: string;
  pageTitle?: string;
  newsId?: string;
}) {
  const trackedRef = useRef(false);

  useEffect(() => {
    if (trackedRef.current) return;
    trackedRef.current = true;

    const run = () => {
      void trackPageView({ pagePath, pageTitle, newsId });
    };

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof w.requestIdleCallback === "function") {
      const idleId = w.requestIdleCallback(run, { timeout: 2500 });
      return () => w.cancelIdleCallback?.(idleId);
    }

    const timer = window.setTimeout(run, 1200);
    return () => window.clearTimeout(timer);
  }, [pagePath, pageTitle, newsId]);

  return null;
}
