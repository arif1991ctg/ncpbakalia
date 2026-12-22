import React from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/data/admin-auth";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import { getWebPushConfig } from "@/lib/push/config";
import {
  getPublishedNews,
  getPublishedNotices,
  getTickerMessages,
} from "@/lib/data/public-queries";
import {
  PushNotificationsClient,
  type PushLogItem,
  type PushStats,
  type PushTemplateItem,
} from "@/components/admin/PushNotificationsClient";
import { SetupRequiredBanner } from "@/components/ui/StateBlocks";

export const metadata: Metadata = {
  title: "পুশ নোটিফিকেশন",
  robots: { index: false, follow: false },
};

export default async function AdminPushPage({
  searchParams,
}: {
  searchParams: Promise<{
    tag?: string;
    title?: string;
    body?: string;
    url?: string;
  }>;
}) {
  await connection();
  await requireAdmin(["super_admin"]);

  if (!getFirebaseAdminConfig().isConfigured) {
    return <SetupRequiredBanner context="পুশ নোটিফিকেশন" />;
  }

  const db = getAdminFirestore();
  const [sp, newsRes, noticesRes, tickerRes, subsSnap, logsSnap] = await Promise.all([
    searchParams,
    getPublishedNews({ limit: 5 }),
    getPublishedNotices({ limit: 5 }),
    getTickerMessages(),
    db ? db.collection("push_subscriptions").limit(1000).get() : Promise.resolve(null),
    db
      ? db.collection("push_notifications_log").orderBy("sent_at", "desc").limit(20).get().catch(() => null)
      : Promise.resolve(null),
  ]);

  const stats: PushStats = { total: 0, android: 0, ios: 0, desktop: 0, other: 0 };
  if (subsSnap) {
    stats.total = subsSnap.size;
    for (const doc of subsSnap.docs) {
      const p = String((doc.data() as { platform?: string }).platform ?? "other");
      if (p === "android") stats.android += 1;
      else if (p === "ios") stats.ios += 1;
      else if (p === "desktop") stats.desktop += 1;
      else stats.other += 1;
    }
  }

  const templates: PushTemplateItem[] = [];
  for (const n of newsRes.data) {
    templates.push({
      id: n.id,
      tag: "সংবাদ",
      title: n.title,
      body: n.excerpt || n.title,
      url: `/news/${encodeURIComponent(n.slug)}`,
    });
  }
  for (const notice of noticesRes.data) {
    templates.push({
      id: notice.id,
      tag: "নোটিশ",
      title: notice.title,
      body:
        notice.summary?.trim() ||
        notice.content.slice(0, 180).replace(/\s+/g, " ").trim() ||
        notice.title,
      url: `/notices/${encodeURIComponent(notice.id)}`,
    });
  }
  for (const t of tickerRes.data.slice(0, 5)) {
    templates.push({
      id: t.id,
      tag: "ঘোষণা",
      title: t.tag ? `${t.tag}` : "সাংগঠনিক ঘোষণা",
      body: t.text,
      url: t.link_url || "/",
    });
  }

  const logs: PushLogItem[] = [];
  if (logsSnap) {
    for (const doc of logsSnap.docs) {
      const d = doc.data() as Partial<PushLogItem>;
      logs.push({
        id: doc.id,
        tag: d.tag || "ঘোষণা",
        title: d.title || "",
        body: d.body || "",
        url: d.url || "/",
        sent_count: Number(d.sent_count ?? 0),
        failed_count: Number(d.failed_count ?? 0),
        removed_count: Number(d.removed_count ?? 0),
        total_targeted: Number(d.total_targeted ?? 0),
        sent_by_name: d.sent_by_name || "সুপার এডমিন",
        sent_at: d.sent_at || "",
      });
    }
  }

  return (
    <PushNotificationsClient
      vapidConfigured={getWebPushConfig().isConfigured}
      stats={stats}
      templates={templates}
      logs={logs}
      initialDraft={{
        tag: sp?.tag,
        title: sp?.title,
        body: sp?.body,
        url: sp?.url,
      }}
    />
  );
}
