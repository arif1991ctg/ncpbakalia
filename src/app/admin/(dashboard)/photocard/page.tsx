import React from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/data/admin-auth";
import {
  getPublishedNews,
  getPublishedNotices,
  getPublishedPrograms,
} from "@/lib/data/public-queries";
import { formatBengaliDate, getPriorityMeta } from "@/lib/utils/bengali";
import {
  PhotocardStudioClient,
  type PhotocardPresetSource,
} from "@/components/admin/PhotocardStudioClient";

export const metadata: Metadata = {
  title: "ফটোকার্ড মেকার",
  robots: { index: false, follow: false },
};

export default async function AdminPhotocardPage() {
  await connection();
  await requireAdmin();

  const [newsRes, noticesRes, programsRes] = await Promise.all([
    getPublishedNews({ limit: 8 }),
    getPublishedNotices({ limit: 6 }),
    getPublishedPrograms({ limit: 5 }),
  ]);

  const sources: PhotocardPresetSource[] = [
    ...newsRes.data.map((n) => ({
      id: `news:${n.id}`,
      label: `সংবাদ: ${n.title}`,
      badge: n.category,
      title: n.title,
      subtitle: n.excerpt,
      dateText: formatBengaliDate(n.published_at || n.created_at),
      referenceNo: "প্রেস বিজ্ঞপ্তি",
      imageUrl: n.thumbnail_url,
    })),
    ...noticesRes.data.map((n) => ({
      id: `notice:${n.id}`,
      label: `নোটিশ: ${n.title}`,
      badge: getPriorityMeta(n.priority).label,
      title: n.title,
      subtitle: n.summary || n.content.slice(0, 140),
      dateText: formatBengaliDate(n.published_at),
      referenceNo: n.notice_number ? `স্মারক: ${n.notice_number}` : "দাপ্তরিক নোটিশ",
      imageUrl: n.attachment_url,
    })),
    ...programsRes.data.map((p) => ({
      id: `program:${p.id}`,
      label: `কর্মসূচি: ${p.title}`,
      badge: "কর্মসূচি",
      title: p.title,
      subtitle: `${formatBengaliDate(p.program_date)}${p.venue ? ` • ${p.venue}` : ""}`,
      dateText: formatBengaliDate(p.program_date),
      referenceNo: p.organizer || "বাকলিয়া থানা কমিটি",
      imageUrl: p.image_url,
    })),
  ];

  const todayBn = formatBengaliDate(new Date());

  return <PhotocardStudioClient defaultDateText={todayBn} sources={sources} />;
}
