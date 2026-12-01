import React from "react";
import { SectionSkeleton } from "@/components/ui/StateBlocks";

export default function PublicLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <SectionSkeleton cards={6} />
    </div>
  );
}
