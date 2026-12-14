"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Newspaper,
  Users,
  Bell,
  Image as ImageIcon,
  Settings,
  Megaphone,
  Sparkles,
  Mail,
  LogOut,
  ExternalLink,
  Menu,
  X,
  ShieldCheck,
  UserCog,
  KeyRound,
} from "lucide-react";
import type { AdminProfile } from "@/types/database";
import { hasPermission } from "@/lib/auth/permissions";
import { NcpLogo } from "@/components/brand/NcpLogo";
import { signOutAdminAction } from "@/app/actions/admin";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "সুপার এডমিন",
  admin: "এডমিন",
  office_secretary: "দপ্তর সম্পাদক",
  press_secretary: "প্রচার ও প্রকাশনা সম্পাদক",
  editor: "সম্পাদক",
};

export function AdminShell({
  profile,
  children,
}: {
  profile: AdminProfile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const role = profile.role;
  const canApprove = hasPermission(profile, "approve_publish");
  const canNews = hasPermission(profile, "news");
  const canNotices = hasPermission(profile, "notices_programs");
  const canTicker = hasPermission(profile, "ticker");
  const canGallery = hasPermission(profile, "gallery");
  const canMessages = hasPermission(profile, "messages");
  const canMembers = hasPermission(profile, "members");
  const canHero = hasPermission(profile, "hero");
  const canUsers = hasPermission(profile, "users");
  const canSettings = hasPermission(profile, "settings");

  const displayDesignation =
    profile.designation || ROLE_LABELS[role] || role;

  const navItems = [
    {
      href: "/admin",
      label: canApprove ? "ড্যাশবোর্ড ও অনুমোদন" : "ড্যাশবোর্ড",
      icon: LayoutDashboard,
      allowed: true,
    },
    {
      href: "/admin/news",
      label: "সংবাদ ও আপডেট",
      icon: Newspaper,
      allowed: canNews,
    },
    {
      href: "/admin/notices",
      label: "নোটিশ ও কর্মসূচি",
      icon: Bell,
      allowed: canNotices,
    },
    {
      href: "/admin/ticker",
      label: "চলমান ঘোষণা বার",
      icon: Megaphone,
      allowed: canTicker,
    },
    {
      href: "/admin/gallery",
      label: "ফটো গ্যালারি",
      icon: ImageIcon,
      allowed: canGallery,
    },
    {
      href: "/admin/messages",
      label: "নাগরিক বার্তা",
      icon: Mail,
      allowed: canMessages,
    },
    {
      href: "/admin/members",
      label: "কমিটি ও নেতৃবৃন্দ",
      icon: Users,
      allowed: canMembers,
    },
    {
      href: "/admin/hero",
      label: "হিরো ব্যানার",
      icon: Sparkles,
      allowed: canHero,
    },
    {
      href: "/admin/users",
      label: "ব্যবহারকারী ও ভূমিকা",
      icon: UserCog,
      allowed: canUsers,
    },
    {
      href: "/admin/settings",
      label: "সাইট সেটিংস ও পরিচিতি",
      icon: Settings,
      allowed: canSettings,
    },
    {
      href: "/admin/account",
      label: "ইউজারনেম ও পাসওয়ার্ড",
      icon: KeyRound,
      allowed: true,
    },
  ].filter((item) => item.allowed);

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#003325] text-emerald-50">
      <div className="border-b border-white/10 p-5">
        <Link href="/admin" onClick={() => setSidebarOpen(false)}>
          <NcpLogo variant="light" compact />
        </Link>
        <div className="mt-3 flex items-start gap-2.5 rounded-xl bg-white/10 px-3 py-2.5 text-xs">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
          <div className="min-w-0 space-y-0.5">
            <div className="truncate text-sm font-bold text-white">
              {profile.full_name}
            </div>
            <div className="truncate font-semibold text-emerald-200">
              {displayDesignation}
            </div>
            <div className="inline-block rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-100">
              {ROLE_LABELS[role] ?? role}
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-[#006A4E] text-white shadow-xs ring-1 ring-white/20"
                  : "text-emerald-100/85 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-[#E63946]" : "text-emerald-300"
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-white/10 p-4">
        <Link
          href="/"
          target="_blank"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/15"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>মূল ওয়েবসাইট দেখুন</span>
        </Link>

        <form action={signOutAdminAction}>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E63946] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#C81E2B]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>লগআউট করুন</span>
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F8F6]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-72 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" />
          <div
            className="relative z-10 h-full w-[85vw] max-w-72 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="সাইডবার বন্ধ করুন"
              className="absolute right-3 top-3 rounded-lg bg-white/10 p-1.5 text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2.5 border-b border-[#DBE7E1] bg-white px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="মেনু খুলুন"
              className="shrink-0 rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] p-2 text-[#006A4E] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-sm font-bold text-[#0D1B16] sm:text-lg">
                এনসিপি বাকলিয়া — এডমিন কন্ট্রোল প্যানেল
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                চট্টগ্রাম মহানগর • {profile.full_name} ({displayDesignation})
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div className="hidden text-right sm:block">
              <div className="text-xs font-bold text-[#0D1B16]">
                {profile.full_name}
              </div>
              <div className="text-[11px] font-semibold text-[#006A4E]">
                {displayDesignation}
              </div>
            </div>
            <Link
              href="/admin/account"
              title="নিজের ইউজারনেম ও পাসওয়ার্ড পরিবর্তন করুন"
              className="max-w-[105px] truncate rounded-full bg-[#006A4E]/10 px-2.5 py-1 text-[11px] font-bold text-[#006A4E] transition hover:bg-[#006A4E] hover:text-white sm:max-w-none sm:px-3 sm:text-xs"
            >
              {profile.username || profile.email}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
