"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarDays,
  Home,
  Images,
  Info,
  Newspaper,
  PhoneCall,
  ShieldCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { NcpLogo } from "@/components/brand/NcpLogo";
import { UserAvatar } from "@/components/ui/UserAvatar";

export interface HeaderUserSummary {
  fullName: string;
  designation: string;
  photoUrl: string | null;
}

interface NavItemConfig {
  href: string;
  label: string;
  mobileLabel: string;
  icon: LucideIcon;
  mobileTone: string;
  iconTone: string;
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    href: "/",
    label: "হোম",
    mobileLabel: "হোম",
    icon: Home,
    mobileTone:
      "border-emerald-300/60 bg-gradient-to-r from-[#065F46]/90 to-[#047857]/85 text-white hover:brightness-115",
    iconTone: "text-emerald-200",
  },
  {
    href: "/notices",
    label: "নোটিশ বোর্ড",
    mobileLabel: "নোটিশ",
    icon: Bell,
    mobileTone:
      "border-rose-300/65 bg-gradient-to-r from-[#881337]/90 to-[#9F1239]/85 text-white hover:brightness-115",
    iconTone: "text-rose-200",
  },
  {
    href: "/leaders",
    label: "নেতৃবৃন্দ",
    mobileLabel: "নেতৃবৃন্দ",
    icon: Users,
    mobileTone:
      "border-amber-300/70 bg-gradient-to-r from-[#92400E]/90 to-[#B45309]/85 text-white hover:brightness-115",
    iconTone: "text-amber-200",
  },
  {
    href: "/news",
    label: "সংবাদ ও আপডেট",
    mobileLabel: "সংবাদ",
    icon: Newspaper,
    mobileTone:
      "border-sky-300/65 bg-gradient-to-r from-[#0C4A6E]/90 to-[#0369A1]/85 text-white hover:brightness-115",
    iconTone: "text-sky-200",
  },
  {
    href: "/programs",
    label: "কর্মসূচি",
    mobileLabel: "কর্মসূচি",
    icon: CalendarDays,
    mobileTone:
      "border-orange-300/65 bg-gradient-to-r from-[#9A3412]/90 to-[#C2410C]/85 text-white hover:brightness-115",
    iconTone: "text-orange-200",
  },
  {
    href: "/committee",
    label: "কমিটি পরিচিতি",
    mobileLabel: "কমিটি",
    icon: ShieldCheck,
    mobileTone:
      "border-teal-300/65 bg-gradient-to-r from-[#115E59]/92 to-[#0F766E]/88 text-white hover:brightness-115",
    iconTone: "text-teal-200",
  },
  {
    href: "/gallery",
    label: "ফটো গ্যালারি",
    mobileLabel: "গ্যালারি",
    icon: Images,
    mobileTone:
      "border-pink-300/65 bg-gradient-to-r from-[#831843]/90 to-[#9D174D]/85 text-white hover:brightness-115",
    iconTone: "text-pink-200",
  },
  {
    href: "/about",
    label: "আমাদের সম্পর্কে",
    mobileLabel: "সম্পর্কে",
    icon: Info,
    mobileTone:
      "border-lime-300/60 bg-gradient-to-r from-[#14532D]/92 to-[#15803D]/88 text-white hover:brightness-115",
    iconTone: "text-lime-200",
  },
  {
    href: "/contact",
    label: "যোগাযোগ",
    mobileLabel: "যোগাযোগ",
    icon: PhoneCall,
    mobileTone:
      "border-red-300/65 bg-gradient-to-r from-[#7F1D1D]/90 to-[#B91C1C]/85 text-white hover:brightness-115",
    iconTone: "text-red-200",
  },
];

function JoinNcpButton({ active = false }: { active?: boolean }) {
  return (
    <Link
      href="/join"
      data-testid="join-ncp-btn"
      className={`group relative inline-flex shrink-0 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full bg-gradient-to-r from-[#E63946] via-[#F43F5E] to-[#C81E2B] px-3 py-1.5 text-[11px] font-extrabold tracking-wide text-white shadow-md shadow-red-950/40 transition hover:brightness-110 active:scale-95 sm:px-3.5 sm:py-2 sm:text-xs ${
        active
          ? "ring-2 ring-white ring-offset-2 ring-offset-[#004D38]"
          : "ring-2 ring-amber-200/90"
      }`}
    >
      <UserPlus className="h-3.5 w-3.5 shrink-0 text-amber-200 transition group-hover:scale-110" />
      <span className="sm:hidden">JOIN NCP</span>
      <span className="hidden sm:inline">Join NCP • সদস্য হোন</span>
    </Link>
  );
}

