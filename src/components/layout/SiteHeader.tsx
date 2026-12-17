"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarDays,
  FileSearch,
  Home,
  Images,
  Info,
  Menu,
  Newspaper,
  PhoneCall,
  ShieldCheck,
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
  mobileTone: string;
  iconTone: string;
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    href: "/",
    label: "হোম",
    labelEn: "Home",
    mobileLabel: "হোম",
    mobileLabelEn: "Home",
    icon: Home,
    mobileTone:
      "border-emerald-300/60 bg-gradient-to-r from-[#065F46]/90 to-[#047857]/85 text-white hover:brightness-115",
    iconTone: "text-emerald-200",
  },
  {
    href: "/notices",
    label: "নোটিশ বোর্ড",
    labelEn: "Notices",
    mobileLabel: "নোটিশ",
    mobileLabelEn: "Notices",
    icon: Bell,
    mobileTone:
      "border-rose-300/65 bg-gradient-to-r from-[#881337]/90 to-[#9F1239]/85 text-white hover:brightness-115",
    iconTone: "text-rose-200",
  },
  {
    href: "/leaders",
    label: "নেতৃবৃন্দ",
    labelEn: "Leaders",
    mobileLabel: "নেতৃবৃন্দ",
    mobileLabelEn: "Leaders",
    icon: Users,
    mobileTone:
      "border-amber-300/70 bg-gradient-to-r from-[#92400E]/90 to-[#B45309]/85 text-white hover:brightness-115",
    iconTone: "text-amber-200",
  },
  {
    href: "/news",
    label: "সংবাদ ও আপডেট",
    labelEn: "News",
    mobileLabel: "সংবাদ",
    mobileLabelEn: "News",
    icon: Newspaper,
    mobileTone:
      "border-sky-300/65 bg-gradient-to-r from-[#0C4A6E]/90 to-[#0369A1]/85 text-white hover:brightness-115",
    iconTone: "text-sky-200",
  },
  {
    href: "/programs",
    label: "কর্মসূচি",
    labelEn: "Programs",
    mobileLabel: "কর্মসূচি",
    mobileLabelEn: "Programs",
    icon: CalendarDays,
    mobileTone:
      "border-orange-300/65 bg-gradient-to-r from-[#9A3412]/90 to-[#C2410C]/85 text-white hover:brightness-115",
    iconTone: "text-orange-200",
  },
  {
    href: "/committee",
    label: "কমিটি পরিচিতি",
    labelEn: "Committee",
    mobileLabel: "কমিটি",
    mobileLabelEn: "Committee",
    icon: ShieldCheck,
    mobileTone:
      "border-teal-300/65 bg-gradient-to-r from-[#115E59]/92 to-[#0F766E]/88 text-white hover:brightness-115",
    iconTone: "text-teal-200",
  },
  {
    href: "/gallery",
    label: "ফটো গ্যালারি",
    labelEn: "Gallery",
    mobileLabel: "গ্যালারি",
    mobileLabelEn: "Gallery",
    icon: Images,
    mobileTone:
      "border-pink-300/65 bg-gradient-to-r from-[#831843]/90 to-[#9D174D]/85 text-white hover:brightness-115",
    iconTone: "text-pink-200",
  },
  {
    href: "/issues",
    label: "সমস্যা সমাধান",
    labelEn: "Civic Issues",
    mobileLabel: "সমস্যা",
    mobileLabelEn: "Issues",
    icon: Wrench,
    mobileTone:
      "border-cyan-300/65 bg-gradient-to-r from-[#155E75]/90 to-[#0E7490]/85 text-white hover:brightness-115",
    iconTone: "text-cyan-200",
  },
  {
    href: "/about",
    label: "আমাদের সম্পর্কে",
    labelEn: "About",
    mobileLabel: "সম্পর্কে",
    mobileLabelEn: "About",
    icon: Info,
    mobileTone:
      "border-lime-300/60 bg-gradient-to-r from-[#14532D]/92 to-[#15803D]/88 text-white hover:brightness-115",
    iconTone: "text-lime-200",
  },
  {
    href: "/contact",
    label: "যোগাযোগ",
    labelEn: "Contact",
    mobileLabel: "যোগাযোগ",
    mobileLabelEn: "Contact",
    icon: PhoneCall,
    mobileTone:
      "border-red-300/65 bg-gradient-to-r from-[#7F1D1D]/90 to-[#B91C1C]/85 text-white hover:brightness-115",
    iconTone: "text-red-200",
  },
];

