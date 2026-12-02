"use client";

import { useEffect, useRef } from "react";
import { trackPageView } from "@/app/actions/public";
import { getFirebaseBrowserApp } from "@/lib/firebase/client";
import { getFirebaseClientConfig } from "@/lib/firebase/config";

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

    const { measurementId } = getFirebaseClientConfig();
    const app = getFirebaseBrowserApp();
    if (app && measurementId) {
      void import("firebase/analytics")
        .then(async ({ getAnalytics, isSupported }) => {
          if (await isSupported()) {
            getAnalytics(app);
          }
        })
        .catch(() => {
          // Ignore analytics blocked by adblockers
        });
    }
  }, [pagePath, pageTitle, newsId]);

  return null;
}
