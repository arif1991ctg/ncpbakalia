import React from "react";
import type { Metadata } from "next";
import {
  Mail,
  MapPin,
  Phone,
  Clock,
  Globe,
  PhoneCall,
  UserCheck,
} from "lucide-react";
import {
  FacebookIcon,
  InstagramIcon,
  TwitterXIcon,
  YoutubeIcon,
} from "@/components/brand/SocialIcons";
import { getCommitteeMembers, getSiteSettings } from "@/lib/data/public-queries";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import {
  absoluteUrl,
  buildPageMetadata,
  resolveOfficialWebsiteHost,
  safeJsonLd,
} from "@/lib/seo/site";
import { findOfficeSecretary, formatTelHref } from "@/lib/utils/members";
import { PageBanner } from "@/components/layout/PageBanner";
import { ContactFormClient } from "@/components/contact/ContactFormClient";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "যোগাযোগ",
    description:
      "দপ্তর সম্পাদকের সাথে সরাসরি যোগাযোগ, ইমেইল ও বাকলিয়া থানা কমিটিতে বার্তা পাঠান।",
    path: "/contact",
    image: heroImg,
    imageAlt: "যোগাযোগ — এনসিপি বাকলিয়া থানা কমিটি",
    keywords: [
      "এনসিপি বাকলিয়া যোগাযোগ",
      "NCP Bakalia contact",
      "বাকলিয়া দপ্তর সম্পাদক",
      "ncpbakalia email",
    ],
  });
}

async function ContactInfoPanel() {
  const [{ data: settings }, membersRes] = await Promise.all([
    getSiteSettings(),
    getCommitteeMembers(),
  ]);

  const officeSecretary = findOfficeSecretary(membersRes.data);
  const contactName = officeSecretary?.full_name || "মোঃ ফয়সাল";
  const contactDesignation = officeSecretary?.designation || "দপ্তর সম্পাদক";
  const contactPhone =
    officeSecretary?.phone || settings?.phone || "01619-757468";

  const email = settings?.email || "ncpbakalia@gmail.com";
  const website = resolveOfficialWebsiteHost(settings?.website);
  const address =
    settings?.office_address_bn ||
    "বাকলিয়া থানা সাংগঠনিক কার্যালয়, চট্টগ্রাম মহানগর, বাংলাদেশ";
  const hours = settings?.office_hours_bn;

  const facebookUrl =
    settings?.facebook_url || "https://www.facebook.com/share/18ztTxJuyz/";

  const socials = [
    { name: "Facebook", url: facebookUrl, icon: FacebookIcon },
    { name: "YouTube", url: settings?.youtube_url, icon: YoutubeIcon },
    { name: "X / Twitter", url: settings?.twitter_url, icon: TwitterXIcon },
    { name: "Instagram", url: settings?.instagram_url, icon: InstagramIcon },
  ].filter((s) => Boolean(s.url));

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#006A4E]/20 bg-gradient-to-br from-[#004D38] to-[#006A4E] p-5 text-white shadow-md sm:p-8">
        <h2 className="text-xl font-bold sm:text-2xl">
          দাপ্তরিক যোগাযোগের তথ্য
        </h2>
        <p className="mt-1.5 text-sm text-emerald-100/90">
          National Citizen Party (NCP) — Bakalia Thana Committee, Chattogram
          Metropolitan
        </p>

        {/* Office Secretary Dedicated Contact Card */}
        <div className="mt-5 rounded-xl border border-white/20 bg-[#002B1F]/70 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-200">
            <UserCheck className="h-4 w-4 shrink-0 text-[#E63946]" />
            <span>যোগাযোগের জন্য দায়িত্বপ্রাপ্ত</span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-base font-bold text-white sm:text-lg">
                {contactName}
              </div>
              <span className="mt-1 inline-block rounded-md bg-[#E63946] px-2.5 py-0.5 text-xs font-bold text-white">
                {contactDesignation}
              </span>
            </div>
          </div>

          {contactPhone && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-3">
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-emerald-300" />
                <a
                  href={formatTelHref(contactPhone)}
                  className="text-lg font-extrabold tracking-wide text-white tabular-nums hover:underline"
                >
                  {contactPhone}
                </a>
              </div>
              <a
                href={formatTelHref(contactPhone)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-bold text-[#004D38] shadow-xs transition hover:bg-emerald-50 sm:text-sm"
              >
                <PhoneCall className="h-4 w-4 text-[#006A4E]" />
                <span>কল করুন</span>
              </a>
            </div>
          )}
        </div>

        <div className="mt-5 space-y-4 text-sm">
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#E63946]" />
            <div className="min-w-0">
              <div className="font-bold text-emerald-200">কার্যালয়ের ঠিকানা</div>
              <div className="mt-0.5 break-words text-white/95">{address}</div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-5 w-5 shrink-0 text-emerald-200" />
            <div className="min-w-0">
              <div className="font-bold text-emerald-200">ইমেইল</div>
              <a
                href={`mailto:${email}`}
                className="mt-0.5 inline-block break-all text-white underline-offset-4 hover:underline"
              >
                {email}
              </a>
            </div>
          </div>

          {hours && (
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-200" />
              <div className="min-w-0">
                <div className="font-bold text-emerald-200">কার্যালয় সময়</div>
                <div className="mt-0.5 break-words text-white/95">{hours}</div>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3">
            <Globe className="mt-0.5 h-5 w-5 shrink-0 text-emerald-200" />
            <div className="min-w-0">
              <div className="font-bold text-emerald-200">ওয়েবসাইট</div>
              <a
                href={`https://${website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 inline-block break-all text-white underline-offset-4 hover:underline"
              >
                {website}
              </a>
            </div>
          </div>
        </div>

        {socials.length > 0 && (
          <div className="mt-6 border-t border-white/15 pt-5">
            <div className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-200">
              সামাজিক যোগাযোগ মাধ্যম
            </div>
            <div className="flex flex-wrap gap-2.5">
              {socials.map((s) => {
                const Icon = s.icon;
                return (
                  <a
                    key={s.name}
                    href={s.url!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#E63946]"
                  >
                    <Icon className="h-4 w-4" />
                    <span>{s.name}</span>
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ContactPage() {
  const pageUrl = absoluteUrl("/contact");
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "যোগাযোগ", item: pageUrl },
        ],
      },
      {
        "@type": "ContactPage",
        name: "যোগাযোগ — এনসিপি বাকলিয়া থানা কমিটি",
        url: pageUrl,
        inLanguage: "bn-BD",
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <PageViewTracker pagePath="/contact" pageTitle="যোগাযোগ" />
      <PageBanner
        badge="জনসংযোগ ও সহায়তা"
        title="যোগাযোগ করুন"
        subtitle="বাকলিয়া থানা কমিটির সাথে সরাসরি যোগাযোগ, পরামর্শ প্রদান কিংবা সাংগঠনিক বার্তা পাঠান"
        breadcrumbLabel="যোগাযোগ"
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <ContactInfoPanel />
          </div>
          <div className="lg:col-span-7">
            <ContactFormClient />
          </div>
        </div>
      </div>
    </>
  );
}