function JoinNcpButton({ active = false }: { active?: boolean }) {
  const [lang] = useSiteLanguage();
  return (
    <Link
      href="/join"
      data-testid="join-ncp-btn"
      className={`group relative inline-flex shrink-0 items-center gap-1 overflow-hidden whitespace-nowrap rounded-full bg-gradient-to-r from-[#E63946] via-[#F43F5E] to-[#C81E2B] px-2 py-1 text-[10.5px] font-extrabold tracking-wide text-white shadow-md shadow-red-950/40 transition hover:brightness-110 active:scale-95 min-[380px]:gap-1.5 min-[380px]:px-2.5 min-[380px]:py-1.5 min-[380px]:text-[11px] sm:px-3 sm:py-1.5 sm:text-xs xl:px-2.5 2xl:px-3.5 ${
        active
          ? "ring-2 ring-white ring-offset-2 ring-offset-[#004D38]"
          : "ring-2 ring-amber-200/90"
      }`}
    >
      <UserPlus className="h-3 w-3 shrink-0 text-amber-200 transition group-hover:scale-110 min-[380px]:h-3.5 min-[380px]:w-3.5" />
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
              className={`relative whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[11.5px] font-semibold transition 2xl:px-2 2xl:text-[13px] ${
                active
                  ? "bg-gradient-to-r from-[#E63946] to-[#C81E2B] text-white shadow-sm shadow-red-950/35 ring-1 ring-amber-300/80"
                  : "text-emerald-50/95 hover:bg-white/15 hover:text-white"
              }`}
            >
              {lang === "en" ? item.labelEn : item.label}
              {active && (
                <span className="absolute bottom-0.5 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full bg-amber-300" />
              )}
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
      {/* Compact Single-Row Bar: Home + Leaders + Photo Gallery + Contact + 3-Line Menu Bar */}
      <nav
        aria-label={lang === "en" ? "Mobile quick menu" : "মোবাইল দ্রুত মেনু"}
        data-testid="mobile-top-menu"
        className="ncp-civic-pattern flex items-center justify-between gap-1 border-t border-white/15 bg-[linear-gradient(125deg,#012D21_0%,#034B37_55%,#073E31_100%)] px-1.5 py-1.5 min-[360px]:px-2 min-[390px]:gap-1.5 min-[390px]:px-2.5 sm:px-6 lg:px-8"
      >
        <div className="flex min-w-0 flex-1 items-center gap-1 min-[390px]:gap-1.5 sm:gap-2.5">
          <Link
            href="/"
            onClick={onCloseMenu}
            aria-label={lang === "en" ? "Home" : "হোম"}
            className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[10.5px] font-bold tracking-tight transition active:scale-95 min-[390px]:px-2.5 min-[390px]:text-[11px] sm:px-3.5 sm:text-[12.5px] ${
              homeActive
                ? "border-amber-300 bg-gradient-to-r from-[#E63946] via-[#E11D48] to-[#B91C1C] text-white shadow-md shadow-red-950/45"
                : "border-emerald-300/65 bg-gradient-to-r from-[#065F46]/90 to-[#047857]/85 text-white shadow-xs hover:brightness-115"
            }`}
          >
            <Home
              className={`h-3.5 w-3.5 shrink-0 ${
                homeActive ? "text-amber-200" : "text-emerald-200"
              }`}
              strokeWidth={2.3}
            />
            <span className="hidden min-[360px]:inline">
              {lang === "en" ? "Home" : "হোম"}
            </span>
          </Link>

          <Link
            href="/leaders"
            onClick={onCloseMenu}
            className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[10.5px] font-bold tracking-tight transition active:scale-95 min-[390px]:px-2.5 min-[390px]:text-[11px] sm:px-3.5 sm:text-[12.5px] ${
              leadersActive
                ? "border-amber-300 bg-gradient-to-r from-[#E63946] via-[#E11D48] to-[#B91C1C] text-white shadow-md shadow-red-950/45"
                : "border-amber-300/70 bg-gradient-to-r from-[#92400E]/90 to-[#B45309]/85 text-white shadow-xs hover:brightness-115"
            }`}
          >
            <Users className="h-3 w-3 shrink-0 text-amber-200 min-[390px]:h-3.5 min-[390px]:w-3.5" strokeWidth={2.3} />
            <span>{lang === "en" ? "Leaders" : "নেতৃবৃন্দ"}</span>
          </Link>

          <Link
            href="/gallery"
            onClick={onCloseMenu}
            className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[10.5px] font-bold tracking-tight transition active:scale-95 min-[390px]:px-2.5 min-[390px]:text-[11px] sm:px-3.5 sm:text-[12.5px] ${
              galleryActive
                ? "border-amber-300 bg-gradient-to-r from-[#E63946] via-[#E11D48] to-[#B91C1C] text-white shadow-md shadow-red-950/45"
                : "border-pink-300/65 bg-gradient-to-r from-[#831843]/90 to-[#9D174D]/85 text-white shadow-xs hover:brightness-115"
            }`}
          >
            <Images className="h-3 w-3 shrink-0 text-pink-200 min-[390px]:h-3.5 min-[390px]:w-3.5" strokeWidth={2.3} />
            <span className="min-[480px]:hidden">
              {lang === "en" ? "Gallery" : "গ্যালারি"}
            </span>
            <span className="hidden min-[480px]:inline">
              {lang === "en" ? "Photo Gallery" : "ফটো গ্যালারি"}
            </span>
          </Link>

          <Link
            href="/contact"
            onClick={onCloseMenu}
            className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[10.5px] font-bold tracking-tight transition active:scale-95 min-[390px]:px-2.5 min-[390px]:text-[11px] sm:px-3.5 sm:text-[12.5px] ${
              contactActive
                ? "border-amber-300 bg-gradient-to-r from-[#E63946] via-[#E11D48] to-[#B91C1C] text-white shadow-md shadow-red-950/45"
                : "border-sky-300/65 bg-gradient-to-r from-[#0C4A6E]/90 to-[#0369A1]/85 text-white shadow-xs hover:brightness-115"
            }`}
          >
            <PhoneCall className="h-3 w-3 shrink-0 text-sky-200 min-[390px]:h-3.5 min-[390px]:w-3.5" strokeWidth={2.3} />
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
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[10.5px] font-bold text-white shadow-sm transition active:scale-95 min-[390px]:px-2.5 min-[390px]:text-[11px] sm:px-3.5 sm:text-[12.5px] ${
            menuOpen
              ? "border-amber-200 bg-gradient-to-r from-[#E63946] to-[#C81E2B] shadow-red-950/45"
              : "border-emerald-200/70 bg-gradient-to-r from-[#065F46] to-[#047857] hover:brightness-115"
          }`}
        >
          {menuOpen ? (
            <X className="h-3.5 w-3.5 shrink-0 text-amber-200 min-[390px]:h-4 min-[390px]:w-4" strokeWidth={2.6} />
          ) : (
            <Menu className="h-3.5 w-3.5 shrink-0 text-amber-200 min-[390px]:h-4 min-[390px]:w-4" strokeWidth={2.6} />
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
            className="fixed inset-0 top-[96px] z-30 bg-black/45 backdrop-blur-[1px]"
          />
          <div
            id="mobile-nav-drawer"
            data-testid="mobile-nav-drawer"
            className="absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-104px)] overflow-y-auto border-b-[3px] border-[#E63946] bg-[#023426] bg-[linear-gradient(155deg,#012D21_0%,#034B37_55%,#072920_100%)] px-3 pb-3.5 pt-2.5 shadow-2xl shadow-emerald-950/75 sm:px-6"
          >
            <div
              aria-hidden="true"
              className="ncp-civic-pattern pointer-events-none absolute inset-0"
            />
            <div className="relative mb-2 flex items-center justify-between px-0.5 text-[11px] font-semibold text-emerald-200/95">
              <span>
                {lang === "en"
                  ? "Bakalia Thana Committee • Full Menu"
                  : "বাকলিয়া থানা কমিটি • সম্পূর্ণ মেনু"}
              </span>
              <span className="h-1 w-10 rounded-full bg-gradient-to-r from-[#10B981] via-[#FBBF24] to-[#E63946]" />
            </div>
            <div className="relative grid grid-cols-2 gap-2 sm:grid-cols-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeHref(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onCloseMenu}
                    className={`flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-[12.5px] font-bold transition active:scale-[0.98] ${
                      active
                        ? "border-amber-300 bg-gradient-to-r from-[#E63946] via-[#E11D48] to-[#B91C1C] text-white shadow-md shadow-red-950/45"
                        : `${item.mobileTone} shadow-xs hover:brightness-115`
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-amber-200" : item.iconTone
                      }`}
                      strokeWidth={2.3}
                    />
                    <span className="truncate">
                      {lang === "en" ? item.labelEn : item.label}
                    </span>
                  </Link>
                );
              })}
              <Link
                href="/join/track"
                onClick={onCloseMenu}
                className={`col-span-2 flex min-w-0 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[12.5px] font-bold transition active:scale-[0.98] sm:col-span-3 ${
                  activeHref("/join/track")
                    ? "border-amber-300 bg-gradient-to-r from-[#E63946] via-[#E11D48] to-[#B91C1C] text-white shadow-md shadow-red-950/45"
                    : "border-amber-300/70 bg-gradient-to-r from-[#0F766E]/90 to-[#065F46]/90 text-amber-100 shadow-xs hover:brightness-115"
                }`}
              >
                <FileSearch className="h-4 w-4 shrink-0 text-amber-200" strokeWidth={2.3} />
                <span className="truncate">
                  {lang === "en" ? "Track Application" : "আবেদন ট্র্যাক"}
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
    <header className="sticky top-0 z-40 w-full shadow-lg shadow-emerald-950/25">
      {/* Vibrant Patriotic Top Ribbon */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-gradient-to-r from-[#00C48C] via-[#FBBF24] to-[#E63946]"
      />
      <div className="relative bg-[linear-gradient(108deg,#004531_0%,#006E50_48%,#05825E_78%,#004D38_100%)]">
        {/* Ambient civic red + gold radial glows + dot texture */}
        <div
          aria-hidden="true"
          className="ncp-civic-pattern pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_94%_12%,rgba(230,57,70,0.42),transparent_46%),radial-gradient(circle_at_8%_100%,rgba(251,191,36,0.20),transparent_42%)]"
        />

        <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-1.5 px-2 py-1.5 sm:gap-3 sm:px-6 sm:py-2.5 xl:px-5 2xl:px-8">
          <Link
            href="/"
            aria-label="জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা হোম"
            className="min-w-0 flex-1 rounded-lg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-300 xl:flex-initial"
          >
            <NcpLogo compact variant="light" vibrant translate />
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
      {/* Crisp Glowing Tricolor Bottom Divider */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-gradient-to-r from-[#E63946] via-[#FBBF24] to-[#10B981]"
      />
    </header>
  );
}
