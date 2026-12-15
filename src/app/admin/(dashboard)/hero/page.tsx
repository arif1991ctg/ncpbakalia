import React, { Suspense } from "react";
import { connection } from "next/server";
import { requirePermission } from "@/lib/data/admin-auth";
import {
  getAdminGalleryList,
  getAdminHeroSettings,
} from "@/lib/data/admin-queries";
import { HeroManagerClient } from "@/components/admin/HeroManagerClient";

async function HeroAdminContent() {
  await connection();
  await requirePermission("hero");
  const [hero, galleryImages] = await Promise.all([
    getAdminHeroSettings(),
    getAdminGalleryList(),
  ]);
  return (
    <HeroManagerClient initialHero={hero} galleryImages={galleryImages} />
  );
}

export default function AdminHeroPage() {
  return (
    <Suspense
      fallback={
        <div className="animate-pulse space-y-4">
          <div className="h-12 rounded-2xl bg-slate-200/80" />
          <div className="h-56 rounded-2xl bg-[#004D38]/20" />
          <div className="h-40 rounded-2xl bg-slate-200/70" />
        </div>
      }
    >
      <HeroAdminContent />
    </Suspense>
  );
}
