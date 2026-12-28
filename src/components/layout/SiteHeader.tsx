"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  CalendarDays,
  Droplets,
  FileSearch,
  Home,
  Images,
  Info,
  Menu,
  Newspaper,
  PhoneCall,
  ShieldCheck,
  Siren,
  UserPlus,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { NcpLogo } from "@/components/brand/NcpLogo";
import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  LanguageSwitch,
  useSiteLanguage,
} from "@/components/i18n/LanguageProvider";

export interface HeaderUserSummary {
  fullName: string;
  designation: string;
  photoUrl: string | null;
}

interface NavItemConfig {
  href: string;
  label: string;
  labelEn: string;
  mobileLabel: string;
  mobileLabelEn: string;
  icon: LucideIcon;
  highlightBadge?: string;
  highlightBadgeEn?: string;
}

const CALM_GLASS_PILL =
  "border-white/15 bg-white/[0.08] text-emerald-50/95 hover:bg-white/[0.16] hover:text-white";
const CALM_ACTIVE_PILL =
  "border-white bg-white text-[#033F2D] shadow-sm";

const NAV_ITEMS: NavItemConfig[] = [
  {
    href: "/",
    label: "হোম",
    labelEn: "Home",
    mobileLabel: "হোম",
    mobileLabelEn: "Home",
    icon: Home,
  },
  {
    href: "/issues",
    label: "নাগরিক সাহায্য",
    labelEn: "Citizen Help",
    mobileLabel: "সাহায্য",
    mobileLabelEn: "Help",
    icon: Wrench,
    highlightBadge: "সহায়তা",
    highlightBadgeEn: "Help",
  },
  {
    href: "/notices",
    label: "নোটিশ বোর্ড",
    labelEn: "Notices",
    mobileLabel: "নোটিশ",
    mobileLabelEn: "Notices",
    icon: Bell,
  },
  {
    href: "/leaders",
    label: "নেতৃবৃন্দ",
    labelEn: "Leaders",
    mobileLabel: "নেতৃবৃন্দ",
    mobileLabelEn: "Leaders",
    icon: Users,
  },
  {
    href: "/news",
    label: "সংবাদ",
    labelEn: "News",
    mobileLabel: "সংবাদ",
    mobileLabelEn: "News",
    icon: Newspaper,
  },
  {
    href: "/programs",
    label: "কর্মসূচি",
    labelEn: "Programs",
    mobileLabel: "কর্মসূচি",
    mobileLabelEn: "Programs",
    icon: CalendarDays,
  },
  {
    href: "/committee",
    label: "কমিটি",
    labelEn: "Committee",
    mobileLabel: "কমিটি",
    mobileLabelEn: "Committee",
    icon: ShieldCheck,
  },
  {
    href: "/gallery",
    label: "গ্যালারি",
    labelEn: "Gallery",
    mobileLabel: "গ্যালারি",
    mobileLabelEn: "Gallery",
    icon: Images,
  },
  {
    href: "/about",
    label: "সম্পর্কে",
    labelEn: "About",
    mobileLabel: "সম্পর্কে",
    mobileLabelEn: "About",
    icon: Info,
  },
  {
    href: "/contact",
    label: "যোগাযোগ",
    labelEn: "Contact",
    mobileLabel: "যোগাযোগ",
    mobileLabelEn: "Contact",
    icon: PhoneCall,
  },
];

function JoinNcpButton({ active = false }: { active?: boolean }) {
  const [lang] = useSiteLanguage();
  return (
    <Link
      href="/join"
      prefetch={false}
      data-testid="join-ncp-btn"
      className={`group relative inline-flex shrink-0 items-center gap-1 overflow-hidden whitespace-nowrap rounded-full bg-[#C82834] px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-white shadow-sm transition hover:bg-[#B21F2A] active:scale-95 min-[380px]:gap-1.5 min-[380px]:px-3 min-[380px]:py-1.5 min-[380px]:text-[11px] sm:px-3.5 sm:text-xs xl:px-3 2xl:px-3.5 ${
        active
          ? "ring-2 ring-white ring-offset-2 ring-offset-[#044532]"
          : "border border-white/25"
      }`}
    >
      <UserPlus className="h-3 w-3 shrink-0 text-rose-100 transition group-hover:scale-105 min-[380px]:h-3.5 min-[380px]:w-3.5" />
      <span className="sm:hidden">JOIN NCP</span>
      <span className="hidden sm:inline xl:hidden">
        {lang === "en" ? "Join NCP • Be a Member" : "Join NCP • সদস্য হোন"}
      </span>
      <span className="hidden xl:inline 2xl:hidden">JOIN NCP</span>
      <span className="hidden 2xl:inline">
        {lang === "en" ? "Join NCP • Be a Member" : "Join NCP • সদস্য হোন"}
      </span>
    </Link>
  );
}

