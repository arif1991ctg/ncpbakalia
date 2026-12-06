"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  Mail,
  MapPin,
  ShieldCheck,
  Bell,
  CalendarDays,
} from "lucide-react";
import { NcpLogo } from "@/components/brand/NcpLogo";

const NAV_ITEMS = [
  { href: "/", label: "হোম" },
  { href: "/about", label: "আমাদের সম্পর্কে" },
  { href: "/committee", label: "কমিটি পরিচিতি" },
  { href: "/leaders", label: "নেতৃবৃন্দ" },
  { href: "/news", label: "সংবাদ ও আপডেট" },
  { href: "/programs", label: "কর্মসূচি" },
  { href: "/notices", label: "নোটিশ বোর্ড" },
  { href: "/gallery", label: "ফটো গ্যালারি" },
  { href: "/contact", label: "যোগাযোগ" },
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

function InteractiveNavAndDrawer({ email }: { email: string }) {
  const pathname = usePathname();
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const mobileOpen = openForPath === pathname;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenForPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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
      </nav>

      {/* Tablet Condensed Nav + Mobile Trigger */}
      <div className="flex items-center gap-2 xl:hidden">
        <Link
          href="/news"
          className="hidden rounded-lg bg-[#006A4E]/10 px-3 py-1.5 text-xs font-bold text-[#006A4E] sm:inline-flex"
        >
          সর্বশেষ সংবাদ
        </Link>
        <Link
          href="/contact"
          className="hidden rounded-lg bg-[#E63946] px-3 py-1.5 text-xs font-bold text-white sm:inline-flex"
        >
          যোগাযোগ
        </Link>
        <button
          type="button"
          onClick={() =>
            setOpenForPath((prev) => (prev === pathname ? null : pathname))
          }
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileOpen ? "মেনু বন্ধ করুন" : "মেনু খুলুন"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#006A4E]/20 bg-[#F4F8F6] text-[#006A4E] transition hover:bg-[#006A4E] hover:text-white"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Mobile & Tablet Navigation Drawer */}
      {mobileOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="মোবাইল নেভিগেশন"
          className="absolute inset-x-0 top-full border-t border-[#006A4E]/15 bg-white px-4 pb-5 pt-3 shadow-lg xl:hidden"
        >
          <div className="grid gap-1.5 sm:grid-cols-2">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpenForPath(null)}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    active
                      ? "bg-[#006A4E] text-white"
                      : "bg-[#F4F8F6] text-[#162721] hover:bg-[#006A4E]/10 hover:text-[#006A4E]"
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span className="h-2 w-2 rounded-full bg-[#E63946]" />
                  )}
                </Link>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <a href={`mailto:${email}`} className="font-medium text-[#006A4E]">
              {email}
            </a>
            <Link
              href="/admin"
              onClick={() => setOpenForPath(null)}
              className="font-semibold text-[#006A4E]"
            >
              এডমিন ড্যাশবোর্ড →
            </Link>
          </div>
        </nav>
      )}
    </>
  );
}

export function SiteHeader({
  email = "ncpbak@gmail.com",
  locationLabel = "বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর",
  todayLabel = "",
}: {
  email?: string;
  locationLabel?: string;
  todayLabel?: string;
}) {
  return (
    <header className="sticky top-0 z-40 w-full bg-white shadow-sm">
      {/* Top Civic Utility Strip */}
      <div className="border-b border-[#004D38] bg-[#003829] text-emerald-50">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <MapPin className="h-3.5 w-3.5 text-[#E63946]" />
              <span>{locationLabel}</span>
            </span>
            {todayLabel && (
              <span className="hidden items-center gap-1.5 text-emerald-200/90 md:inline-flex">
                <CalendarDays className="h-3.5 w-3.5 text-emerald-300" />
                <span>{todayLabel}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <a
              href={`mailto:${email}`}
              className="hidden items-center gap-1.5 text-emerald-100 transition hover:text-white sm:inline-flex"
            >
              <Mail className="h-3.5 w-3.5 text-emerald-300" />
              <span>{email}</span>
            </a>
            <Link
              href="/notices"
              className="inline-flex items-center gap-1 rounded bg-[#E63946] px-2 py-0.5 text-[11px] font-semibold text-white transition hover:bg-[#C81E2B]"
            >
              <Bell className="h-3 w-3" />
              <span>নোটিশ বোর্ড</span>
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 text-emerald-200 transition hover:text-white"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>এডমিন</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="relative border-b-2 border-[#006A4E]/15 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            href="/"
            aria-label="জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা হোম"
            className="shrink-0 rounded-lg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#006A4E]"
          >
            <NcpLogo />
          </Link>

          <Suspense fallback={<StaticDesktopNav />}>
            <InteractiveNavAndDrawer email={email} />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
