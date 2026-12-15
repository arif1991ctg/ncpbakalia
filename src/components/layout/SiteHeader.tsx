"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserPlus } from "lucide-react";
import { NcpLogo } from "@/components/brand/NcpLogo";
import { UserAvatar } from "@/components/ui/UserAvatar";

export interface HeaderUserSummary {
  fullName: string;
  designation: string;
  photoUrl: string | null;
}

const NAV_ITEMS = [
  { href: "/", label: "হোম", mobileLabel: "হোম" },
  { href: "/notices", label: "নোটিশ বোর্ড", mobileLabel: "নোটিশ" },
  { href: "/leaders", label: "নেতৃবৃন্দ", mobileLabel: "নেতৃবৃন্দ" },
  { href: "/news", label: "সংবাদ ও আপডেট", mobileLabel: "সংবাদ" },
  { href: "/programs", label: "কর্মসূচি", mobileLabel: "কর্মসূচি" },
  { href: "/committee", label: "কমিটি পরিচিতি", mobileLabel: "কমিটি" },
  { href: "/gallery", label: "ফটো গ্যালারি", mobileLabel: "গ্যালারি" },
  { href: "/about", label: "আমাদের সম্পর্কে", mobileLabel: "সম্পর্কে" },
  { href: "/contact", label: "যোগাযোগ", mobileLabel: "যোগাযোগ" },
];

function JoinNcpButton({ active = false }: { active?: boolean }) {
  return (
    <Link
      href="/join"
      data-testid="join-ncp-btn"
      className={`group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#006A4E] via-[#047857] to-[#E63946] px-3 py-1.5 text-[11px] font-extrabold tracking-wide text-white shadow-sm shadow-[#006A4E]/25 transition hover:brightness-110 active:scale-95 sm:px-3.5 sm:py-2 sm:text-xs ${
        active
          ? "ring-2 ring-[#004D38] ring-offset-2"
          : "ring-1 ring-white/40"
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
            className="whitespace-nowrap rounded-lg px-2 py-1.5 text-[12.5px] font-semibold text-[#162721] transition hover:bg-[#006A4E]/8 hover:text-[#006A4E] 2xl:px-2.5 2xl:text-[13.5px]"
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
      className="inline-flex shrink-0 items-center justify-center rounded-full ring-2 ring-[#006A4E]/25 transition hover:scale-105 hover:ring-[#006A4E]"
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
                  ? "bg-[#006A4E] text-white shadow-xs"
                  : "text-[#162721] hover:bg-[#006A4E]/8 hover:text-[#006A4E]"
              }`}
            >
              {item.label}
              {active && (
                <span className="absolute bottom-0.5 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full bg-[#E63946]" />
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

function MobileTopMenuBar() {
  const pathname = usePathname();
  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav
      aria-label="মোবাইল প্রধান মেনু"
      data-testid="mobile-top-menu"
      className="flex flex-wrap items-center justify-center gap-1.5 border-t border-[#006A4E]/10 bg-[#F6FBF8] px-2.5 py-1.5 xl:hidden"
    >
      {NAV_ITEMS.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
              active
                ? "bg-[#006A4E] text-white shadow-2xs"
                : "border border-[#DCE8E1] bg-white text-[#162721] hover:border-[#006A4E]/50 hover:text-[#006A4E]"
            }`}
          >
            {item.mobileLabel}
          </Link>
        );
      })}
    </nav>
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
    <header className="sticky top-0 z-40 w-full bg-white shadow-xs">
      {/* Crisp Civic Tricolor Top Accent */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-[#006A4E] via-[#10B981] to-[#E63946]"
      />
      <div className="relative border-b border-[#006A4E]/15 bg-gradient-to-r from-[#F3FBF7]/95 via-white to-[#FFF7F7]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-2.5 py-2 sm:gap-4 sm:px-6 sm:py-2.5 lg:px-8">
          <Link
            href="/"
            aria-label="জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা হোম"
            className="min-w-0 flex-1 rounded-lg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#006A4E] xl:flex-initial"
          >
            <NcpLogo compact />
          </Link>

          <Suspense fallback={<StaticHeaderNavAndCta />}>
            <InteractiveHeaderActions currentUser={currentUser} />
          </Suspense>
        </div>

        {/* All mobile & tablet menu options visible directly without horizontal sliding */}
        <Suspense fallback={null}>
          <MobileTopMenuBar />
        </Suspense>
      </div>
    </header>
  );
}
