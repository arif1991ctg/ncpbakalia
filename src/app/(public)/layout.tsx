import React from "react";
import Script from "next/script";
import { HeaderWithSettings } from "@/components/layout/HeaderWithSettings";
import { AnnouncementTicker } from "@/components/layout/AnnouncementTicker";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { PushPromptBanner } from "@/components/push/PushPromptBanner";

const rawGaId = process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID?.trim() ?? "";
const gaId = /^G-[A-Z0-9]+$/i.test(rawGaId) ? rawGaId : null;

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <script
        async
        src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2257905734584691"
        crossOrigin="anonymous"
      />
      {gaId && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
            strategy="afterInteractive"
          />
          <Script id="ncp-ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}',{anonymize_ip:true});`}
          </Script>
        </>
      )}
      <HeaderWithSettings />
      <AnnouncementTicker />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <PushPromptBanner />
    </div>
  );
}
