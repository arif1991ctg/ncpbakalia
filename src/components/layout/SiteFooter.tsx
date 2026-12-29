import React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Clock,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import {
  FacebookIcon,
  InstagramIcon,
  TwitterXIcon,
  YoutubeIcon,
} from "@/components/brand/SocialIcons";
import { getCommitteeMembers, getSiteSettings } from "@/lib/data/public-queries";
import { resolveOfficialWebsiteHost } from "@/lib/seo/site";
import { findOfficeSecretary, formatTelHref } from "@/lib/utils/members";
import { NcpLogo } from "@/components/brand/NcpLogo";
import { PushSubscribeButton } from "@/components/push/PushSubscribeButton";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { T } from "@/components/i18n/LanguageProvider";

const FOOTER_LINKS = [
  { href: "/committee", bn: "কমিটি পরিচিতি", shortBn: "কমিটি", en: "Committee" },
  { href: "/leaders", bn: "নেতৃবৃন্দ", shortBn: "নেতৃবৃন্দ", en: "Leaders" },
  { href: "/news", bn: "সংবাদ", shortBn: "সংবাদ", en: "News" },
  { href: "/notices", bn: "নোটিশ বোর্ড", shortBn: "নোটিশ", en: "Notices" },
  { href: "/programs", bn: "কর্মসূচি", shortBn: "কর্মসূচি", en: "Programs" },
  { href: "/gallery", bn: "ফটো গ্যালারি", shortBn: "গ্যালারি", en: "Gallery" },
  { href: "/issues", bn: "নাগরিক সমস্যা", shortBn: "সমস্যা", en: "Issues" },
  { href: "/verify", bn: "কার্ড যাচাই (QR)", shortBn: "কার্ড যাচাই", en: "Verify" },
];

