import React from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/data/admin-auth";
import { getSuperAdminVisitorAnalytics } from "@/lib/data/visitor-analytics";
import { VisitorAnalyticsClient } from "@/components/admin/VisitorAnalyticsClient";
import { SetupRequiredBanner } from "@/components/ui/StateBlocks";

export const metadata: Metadata = {
  title: "ভিজিটর ও অ্যানালিটিক্স",
  robots: { index: false, follow: false },
};

export default async function AdminAnalyticsPage() {
  await connection();
  await requireAdmin(["super_admin"]);

  const res = await getSuperAdminVisitorAnalytics();

  if (!res.isConfigured) {
    return <SetupRequiredBanner context="ভিজিটর অ্যানালিটিক্স" />;
  }

  return <VisitorAnalyticsClient data={res.data} />;
}
