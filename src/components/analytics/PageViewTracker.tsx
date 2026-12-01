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
    void trackPageView({ pagePath, pageTitle, newsId });
  }, [pagePath, pageTitle, newsId]);

  return null;
}
