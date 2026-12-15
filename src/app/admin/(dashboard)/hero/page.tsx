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
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <HeroAdminContent />
    </Suspense>
  );
}
