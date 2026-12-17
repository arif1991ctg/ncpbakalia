import React from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin, canAccessMessages, isSuperAdmin } from "@/lib/data/admin-auth";
import { getAdminFirestore } from "@/lib/firebase/admin";
import type { AdminCitizenIssue, CitizenIssueStatus } from "@/lib/issues/constants";
import { IssuesManagerClient } from "@/components/admin/IssuesManagerClient";
import { SetupRequiredBanner } from "@/components/ui/StateBlocks";

export const metadata: Metadata = {
  title: "নাগরিক সমস্যা বোর্ড",
  robots: { index: false, follow: false },
};

export default async function AdminIssuesPage() {
  await connection();
  const session = await requireAdmin();
  const superAdmin = isSuperAdmin(session.profile);
  if (!canAccessMessages(session.profile) && !superAdmin) {
    redirect("/admin?error=forbidden");
  }

  const db = getAdminFirestore();
  if (!db) {
    return <SetupRequiredBanner context="নাগরিক সমস্যা বোর্ড" />;
  }

  const snap = await db
    .collection("citizen_issues")
    .orderBy("created_at", "desc")
    .limit(150)
    .get();

  const issues: AdminCitizenIssue[] = snap.docs.map((d) => {
    const r = d.data() as Record<string, unknown>;
    return {
      id: d.id,
      tracking_id: String(r.tracking_id ?? ""),
      ward: String(r.ward ?? "ward_17"),
      category: String(r.category ?? "অন্যান্য"),
      title: String(r.title ?? ""),
      area_name: String(r.area_name ?? ""),
      description: String(r.description ?? ""),
      before_photo_url: typeof r.before_photo_url === "string" ? r.before_photo_url : null,
      after_photo_url: typeof r.after_photo_url === "string" ? r.after_photo_url : null,
      status: (r.status as CitizenIssueStatus) ?? "received",
      is_public: Boolean(r.is_public),
      resolution_note: typeof r.resolution_note === "string" ? r.resolution_note : null,
      admin_note: typeof r.admin_note === "string" ? r.admin_note : null,
      reporter_name: typeof r.reporter_name === "string" ? r.reporter_name : null,
      reporter_phone: typeof r.reporter_phone === "string" ? r.reporter_phone : null,
      created_at: String(r.created_at ?? ""),
      updated_at: String(r.updated_at ?? ""),
      resolved_at: typeof r.resolved_at === "string" ? r.resolved_at : null,
    };
  });

  return <IssuesManagerClient issues={issues} isSuperAdmin={superAdmin} />;
}
