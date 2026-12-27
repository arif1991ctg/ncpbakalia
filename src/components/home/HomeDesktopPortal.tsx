import React from "react";
import {
  getGalleryImages,
  getPublicCitizenIssues,
  getPublishedNews,
  getPublishedNotices,
  getPublishedPrograms,
} from "@/lib/data/public-queries";
import { getPublicVoterDemographics } from "@/lib/data/voter-demographics";
import { HomeDesktopNewsClient } from "@/components/home/HomeDesktopNewsClient";
import { HomeDesktopBentoClient } from "@/components/home/HomeDesktopBentoClient";

function priorityRank(priority: string): number {
  if (priority === "urgent") return 0;
  if (priority === "important") return 1;
  return 2;
}

/**
 * Desktop-only (1024px+) modern editorial and civic Bento homepage portal.
 * Mobile and small-tablet layouts (< 1024px) are kept 100% separate and untouched.
 */
export async function HomeDesktopPortal() {
  const [newsRes, noticesRes, programsRes, issuesRes, voterStats, galleryRes] =
    await Promise.all([
      getPublishedNews({ limit: 24 }),
      getPublishedNotices(),
      getPublishedPrograms({ limit: 3 }),
      getPublicCitizenIssues(),
      getPublicVoterDemographics(),
      getGalleryImages({ limit: 4 }),
    ]);

  const articles =
    newsRes.isConfigured && !newsRes.error ? newsRes.data : [];
  const noticesOk =
    noticesRes.isConfigured && !noticesRes.error && noticesRes.data.length > 0;
  const prioritizedNotices = noticesOk
    ? [...noticesRes.data]
        .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority))
        .slice(0, 10)
    : [];
  const programs =
    programsRes.isConfigured && !programsRes.error ? programsRes.data : [];
  const issuesAll =
    issuesRes.isConfigured && !issuesRes.error ? issuesRes.data : [];
  const gallery = !galleryRes.error ? galleryRes.data : [];

  return (
    <div className="hidden lg:block" data-testid="desktop-home-portal">
      {articles.length > 0 && <HomeDesktopNewsClient articles={articles} />}
      <HomeDesktopBentoClient
        notices={prioritizedNotices}
        totalNoticesCount={noticesOk ? noticesRes.data.length : 0}
        programs={programs}
        voterStats={voterStats}
        issues={issuesAll.slice(0, 6)}
        totalIssuesCount={issuesAll.length}
        gallery={gallery}
      />
    </div>
  );
}
