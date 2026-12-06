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
} from "lucide-react";
import type { AdminProfile } from "@/types/database";
import { NcpLogo } from "@/components/brand/NcpLogo";
import { signOutAdminAction } from "@/app/actions/admin";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "সুপার এডমিন",
  admin: "এডমিন",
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

  const isAdminOrSuper =
    profile.role === "super_admin" || profile.role === "admin";

  const navItems = [
    {
      href: "/admin",
      label: "ড্যাশবোর্ড ও অ্যানালিটিক্স",
      icon: LayoutDashboard,
      allowed: true,
    },
    {
      href: "/admin/news",
      label: "সংবাদ ও আপডেট",
      icon: Newspaper,
      allowed: true,
    },
    {
      href: "/admin/members",
      label: "কমিটি ও নেতৃবৃন্দ",
      icon: Users,
      allowed: isAdminOrSuper,
    },
    {
      href: "/admin/notices",
      label: "নোটিশ ও কর্মসূচি",
      icon: Bell,
      allowed: true,
    },
    {
      href: "/admin/hero",
      label: "হিরো ব্যানার",
      icon: Sparkles,
      allowed: isAdminOrSuper,
    },
    {
      href: "/admin/ticker",
      label: "চলমান ঘোষণা বার",
      icon: Megaphone,
      allowed: true,
    },
    {
      href: "/admin/gallery",
      label: "ফটো গ্যালারি",
      icon: ImageIcon,
      allowed: true,
    },
    {
      href: "/admin/messages",
      label: "নাগরিক বার্তা",
      icon: Mail,
      allowed: true,
    },
    {
      href: "/admin/settings",
      label: "সাইট সেটিংস ও ভূমিকা",
      icon: Settings,
      allowed: isAdminOrSuper,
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
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#E63946]" />
          <div className="min-w-0">
            <div className="truncate font-bold text-white">
              {profile.full_name}
            </div>
            <div className="text-[11px] text-emerald-200">
              {ROLE_LABELS[profile.role] ?? profile.role}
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
            className="relative z-10 h-full w-72 shadow-2xl"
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
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#DBE7E1] bg-white px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="মেনু খুলুন"
              className="rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] p-2 text-[#006A4E] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-[#0D1B16] sm:text-lg">
                এনসিপি বাকলিয়া — এডমিন কন্ট্রোল প্যানেল
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                চট্টগ্রাম মহানগর • সকল ডায়নামিক কন্টেন্ট ও সেটিংস ব্যবস্থাপনা
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-[#006A4E]/10 px-3 py-1 text-xs font-bold text-[#006A4E] sm:inline-block">
              {profile.username || profile.email}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
