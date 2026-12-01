import React, { Suspense } from "react";
import { requireAdmin } from "@/lib/data/admin-auth";
import { getAdminGalleryList } from "@/lib/data/admin-queries";
import { GalleryManagerClient } from "@/components/admin/GalleryManagerClient";

async function GalleryAdminContent() {
  await requireAdmin();
  const images = await getAdminGalleryList();
  return <GalleryManagerClient images={images} />;
}

export default function AdminGalleryPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <GalleryAdminContent />
    </Suspense>
  );
}
