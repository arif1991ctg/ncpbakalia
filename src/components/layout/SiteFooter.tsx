import React from "react";
import Link from "next/link";
import {
  Mail,
  Globe,
  MapPin,
  Phone,
  ArrowUpRight,
} from "lucide-react";
import {
  FacebookIcon,
  InstagramIcon,
  TwitterXIcon,
  YoutubeIcon,
} from "@/components/brand/SocialIcons";
import { getCommitteeMembers, getSiteSettings } from "@/lib/data/public-queries";
import { findOfficeSecretary, formatTelHref } from "@/lib/utils/members";
import { NcpLogo } from "@/components/brand/NcpLogo";
import { T } from "@/components/i18n/LanguageProvider";

export async function SiteFooter() {
  const [{ data: settings }, membersRes] = await Promise.all([
    getSiteSettings(),
    getCommitteeMembers(),
  ]);

  const officeSecretary = findOfficeSecretary(membersRes.data);
  const contactName = officeSecretary?.full_name || "মোঃ ফয়সাল";
  const contactDesignation = officeSecretary?.designation || "দপ্তর সম্পাদক";
  const phone = officeSecretary?.phone || settings?.phone || "01619-757468";

  const orgEn = settings?.organization_name_en || "National Citizen Party (NCP)";
  const committeeEn = settings?.committee_name_en || "Bakalia Thana Committee";
  const locationEn =
    settings?.location_en || "Chattogram Metropolitan, Bangladesh";
  const email = settings?.email || "ncpbakalia@gmail.com";
  const website = settings?.website || "ncp-bakalia.com";
  const addressBn =
    settings?.office_address_bn || "বাকলিয়া থানা, চট্টগ্রাম মহানগর, বাংলাদেশ";
  const facebookUrl =
    settings?.facebook_url || "https://www.facebook.com/share/18ztTxJuyz/";

  const socialLinks = [
    {
      label: "Facebook",
      url: facebookUrl,
      icon: FacebookIcon,
    },
    {
      label: "YouTube",
      url: settings?.youtube_url,
      icon: YoutubeIcon,
    },
    {
      label: "X (Twitter)",
      url: settings?.twitter_url,
      icon: TwitterXIcon,
    },
    {
      label: "Instagram",
      url: settings?.instagram_url,
      icon: InstagramIcon,
    },
  ].filter((item) => Boolean(item.url));

  return (
    <footer className="mt-auto border-t-4 border-[#E63946] bg-[#003325] text-emerald-50">
      <div className="ncp-civic-pattern">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <div className="grid gap-8 sm:gap-10 md:grid-cols-2 lg:grid-cols-12">
            {/* Column 1: Official Identity */}
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <NcpLogo variant="light" translate />
              <div className="space-y-1 text-sm text-emerald-100/90">
                <p className="font-semibold text-white">{orgEn}</p>
                <p>{committeeEn}</p>
                <p>{locationEn}</p>
              </div>
              <p className="max-w-md text-xs leading-relaxed text-emerald-200/80 sm:text-sm">
                <T
                  bn="জনগণের নাগরিক অধিকার, সামাজিক ন্যায়বিচার ও স্বচ্ছ গণতান্ত্রিক নেতৃত্ব প্রতিষ্ঠায় চট্টগ্রাম মহানগরের বাকলিয়া থানা পর্যায়ে নিবেদিত সাংগঠনিক প্ল্যাটফর্ম।"
                  en="A dedicated organizational platform in Bakalia Thana, Chattogram Metropolitan for citizens' rights, social justice, and transparent democratic leadership."
                />
              </p>

              {/* Social Links */}
              {socialLinks.length > 0 && (
                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  {socialLinks.map((social) => {
                    const Icon = social.icon;
                    return (
                      <a
                        key={social.label}
                        href={social.url!}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={social.label}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition hover:border-[#E63946] hover:bg-[#E63946]"
                      >
                        <Icon className="h-4 w-4" />
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Column 2: Quick Pages */}
            <div className="lg:col-span-3">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
                <span className="h-4 w-1 rounded-full bg-[#E63946]" />
                <T bn="গুরুত্বপূর্ণ পাতা" en="Quick Links" />
              </h3>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm text-emerald-100/90 md:grid-cols-1">
                <li>
                  <Link href="/" prefetch={false} className="transition hover:text-white">
                    <T bn="হোম" en="Home" />
                  </Link>
                </li>
                <li>
                  <Link href="/about" prefetch={false} className="transition hover:text-white">
                    <T bn="আমাদের সম্পর্কে" en="About Us" />
                  </Link>
                </li>
                <li>
                  <Link href="/committee" prefetch={false} className="transition hover:text-white">
                    <T bn="কমিটি পরিচিতি" en="Committee" />
                  </Link>
                </li>
                <li>
                  <Link href="/leaders" prefetch={false} className="transition hover:text-white">
                    <T bn="নেতৃবৃন্দ" en="Leaders" />
                  </Link>
                </li>
                <li>
                  <Link href="/news" prefetch={false} className="transition hover:text-white">
                    <T bn="সংবাদ ও আপডেট" en="News & Updates" />
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 3: Resources & Contact */}
            <div className="lg:col-span-4">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
                <span className="h-4 w-1 rounded-full bg-[#E63946]" />
                <T bn="কার্যক্রম ও যোগাযোগ" en="Activities & Contact" />
              </h3>
              <ul className="mb-5 flex flex-wrap gap-2 text-xs">
                <li>
                  <Link
                    href="/join/track"
                    prefetch={false}
                    className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-emerald-100 transition hover:bg-white/15"
                  >
                    <T bn="আবেদন ট্র্যাক" en="Track Application" />
                  </Link>
                </li>
                <li>
                  <Link
                    href="/verify"
                    prefetch={false}
                    className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-emerald-100 transition hover:bg-white/15"
                  >
                    <T bn="কার্ড যাচাই" en="Verify Card" />
                  </Link>
                </li>
                <li>
                  <Link
                    href="/programs"
                    prefetch={false}
                    className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-emerald-100 transition hover:bg-white/15"
                  >
                    <T bn="কর্মসূচি" en="Programs" />
                  </Link>
                </li>
                <li>
                  <Link
                    href="/notices"
                    prefetch={false}
                    className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-emerald-100 transition hover:bg-white/15"
                  >
                    <T bn="নোটিশ বোর্ড" en="Notices" />
                  </Link>
                </li>
                <li>
                  <Link
                    href="/gallery"
                    prefetch={false}
                    className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-emerald-100 transition hover:bg-white/15"
                  >
                    <T bn="ফটো গ্যালারি" en="Photo Gallery" />
                  </Link>
                </li>
                <li>
                  <Link
                    href="/issues"
                    prefetch={false}
                    className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-emerald-100 transition hover:bg-white/15"
                  >
                    <T bn="নাগরিক সমস্যা" en="Civic Issues" />
                  </Link>
                </li>
                <li>
                  <Link
                    href="/contact"
                    prefetch={false}
                    className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-emerald-100 transition hover:bg-white/15"
                  >
                    <T bn="যোগাযোগ" en="Contact" />
                  </Link>
                </li>
              </ul>

              <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#00281D]/80 p-4 text-sm">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
                  <span className="min-w-0 break-words text-emerald-100/90">{addressBn}</span>
                </div>
                {phone && (
                  <div className="flex items-start gap-2.5">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-emerald-200">
                        {contactDesignation}: {contactName}
                      </div>
                      <a
                        href={formatTelHref(phone)}
                        className="inline-block break-all font-bold tracking-wide text-white tabular-nums transition hover:underline"
                      >
                        {phone}
                      </a>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-emerald-300" />
                  <a
                    href={`mailto:${email}`}
                    className="min-w-0 break-all font-medium text-white underline-offset-4 hover:underline"
                  >
                    {email}
                  </a>
                </div>
                <div className="flex items-center gap-2.5">
                  <Globe className="h-4 w-4 shrink-0 text-emerald-300" />
                  <a
                    href={`https://${website.replace(/^https?:\/\//, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-w-0 items-center gap-1 break-all font-medium text-white underline-offset-4 hover:underline"
                  >
                    <span>{website}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-white/15 pt-5 text-center text-xs text-emerald-200/80 sm:mt-10 sm:flex-row sm:text-left">
            <p>
              <T
                bn="© ২০২৬ জাতীয় নাগরিক পার্টি (এনসিপি) – বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর। সর্বস্বত্ব সংরক্ষিত।"
                en="© 2026 National Citizen Party (NCP) – Bakalia Thana Committee, Chattogram Metropolitan. All rights reserved."
              />
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/privacy"
                prefetch={false}
                className="underline-offset-4 transition hover:text-white hover:underline"
              >
                <T bn="গোপনীয়তা নীতি" en="Privacy Policy" />
              </Link>
              <span>•</span>
              <span className="break-all">{website}</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