function StaticHeaderNavAndCta() {
  const [lang] = useSiteLanguage();
  return (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
      <nav
        aria-label={lang === "en" ? "Primary navigation" : "প্রধান নেভিগেশন"}
        className="hidden items-center gap-0.5 xl:flex 2xl:gap-1"
      >
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            className="whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[11.5px] font-semibold text-emerald-50/95 transition hover:bg-white/15 hover:text-white 2xl:px-2 2xl:text-[13px]"
          >
            {lang === "en" ? item.labelEn : item.label}
          </Link>
        ))}
      </nav>
      <LanguageSwitch />
      <JoinNcpButton />
    </div>
  );
}

function LoggedInAvatarControl({
  currentUser,
  onClick,
}: {
  currentUser?: HeaderUserSummary | null;
  onClick?: () => void;
}) {
  if (!currentUser) return null;

  return (
    <Link
      href="/admin"
      prefetch={false}
      onClick={onClick}
      title={`${currentUser.fullName} • ${currentUser.designation}`}
      aria-label={`${currentUser.fullName} প্রোফাইল`}
      className="inline-flex shrink-0 items-center justify-center rounded-full ring-2 ring-amber-200/80 transition hover:scale-105 hover:ring-white"
    >
      <UserAvatar
        src={currentUser.photoUrl}
        name={currentUser.fullName}
        size="sm"
        showOnlineDot
      />
    </Link>
  );
}

function InteractiveHeaderActions({
  currentUser,
}: {
  currentUser?: HeaderUserSummary | null;
}) {
  const pathname = usePathname();
  const [lang] = useSiteLanguage();
  const [clientUser, setClientUser] = useState<HeaderUserSummary | null>(
    currentUser ?? null
  );

  const activeUser = currentUser ?? clientUser;

  useEffect(() => {
    if (currentUser || typeof document === "undefined") return;
    const hasSessionFlag = document.cookie.includes("ncp_has_session=1");
    if (!hasSessionFlag) {
      try {
        window.sessionStorage.removeItem("ncp_header_user");
      } catch {}
      return;
    }

    let cancelled = false;
    let rafId: number | undefined;

    try {
      const cachedRaw = window.sessionStorage.getItem("ncp_header_user");
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as HeaderUserSummary;
        rafId = window.requestAnimationFrame(() => {
          if (!cancelled) setClientUser(parsed);
        });
      }
    } catch {}

    void fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            authenticated?: boolean;
            user?: HeaderUserSummary | null;
          } | null
        ) => {
          if (cancelled || !data) return;
          if (data.authenticated && data.user) {
            setClientUser(data.user);
            try {
              window.sessionStorage.setItem(
                "ncp_header_user",
                JSON.stringify(data.user)
              );
            } catch {}
          } else {
            setClientUser(null);
            try {
              window.sessionStorage.removeItem("ncp_header_user");
            } catch {}
          }
        }
      )
      .catch(() => {});

    return () => {
      cancelled = true;
      if (rafId !== undefined) window.cancelAnimationFrame(rafId);
    };
  }, [currentUser]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      {/* Desktop Navigation */}
      <nav
        aria-label={lang === "en" ? "Primary navigation" : "প্রধান নেভিগেশন"}
        className="hidden items-center gap-0.5 xl:flex 2xl:gap-1"
      >
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className={`relative whitespace-nowrap rounded-lg px-2 py-1.5 text-[11.5px] font-semibold transition 2xl:px-2.5 2xl:text-[13px] ${
                active
                  ? "bg-white text-[#033F2D] shadow-xs"
                  : "text-emerald-50/90 hover:bg-white/10 hover:text-white"
              }`}
            >
              {lang === "en" ? item.labelEn : item.label}
            </Link>
          );
        })}
      </nav>

      {/* Right Language Switch + CTA (+ Avatar only if signed-in admin) */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <LanguageSwitch />
        <JoinNcpButton active={pathname.startsWith("/join")} />
        <LoggedInAvatarControl currentUser={activeUser} />
      </div>
    </>
  );
}