function StaticHeaderNavAndCta() {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <nav
        aria-label="প্রধান নেভিগেশন"
        className="hidden items-center gap-0.5 xl:flex 2xl:gap-1"
      >
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="whitespace-nowrap rounded-lg px-2 py-1.5 text-[12.5px] font-semibold text-emerald-50/95 transition hover:bg-white/15 hover:text-white 2xl:px-2.5 2xl:text-[13.5px]"
          >
            {item.label}
          </Link>
        ))}
      </nav>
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
        aria-label="প্রধান নেভিগেশন"
        className="hidden items-center gap-0.5 xl:flex 2xl:gap-1"
      >
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative whitespace-nowrap rounded-lg px-2 py-1.5 text-[12.5px] font-semibold transition 2xl:px-2.5 2xl:text-[13.5px] ${
                active
                  ? "bg-gradient-to-r from-[#E63946] to-[#C81E2B] text-white shadow-sm shadow-red-950/35 ring-1 ring-amber-300/80"
                  : "text-emerald-50/95 hover:bg-white/15 hover:text-white"
              }`}
            >
              {item.label}
              {active && (
                <span className="absolute bottom-0.5 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full bg-amber-300" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Right CTA (+ Avatar only if signed-in admin) */}
      <div className="flex shrink-0 items-center gap-2">
        <JoinNcpButton active={pathname.startsWith("/join")} />
        <LoggedInAvatarControl currentUser={activeUser} />
      </div>
    </>
  );
}

function MobileMenuBarMarkup({
  activeHref,
}: {
  activeHref: (href: string) => boolean;
}) {
  return (
    <nav
      aria-label="মোবাইল প্রধান মেনু"
      data-testid="mobile-top-menu"
      className="ncp-civic-pattern relative grid grid-cols-3 gap-1.5 border-t border-white/15 bg-[linear-gradient(125deg,#012D21_0%,#034B37_50%,#064E3B_76%,#2A151B_100%)] px-2 py-1.5 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-2 sm:px-4 sm:py-2 xl:hidden"
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeHref(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`inline-flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-1.5 text-[11px] font-bold tracking-tight transition active:scale-95 sm:rounded-full sm:px-3 sm:py-1.5 sm:text-[12px] ${
              active
                ? "border-amber-300/95 bg-gradient-to-r from-[#E63946] via-[#E11D48] to-[#B91C1C] text-white shadow-md shadow-red-950/45 ring-1 ring-white/25"
                : `${item.mobileTone} backdrop-blur-xs hover:brightness-115`
            }`}
          >
            <Icon
              className={`h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5 ${
                active ? "text-amber-200" : item.iconTone
              }`}
              strokeWidth={2.3}
            />
            <span className="truncate">{item.mobileLabel}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function StaticMobileTopMenuBar() {
  return <MobileMenuBarMarkup activeHref={() => false} />;
}

function MobileTopMenuBar() {
  const pathname = usePathname();
  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return <MobileMenuBarMarkup activeHref={isActive} />;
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
      <div className="relative bg-[linear-gradient(108deg,#004531_0%,#006E50_48%,#05825E_78%,#004D38_100%)] backdrop-blur-md">
        {/* Ambient civic red + gold radial glows + dot texture */}
        <div
          aria-hidden="true"
          className="ncp-civic-pattern pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_94%_12%,rgba(230,57,70,0.42),transparent_46%),radial-gradient(circle_at_8%_100%,rgba(251,191,36,0.20),transparent_42%)]"
        />

        <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-2 px-2.5 py-1.5 sm:gap-4 sm:px-6 sm:py-2.5 lg:px-8">
          <Link
            href="/"
            aria-label="জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা হোম"
            className="min-w-0 flex-1 rounded-lg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-300 xl:flex-initial"
          >
            <NcpLogo compact variant="light" vibrant />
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
