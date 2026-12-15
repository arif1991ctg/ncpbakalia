"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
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
  { href: "/about", label: "আমাদের সম্পর্কে", mobileLabel: "আমাদের সম্পর্কে" },
  { href: "/contact", label: "যোগাযোগ", mobileLabel: "যোগাযোগ" },
];

function StaticDesktopNav() {
  return (
    <nav aria-label="প্রধান নেভিগেশন" className="hidden items-center gap-0.5 xl:flex 2xl:gap-1">
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-semibold text-[#162721] transition hover:bg-[#006A4E]/8 hover:text-[#006A4E] 2xl:px-3 2xl:text-[14px]"
        >
          {item.label}
        </Link>
      ))}
    </nav>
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

function InteractiveNavAndDrawer({
  email,
  currentUser,
}: {
  email: string;
  currentUser?: HeaderUserSummary | null;
}) {
  const pathname = usePathname();
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const [clientUser, setClientUser] = useState<HeaderUserSummary | null>(
    currentUser ?? null
  );
  const mobileOpen = openForPath === pathname;

  const activeUser = currentUser ?? clientUser;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenForPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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
              className={`relative whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-semibold transition 2xl:px-3 2xl:text-[14px] ${
                active
                  ? "bg-[#006A4E] text-white shadow-xs"
                  : "text-[#162721] hover:bg-[#006A4E]/8 hover:text-[#006A4E]"
              }`}
            >
              {item.label}
              {active && (
                <span className="absolute bottom-1 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full bg-[#E63946]" />
              )}
            </Link>
          );
        })}
        {activeUser && (
          <div className="ml-1.5 flex items-center">
            <LoggedInAvatarControl currentUser={activeUser} />
          </div>
        )}
      </nav>

      {/* Mobile & Tablet Right Controls */}
      <div className="flex shrink-0 items-center gap-2 xl:hidden">
        <LoggedInAvatarControl currentUser={activeUser} />
        <button
          type="button"
          onClick={() =>
            setOpenForPath((prev) => (prev === pathname ? null : pathname))
          }
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileOpen ? "মেনু বন্ধ করুন" : "সব মেনু দেখুন"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#006A4E]/20 bg-[#F4F8F6] text-[#006A4E] transition hover:bg-[#006A4E] hover:text-white active:scale-95"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Mobile & Tablet Dropdown Drawer */}
      {mobileOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setOpenForPath(null)}
            className="fixed inset-x-0 bottom-0 top-24 z-30 bg-black/30 backdrop-blur-[1px] xl:hidden"
          />
          <nav
            id="mobile-nav-drawer"
            aria-label="মোবাইল পূর্ণাঙ্গ মেনু"
            className="absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-6.5rem)] overflow-y-auto border-t border-[#006A4E]/15 bg-white px-4 pb-4 pt-3 shadow-xl xl:hidden"
          >
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpenForPath(null)}
                    className={`flex min-h-[42px] items-center justify-between rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                      active
                        ? "bg-[#006A4E] text-white shadow-xs"
                        : "bg-[#F4F8F6] text-[#162721] hover:bg-[#006A4E]/10 hover:text-[#006A4E]"
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {active && (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#E63946]" />
                    )}
                  </Link>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
              <a
                href={`mailto:${email}`}
                className="break-all font-medium text-[#006A4E]"
              >
                {email}
              </a>
              <span className="text-[11px] font-medium text-slate-500">
                বাকলিয়া থানা কমিটি • চট্টগ্রাম
              </span>
            </div>
          </nav>
        </>
      )}
    </>
  );
}

function MobileTopMenuStrip() {
  const pathname = usePathname();
  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav
      aria-label="মোবাইল দ্রুত মেনু"
      className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-[#006A4E]/10 bg-[#F7FBF9] px-3 py-1.5 xl:hidden"
    >
      {NAV_ITEMS.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold transition ${
              active
                ? "bg-[#006A4E] text-white shadow-2xs"
                : "border border-[#DBE7E1] bg-white text-[#162721] hover:border-[#006A4E]/40 hover:text-[#006A4E]"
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
  email = "ncpbakalia@gmail.com",
  currentUser = null,
}: {
  email?: string;
  locationLabel?: string;
  todayLabel?: string;
  currentUser?: HeaderUserSummary | null;
}) {
  return (
    <header className="sticky top-0 z-40 w-full bg-white shadow-xs">
      <div className="relative border-b border-[#006A4E]/15 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:gap-4 sm:px-6 sm:py-2.5 lg:px-8">
          <Link
            href="/"
            aria-label="জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা হোম"
            className="min-w-0 flex-1 rounded-lg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#006A4E] xl:flex-initial"
          >
            <NcpLogo compact />
          </Link>

          <Suspense fallback={<StaticDesktopNav />}>
            <InteractiveNavAndDrawer email={email} currentUser={currentUser} />
          </Suspense>
        </div>

        {/* Clean scrollable top menu strip visible on mobile & tablet */}
        <Suspense fallback={null}>
          <MobileTopMenuStrip />
        </Suspense>
      </div>
    </header>
  );
}