function MobileBarShell({
  activeHref,
  menuOpen = false,
  onToggleMenu,
  onCloseMenu,
}: {
  activeHref: (href: string) => boolean;
  menuOpen?: boolean;
  onToggleMenu?: () => void;
  onCloseMenu?: () => void;
}) {
  const [lang] = useSiteLanguage();
  const homeActive = activeHref("/");
  const leadersActive = activeHref("/leaders");
  const galleryActive = activeHref("/gallery");
  const contactActive = activeHref("/contact");

  return (
    <div className="relative xl:hidden">
      {/* Compact Single-Row Bar: Eye-Soothing Frosted Forest-Glass Menu */}
      <nav
        aria-label={lang === "en" ? "Mobile quick menu" : "মোবাইল দ্রুত মেনু"}
        data-testid="mobile-top-menu"
        className="flex items-center justify-between gap-1 border-t border-white/10 bg-[#033829]/95 px-1.5 py-1.5 min-[360px]:px-2 min-[390px]:gap-1.5 min-[390px]:px-2.5 sm:px-6 lg:px-8"
      >
        <div className="flex min-w-0 flex-1 items-center gap-1 min-[390px]:gap-1.5 sm:gap-2.5">
          <Link
            href="/"
            prefetch={false}
            onClick={onCloseMenu}
            aria-label={lang === "en" ? "Home" : "হোম"}
            className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[10.5px] font-semibold tracking-tight transition active:scale-95 min-[390px]:px-2.5 min-[390px]:text-[11px] sm:px-3.5 sm:text-[12.5px] ${
              homeActive ? CALM_ACTIVE_PILL : CALM_GLASS_PILL
            }`}
          >
            <Home
              className={`h-3.5 w-3.5 shrink-0 ${
                homeActive ? "text-[#05513A]" : "text-emerald-200/90"
              }`}
              strokeWidth={2.2}
            />
            <span className="hidden min-[360px]:inline">
              {lang === "en" ? "Home" : "হোম"}
            </span>
          </Link>

          <Link
            href="/leaders"
            prefetch={false}
            onClick={onCloseMenu}
            className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[10.5px] font-semibold tracking-tight transition active:scale-95 min-[390px]:px-2.5 min-[390px]:text-[11px] sm:px-3.5 sm:text-[12.5px] ${
              leadersActive ? CALM_ACTIVE_PILL : CALM_GLASS_PILL
            }`}
          >
            <Users
              className={`h-3 w-3 shrink-0 min-[390px]:h-3.5 min-[390px]:w-3.5 ${
                leadersActive ? "text-[#05513A]" : "text-emerald-200/90"
              }`}
              strokeWidth={2.2}
            />
            <span>{lang === "en" ? "Leaders" : "নেতৃবৃন্দ"}</span>
          </Link>

          <Link
            href="/gallery"
            prefetch={false}
            onClick={onCloseMenu}
            className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[10.5px] font-semibold tracking-tight transition active:scale-95 min-[390px]:px-2.5 min-[390px]:text-[11px] sm:px-3.5 sm:text-[12.5px] ${
              galleryActive ? CALM_ACTIVE_PILL : CALM_GLASS_PILL
            }`}
          >
            <Images
              className={`h-3 w-3 shrink-0 min-[390px]:h-3.5 min-[390px]:w-3.5 ${
                galleryActive ? "text-[#05513A]" : "text-emerald-200/90"
              }`}
              strokeWidth={2.2}
            />
            <span className="min-[480px]:hidden">
              {lang === "en" ? "Gallery" : "গ্যালারি"}
            </span>
            <span className="hidden min-[480px]:inline">
              {lang === "en" ? "Photo Gallery" : "ফটো গ্যালারি"}
            </span>
          </Link>

          <Link
            href="/contact"
            prefetch={false}
            onClick={onCloseMenu}
            className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[10.5px] font-semibold tracking-tight transition active:scale-95 min-[390px]:px-2.5 min-[390px]:text-[11px] sm:px-3.5 sm:text-[12.5px] ${
              contactActive ? CALM_ACTIVE_PILL : CALM_GLASS_PILL
            }`}
          >
            <PhoneCall
              className={`h-3 w-3 shrink-0 min-[390px]:h-3.5 min-[390px]:w-3.5 ${
                contactActive ? "text-[#05513A]" : "text-emerald-200/90"
              }`}
              strokeWidth={2.2}
            />
            <span>{lang === "en" ? "Contact" : "যোগাযোগ"}</span>
          </Link>
        </div>

        <button
          type="button"
          data-testid="mobile-menu-toggle"
          onClick={onToggleMenu}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={
            menuOpen
              ? lang === "en"
                ? "Close menu"
                : "মেনু বন্ধ করুন"
              : lang === "en"
                ? "Open full menu"
                : "সম্পূর্ণ মেনু খুলুন"
          }
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1.5 text-[10.5px] font-bold shadow-xs transition active:scale-95 min-[390px]:px-3 min-[390px]:text-[11px] sm:px-3.5 sm:text-[12.5px] ${
            menuOpen
              ? "border-white bg-white text-[#033F2D]"
              : "border-emerald-200/35 bg-emerald-500/20 text-white hover:bg-emerald-500/30"
          }`}
        >
          {menuOpen ? (
            <X className="h-3.5 w-3.5 shrink-0 min-[390px]:h-4 min-[390px]:w-4" strokeWidth={2.5} />
          ) : (
            <Menu className="h-3.5 w-3.5 shrink-0 text-emerald-200 min-[390px]:h-4 min-[390px]:w-4" strokeWidth={2.5} />
          )}
          <span className="hidden min-[360px]:inline">
            {menuOpen
              ? lang === "en"
                ? "Close"
                : "বন্ধ"
              : lang === "en"
                ? "Menu"
                : "মেনু"}
          </span>
        </button>
      </nav>

      {/* Expandable 3-Line Menu Drawer with All Navigation Links */}
      {menuOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={onCloseMenu}
            className="fixed inset-0 top-[96px] z-30 bg-black/45"
          />
          <div
            id="mobile-nav-drawer"
            data-testid="mobile-nav-drawer"
            className="absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-104px)] overflow-y-auto border-b-2 border-emerald-400/35 bg-[linear-gradient(165deg,#022E21_0%,#044532_65%,#033426_100%)] px-3 pb-4 pt-3 shadow-2xl shadow-emerald-950/60 sm:px-6"
          >
            <div className="mb-2.5 flex items-center justify-between px-0.5 text-[11px] font-semibold text-emerald-100/85">
              <span>
                {lang === "en"
                  ? "Bakalia Thana Committee • Navigation"
                  : "বাকলিয়া থানা কমিটি • সম্পূর্ণ মেনু"}
              </span>
              <span className="h-1 w-8 rounded-full bg-emerald-300/40" />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeHref(item.href);
                const badgeText =
                  lang === "en" ? item.highlightBadgeEn : item.highlightBadge;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    onClick={onCloseMenu}
                    className={`flex min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-[12.5px] font-semibold transition active:scale-[0.98] ${
                      active
                        ? "border-white bg-white text-[#033F2D] shadow-sm"
                        : "border-white/12 bg-white/[0.07] text-emerald-50 hover:bg-white/[0.14]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-[#05513A]" : "text-emerald-200/90"
                        }`}
                        strokeWidth={2.1}
                      />
                      <span className="truncate">
                        {lang === "en" ? item.labelEn : item.label}
                      </span>
                    </span>
                    {badgeText && !active && (
                      <span className="shrink-0 rounded-full bg-emerald-400/20 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-100">
                        {badgeText}
                      </span>
                    )}
                  </Link>
                );
              })}
              <Link
                href="/join/track"
                prefetch={false}
                onClick={onCloseMenu}
                className={`flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-[12.5px] font-semibold transition active:scale-[0.98] ${
                  activeHref("/join/track")
                    ? "border-white bg-white text-[#033F2D] shadow-sm"
                    : "border-white/12 bg-white/[0.07] text-emerald-50 hover:bg-white/[0.14]"
                }`}
              >
                <FileSearch
                  className={`h-4 w-4 shrink-0 ${
                    activeHref("/join/track")
                      ? "text-[#05513A]"
                      : "text-emerald-200/90"
                  }`}
                  strokeWidth={2.1}
                />
                <span className="truncate">
                  {lang === "en" ? "Track Application" : "আবেদন ট্র্যাক"}
                </span>
              </Link>
              <Link
                href="/verify"
                prefetch={false}
                onClick={onCloseMenu}
                className={`flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-[12.5px] font-semibold transition active:scale-[0.98] ${
                  activeHref("/verify")
                    ? "border-white bg-white text-[#033F2D] shadow-sm"
                    : "border-white/12 bg-white/[0.07] text-emerald-50 hover:bg-white/[0.14]"
                }`}
              >
                <ShieldCheck
                  className={`h-4 w-4 shrink-0 ${
                    activeHref("/verify")
                      ? "text-[#05513A]"
                      : "text-emerald-200/90"
                  }`}
                  strokeWidth={2.1}
                />
                <span className="truncate">
                  {lang === "en" ? "Verify ID Card (QR)" : "কার্ড যাচাই (QR)"}
                </span>
              </Link>
              <Link
                href="/voters"
                prefetch={false}
                onClick={onCloseMenu}
                className={`col-span-2 flex min-w-0 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[12.5px] font-bold transition active:scale-[0.98] sm:col-span-3 ${
                  activeHref("/voters")
                    ? "border-white bg-white text-[#033F2D] shadow-sm"
                    : "border-amber-300/35 bg-amber-400/15 text-amber-100 hover:bg-amber-400/25"
                }`}
              >
                <BarChart3
                  className={`h-4 w-4 shrink-0 ${
                    activeHref("/voters")
                      ? "text-[#05513A]"
                      : "text-amber-300"
                  }`}
                  strokeWidth={2.1}
                />
                <span className="truncate">
                  {lang === "en" ? "Voter Statistics" : "ভোটার পরিসংখ্যান"}
                </span>
              </Link>
              <Link
                href="/emergency"
                prefetch={false}
                onClick={onCloseMenu}
                className={`col-span-2 flex min-w-0 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[12.5px] font-bold transition active:scale-[0.98] sm:col-span-3 ${
                  activeHref("/emergency")
                    ? "border-white bg-white text-[#033F2D] shadow-sm"
                    : "border-rose-300/35 bg-rose-500/20 text-white hover:bg-rose-500/30"
                }`}
              >
                <Siren
                  className={`h-4 w-4 shrink-0 ${
                    activeHref("/emergency")
                      ? "text-[#C82834]"
                      : "text-rose-200"
                  }`}
                  strokeWidth={2.1}
                />
                <span className="truncate">
                  {lang === "en"
                    ? "Emergency Helplines (999 • Health • Power • Fire)"
                    : "জরুরি সেবা ও হেল্পলাইন (৯৯৯ • বিদ্যুৎ • স্বাস্থ্য • ফায়ার)"}
                </span>
              </Link>
              <Link
                href="/blood"
                prefetch={false}
                onClick={onCloseMenu}
                className={`col-span-2 flex min-w-0 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[12.5px] font-bold transition active:scale-[0.98] sm:col-span-3 ${
                  activeHref("/blood")
                    ? "border-white bg-white text-[#9F1239] shadow-sm"
                    : "border-rose-300/40 bg-rose-600/25 text-white hover:bg-rose-600/35"
                }`}
              >
                <Droplets
                  className={`h-4 w-4 shrink-0 ${
                    activeHref("/blood") ? "text-[#C82834]" : "text-rose-200"
                  }`}
                  strokeWidth={2.1}
                />
                <span className="truncate">
                  {lang === "en"
                    ? "Blood Donor Network & Urgent Requests"
                    : "জরুরি রক্তদান ও ডোনার নেটওয়ার্ক"}
                </span>
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StaticMobileTopMenuBar() {
  return <MobileBarShell activeHref={() => false} />;
}

function MobileTopMenuBar() {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const menuOpen = openPath === pathname;

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <MobileBarShell
      activeHref={isActive}
      menuOpen={menuOpen}
      onToggleMenu={() =>
        setOpenPath((prev) => (prev === pathname ? null : pathname))
      }
      onCloseMenu={() => setOpenPath(null)}
    />
  );
}

export function SiteHeader({
  currentUser = null,
}: {
  email?: string;
  locationLabel?: string;
  todayLabel?: string;
  currentUser?: HeaderUserSummary | null;
}) {
  return (
    <header className="sticky top-0 z-40 w-full shadow-md shadow-emerald-950/15 print:hidden">
      {/* Subtle Calm Top Hairline Accent */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-emerald-400/50 via-emerald-200/35 to-[#E63946]/55"
      />
      <div className="relative bg-[linear-gradient(110deg,#033728_0%,#05513A_55%,#044230_100%)]">
        {/* Soft Ambient Radial Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(16,185,129,0.16),transparent_55%)]"
        />

        <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-1.5 px-2 py-1.5 sm:gap-3 sm:px-6 sm:py-2.5 xl:px-5 2xl:px-8">
          <Link
            href="/"
            prefetch={false}
            aria-label="জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা হোম"
            className="min-w-0 flex-1 rounded-lg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-emerald-300 xl:flex-initial"
          >
            <NcpLogo compact variant="light" vibrant translate priority />
          </Link>

          <Suspense fallback={<StaticHeaderNavAndCta />}>
            <InteractiveHeaderActions currentUser={currentUser} />
          </Suspense>
        </div>

        {/* All mobile & tablet menu options visible directly without horizontal sliding */}
        <Suspense fallback={<StaticMobileTopMenuBar />}>
          <MobileTopMenuBar />
        </Suspense>
      </div>
      {/* Clean Subtle Bottom Divider */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-[#E63946]/55 via-emerald-300/35 to-emerald-500/45"
      />
    </header>
  );
}
