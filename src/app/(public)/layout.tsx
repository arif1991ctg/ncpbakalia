import React from "react";
import { HeaderWithSettings } from "@/components/layout/HeaderWithSettings";
import { AnnouncementTicker } from "@/components/layout/AnnouncementTicker";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { PushPromptBanner } from "@/components/push/PushPromptBanner";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <PushPromptBanner />
      <HeaderWithSettings />
      <AnnouncementTicker />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
