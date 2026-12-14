import React, { Suspense } from "react";
import { requirePermission } from "@/lib/data/admin-auth";
import { getAdminHeroSettings } from "@/lib/data/admin-queries";
import { HeroManagerClient } from "@/components/admin/HeroManagerClient";

async function HeroAdminContent() {
  await requirePermission("hero");
  const hero = await getAdminHeroSettings();
  return <HeroManagerClient initialHero={hero} />;
}

export default function AdminHeroPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <HeroAdminContent />
    </Suspense>
  );
}