export async function SiteFooter() {
  const [{ data: settings }, membersRes] = await Promise.all([
    getSiteSettings(),
    getCommitteeMembers(),
  ]);

  const officeSecretary = findOfficeSecretary(membersRes.data);
  const contactName = officeSecretary?.full_name || "মোঃ ফয়সাল";
  const contactDesignation = officeSecretary?.designation || "দপ্তর সম্পাদক";
  const phone = officeSecretary?.phone || settings?.phone || "01619-757468";
  const telHref = formatTelHref(phone);

  const email = settings?.email || "ncpbakalia@gmail.com";
  const website = resolveOfficialWebsiteHost(settings?.website);
  const addressBn =
    settings?.office_address_bn || "বাকলিয়া থানা সাংগঠনিক কার্যালয়, চট্টগ্রাম মহানগর";
  const officeHoursBn = settings?.office_hours_bn?.trim() || null;
  const facebookUrl =
    settings?.facebook_url || "https://www.facebook.com/share/18ztTxJuyz/";

  const secondarySocials = [
    { label: "YouTube", url: settings?.youtube_url, icon: YoutubeIcon },
    { label: "X (Twitter)", url: settings?.twitter_url, icon: TwitterXIcon },
    { label: "Instagram", url: settings?.instagram_url, icon: InstagramIcon },
  ].filter((item) => Boolean(item.url));

  const aboutExcerpt =
    settings?.about_content_bn ||
    "জনগণের নাগরিক অধিকার, সামাজিক ন্যায়বিচার ও স্বচ্ছ গণতান্ত্রিক নেতৃত্ব প্রতিষ্ঠায় বাকলিয়া থানা সাংগঠনিক প্ল্যাটফর্ম।";

  return (
    <>
      <footer className="mt-auto border-t-2 border-emerald-400/25 bg-[linear-gradient(160deg,#022E21_0%,#033B2B_60%,#022A1E_100%)] text-emerald-50 print:hidden">
        <div className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-7 lg:px-8">
          {/* ================= MOBILE-SPECIFIC COMPACT FOOTER (< md) ================= */}
          <div className="space-y-3 md:hidden">
            {/* Compact Top Row: Brand + About Quick CTA */}
            <div className="flex items-center justify-between gap-2">
              <NcpLogo compact variant="light" translate />
              <Link
                href="/about"
                prefetch={false}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/20 bg-white/[0.09] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-white/20"
              >
                <T bn="আমাদের সম্পর্কে" en="About Us" />
                <ArrowUpRight className="h-3 w-3 text-emerald-200" />
              </Link>
            </div>

            {/* Compact Ideals Tagline Bar */}
            <div className="rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] leading-snug text-emerald-100/90">
              <span className="font-bold text-emerald-200">
                <T bn="আমাদের আদর্শ ও অঙ্গীকার: " en="Our Ideals: " />
              </span>
              <span className="line-clamp-1 inline">{aboutExcerpt}</span>
            </div>

            {/* Compact 4x2 Quick Links Grid (Zero Scrolling Bloat) */}
            <ul className="grid grid-cols-4 gap-1.5 text-center text-[11px] font-semibold">
              {FOOTER_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    className="block truncate rounded-lg border border-white/10 bg-white/[0.05] px-1.5 py-1.5 text-emerald-50/95 transition active:scale-95 hover:bg-white/15"
                  >
                    <T bn={item.shortBn} en={item.en} />
                  </Link>
                </li>
              ))}
            </ul>

            {/* Compact 1-Row Office Contact & Actions */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {phone && telHref && (
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-1 font-bold text-white tabular-nums"
                    >
                      <Phone className="h-3 w-3 text-emerald-300" />
                      <span>{phone}</span>
                    </a>
                  )}
                  <a
                    href={`mailto:${email}`}
                    className="inline-flex items-center gap-1 text-emerald-100/90"
                  >
                    <Mail className="h-3 w-3 text-emerald-300" />
                    <span className="truncate">{email}</span>
                  </a>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    href="/voters"
                    prefetch={false}
                    className="rounded-md border border-amber-300/35 bg-amber-400/15 px-2 py-0.5 font-bold text-amber-100"
                  >
                    <T bn="ভোটার পরিসংখ্যান" en="Voter Stats" />
                  </Link>
                  <Link
                    href="/emergency"
                    prefetch={false}
                    className="rounded-md border border-rose-300/35 bg-rose-500/20 px-2 py-0.5 font-bold text-rose-100"
                  >
                    <T bn="জরুরি সেবা" en="Emergency" />
                  </Link>
                  <Link
                    href="/blood"
                    prefetch={false}
                    className="rounded-md border border-rose-300/45 bg-rose-600/25 px-2 py-0.5 font-bold text-rose-100"
                  >
                    <T bn="রক্তদান" en="Blood" />
                  </Link>
                  <Link
                    href="/contact"
                    prefetch={false}
                    className="rounded-md bg-white px-2 py-0.5 font-bold text-[#033F2D]"
                  >
                    <T bn="যোগাযোগ" en="Contact" />
                  </Link>
                  <Link
                    href="/join/track"
                    prefetch={false}
                    className="rounded-md border border-white/20 px-2 py-0.5 font-semibold text-emerald-100"
                  >
                    <T bn="ট্র্যাক" en="Track" />
                  </Link>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/10 pt-1.5 text-[10.5px] text-emerald-100/85">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 shrink-0 text-emerald-300" />
                  <span>{addressBn}</span>
                </span>
                {officeHoursBn && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 shrink-0 text-emerald-300" />
                    <span>{officeHoursBn}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* ================= DESKTOP 3-COLUMN MODERN FOOTER (>= md) ================= */}
          <div className="hidden md:grid md:grid-cols-12 md:gap-7 lg:gap-8">
            {/* Column 1: Identity + About Us & Ideals */}
            <div className="min-w-0 space-y-3 md:col-span-4">
              <div className="flex items-center justify-between gap-2">
                <NcpLogo compact variant="light" translate />
                {secondarySocials.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    {secondarySocials.map((social) => {
                      const Icon = social.icon;
                      return (
                        <a
                          key={social.label}
                          href={social.url!}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={social.label}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/[0.08] text-emerald-100 transition hover:bg-white/20 hover:text-white"
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-white/12 bg-white/[0.06] p-3 text-xs leading-relaxed">
                <div className="font-bold text-emerald-200">
                  <T
                    bn="আমাদের আদর্শ ও অঙ্গীকার"
                    en="Our Ideals & Commitment"
                  />
                </div>
                <p className="mt-1 line-clamp-2 text-emerald-100/85">
                  {aboutExcerpt}
                </p>
                <Link
                  href="/about"
                  prefetch={false}
                  className="mt-2 inline-flex items-center gap-1 font-bold text-white underline-offset-4 hover:underline"
                >
                  <T bn="আমাদের সম্পর্কে বিস্তারিত" en="Read About Us" />
                  <ArrowUpRight className="h-3.5 w-3.5 text-emerald-200" />
                </Link>
              </div>
            </div>

            {/* Column 2: Clean Deduplicated 2-Col Links */}
            <div className="md:col-span-4">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-emerald-200">
                <T bn="গুরুত্বপূর্ণ পাতা" en="Quick Links" />
              </h3>
              <ul className="grid grid-cols-2 gap-1.5 text-xs lg:text-sm">
                {FOOTER_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={false}
                      className="flex items-center rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-emerald-50/90 transition hover:border-white/25 hover:bg-white/[0.12] hover:text-white"
                    >
                      <T bn={item.bn} en={item.en} />
                    </Link>
                  </li>
                ))}
                <li className="col-span-2">
                  <Link
                    href="/voters"
                    prefetch={false}
                    className="flex items-center justify-between rounded-lg border border-amber-300/30 bg-amber-400/10 px-2.5 py-1.5 font-bold text-amber-100 transition hover:border-amber-300/60 hover:bg-amber-400/20"
                  >
                    <T bn="ভোটার পরিসংখ্যান" en="Voter Statistics" />
                    <ArrowUpRight className="h-3.5 w-3.5 text-amber-300" />
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 3: Compact Office Contact Card */}
            <div className="md:col-span-4">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-emerald-200">
                <T bn="দাপ্তরিক যোগাযোগ" en="Official Contact" />
              </h3>
              <div className="space-y-2 rounded-xl border border-white/12 bg-white/[0.06] p-3 text-xs">
                <div className="flex items-start gap-2 text-emerald-100/90">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                  <span className="min-w-0 break-words">{addressBn}</span>
                </div>

                {officeHoursBn && (
                  <div className="flex items-start gap-2 text-emerald-100/90">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    <span className="min-w-0 break-words">{officeHoursBn}</span>
                  </div>
                )}

                {phone && telHref && (
                  <a
                    href={telHref}
                    className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-lg bg-white/[0.09] px-2.5 py-1 font-bold text-white tabular-nums transition hover:bg-white/20"
                  >
                    <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    <span>{phone}</span>
                    <span className="font-normal text-emerald-200/90">
                      ({contactDesignation}: {contactName})
                    </span>
                  </a>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                  <a
                    href={`mailto:${email}`}
                    className="inline-flex items-center gap-1.5 text-emerald-100 underline-offset-4 hover:text-white hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    <span className="break-all">{email}</span>
                  </a>
                  <div className="flex items-center gap-1.5">
                    <Link
                      href="/emergency"
                      prefetch={false}
                      className="rounded-lg border border-rose-300/35 bg-rose-500/20 px-2.5 py-1 font-bold text-rose-100 transition hover:bg-rose-500/30"
                    >
                      <T bn="জরুরি সেবা" en="Emergency" />
                    </Link>
                    <Link
                      href="/blood"
                      prefetch={false}
                      className="rounded-lg border border-rose-300/45 bg-rose-600/25 px-2.5 py-1 font-bold text-rose-100 transition hover:bg-rose-600/35"
                    >
                      <T bn="রক্তদান" en="Blood" />
                    </Link>
                    <Link
                      href="/contact"
                      prefetch={false}
                      className="rounded-lg bg-white px-2.5 py-1 font-bold text-[#033F2D] transition hover:bg-emerald-50"
                    >
                      <T bn="যোগাযোগ" en="Contact" />
                    </Link>
                    <Link
                      href="/join/track"
                      prefetch={false}
                      className="rounded-lg border border-white/20 px-2.5 py-1 font-semibold text-emerald-100 transition hover:bg-white/15"
                    >
                      <T bn="ট্র্যাক" en="Track" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Slim Bottom Copyright Strip (right-padded to avoid overlapping round floating Facebook button) */}
          <div className="mt-4 flex flex-col items-center justify-between gap-1 border-t border-white/10 pt-3 pr-14 text-center text-[11px] text-emerald-200/80 sm:flex-row sm:text-left md:mt-5 md:pt-4 md:pr-16">
            <p>
              <T
                bn="© ২০২৬ এনসিপি বাকলিয়া থানা কমিটি, চট্টগ্রাম।"
                en="© 2026 NCP Bakalia Thana Committee, Chattogram."
              />
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <InstallAppButton />
              <PushSubscribeButton variant="footer" />
              <Link
                href="/privacy"
                prefetch={false}
                className="underline-offset-4 transition hover:text-white hover:underline"
              >
                <T bn="গোপনীয়তা নীতি" en="Privacy Policy" />
              </Link>
              <span>•</span>
              <Link
                href="/terms"
                prefetch={false}
                className="underline-offset-4 transition hover:text-white hover:underline"
              >
                <T bn="শর্তাবলি" en="Terms" />
              </Link>
              <span>•</span>
              <a
                href={`https://${website.replace(/^https?:\/\//, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-4 transition hover:text-white hover:underline"
              >
                {website}
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Smart Floating Round Facebook Button (Bottom-Right) */}
      {facebookUrl && (
        <a
          href={facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="এনসিপি বাকলিয়া ফেসবুক পেজ"
          title="ফেসবুক পেজ"
          data-testid="floating-facebook-btn"
          className="group fixed bottom-4 right-4 z-30 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#1877F2] text-white shadow-lg shadow-blue-950/30 ring-2 ring-white/90 transition duration-200 hover:-translate-y-0.5 hover:scale-105 hover:bg-[#1565D8] active:scale-95 sm:bottom-6 sm:right-6 sm:h-12 sm:w-12 print:hidden"
        >
          <FacebookIcon className="h-5 w-5 sm:h-5.5 sm:w-5.5" />
          <span className="pointer-events-none absolute right-full mr-2.5 hidden whitespace-nowrap rounded-lg bg-[#033628] px-2.5 py-1 text-xs font-bold text-white opacity-0 shadow-md ring-1 ring-white/15 transition-opacity group-hover:opacity-100 md:inline-block">
            <T bn="ফেসবুক পেজ" en="Facebook Page" />
          </span>
        </a>
      )}
    </>
  );
}
