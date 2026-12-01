import React, { Suspense } from "react";
import { HeaderWithSettings } from "@/components/layout/HeaderWithSettings";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { AnnouncementTicker } from "@/components/layout/AnnouncementTicker";
import { SiteFooter } from "@/components/layout/SiteFooter";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Suspense fallback={<SiteHeader />}>
        <HeaderWithSettings />
      </Suspense>

      <Suspense
        fallback={
          <div className="h-9 border-b border-[#004D38] bg-[#004D38]" />
        }
      >
        <AnnouncementTicker />
      </Suspense>

      <main className="flex-1">{children}</main>

      <Suspense
        fallback={
          <footer className="h-64 border-t-4 border-[#E63946] bg-[#003325]" />
        }
      >
        <SiteFooter />
      </Suspense>
    </div>
  );
}
