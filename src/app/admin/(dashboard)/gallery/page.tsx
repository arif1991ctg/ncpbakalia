import React, { Suspense } from "react";
import { canApproveContent, requirePermission } from "@/lib/data/admin-auth";
import { getAdminGalleryList } from "@/lib/data/admin-queries";
import { GalleryManagerClient } from "@/components/admin/GalleryManagerClient";

async function GalleryAdminContent() {
  const session = await requirePermission("gallery");
  const images = await getAdminGalleryList();
  return (
    <GalleryManagerClient
      images={images}
      canPublishDirectly={canApproveContent(session.profile)}
    />
  );
}

export default function AdminGalleryPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">লোড হচ্ছে...</div>}>
      <GalleryAdminContent />
    </Suspense>
  );
}
