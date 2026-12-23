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
  UserCog,
  KeyRound,
  PanelLeftClose,
  PanelLeftOpen,
  Globe,
  UserPlus,
  BellRing,
  Activity,
  Wrench,
  FileImage,
  QrCode,
  SearchCheck,
  Landmark,
  Printer,
  type LucideIcon,
} from "lucide-react";
import type { AdminProfile } from "@/types/database";
import { getRoleLabelBn, hasPermission, isSuperAdminSubject } from "@/lib/auth/permissions";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { NcpLogo } from "@/components/brand/NcpLogo";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { signOutAdminAction } from "@/app/actions/admin";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  allowed: boolean;
  badge?: number;
  badgeTone?: "amber" | "red";
  newTab?: boolean;
}

interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

export function AdminShell({
  profile,
  badges = {
    pendingCount: 0,
    unreadMessagesCount: 0,
    pendingMembershipCount: 0,
    treasuryPendingCount: 0,
  },
  children,
}: {
  profile: AdminProfile;
  badges?: {
    pendingCount: number;
    unreadMessagesCount: number;
    pendingMembershipCount?: number;
    treasuryPendingCount?: number;
  };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [compactRail, setCompactRail] = useState(false);

  const role = profile.role;
  const canApprove = hasPermission(profile, "approve_publish");
  const canNews = hasPermission(profile, "news");
  const canNotices = hasPermission(profile, "notices_programs");
  const canTicker = hasPermission(profile, "ticker");
  const canGallery = hasPermission(profile, "gallery");
  const canMessages = hasPermission(profile, "messages");
  const canMembers = hasPermission(profile, "members");
  const canMembership = hasPermission(profile, "membership");
  const canHero = hasPermission(profile, "hero");
  const canUsers = hasPermission(profile, "users");
  const canSettings = hasPermission(profile, "settings");
  const canVoterList = hasPermission(profile, "voter_list");
  const canTreasury = hasPermission(profile, "treasury");
  const isTreasurer = role === "treasurer";
  const isSuperAdmin = isSuperAdminSubject(profile);

  const displayDesignation =
    profile.designation || getRoleLabelBn(role);

  const rawNavGroups: NavGroup[] = [
    {
      id: "overview",
      title: "মূল কেন্দ্র",
      items: [
        {
          href: "/admin",
          label: isTreasurer
            ? "কোষাধ্যক্ষ ড্যাশবোর্ড"
            : canApprove
              ? "ড্যাশবোর্ড ও অনুমোদন"
              : "আমার ড্যাশবোর্ড",
          shortLabel: "ড্যাশবোর্ড",
          icon: LayoutDashboard,
          allowed: true,
          badge: canApprove
            ? badges.pendingCount
            : isTreasurer
              ? badges.treasuryPendingCount ?? 0
              : 0,
          badgeTone: "amber",
        },
      ],
    },
    {
      id: "treasury",
      title: "কোষাধ্যক্ষ দপ্তর",
      items: [
        {
          href: "/admin/treasury",
          label: isTreasurer ? "তহবিল, চাঁদা ও লেজার" : "কোষাধ্যক্ষ (দেখুন)",
          shortLabel: "কোষাধ্যক্ষ",
          icon: Landmark,
          allowed: canTreasury,
        },
        {
          href: "/admin/treasury/report",
          label: "অডিট প্রতিবেদন (PDF)",
          shortLabel: "রিপোর্ট",
          icon: Printer,
          allowed: canTreasury,
          newTab: true,
        },
      ],
    },
    {
      id: "content",
      title: "কন্টেন্ট ও প্রচার",
      items: [
        {
          href: "/admin/news",
          label: "সংবাদ ও আপডেট",
          shortLabel: "সংবাদ",
          icon: Newspaper,
          allowed: canNews,
        },
        {
          href: "/admin/notices",
          label: "নোটিশ ও কর্মসূচি",
          shortLabel: "নোটিশ",
          icon: Bell,
          allowed: canNotices,
        },
        {
          href: "/admin/ticker",
          label: "চলমান ঘোষণা বার",
          shortLabel: "ঘোষণা",
          icon: Megaphone,
          allowed: canTicker,
        },
        {
          href: "/admin/photocard",
          label: "ফটোকার্ড মেকার",
          shortLabel: "ফটোকার্ড",
          icon: FileImage,
          allowed: !isTreasurer,
        },
        {
          href: "/admin/gallery",
          label: "ফটো গ্যালারি",
          shortLabel: "গ্যালারি",
          icon: ImageIcon,
          allowed: canGallery,
        },
        {
          href: "/admin/messages",
          label: "নাগরিক বার্তা",
          shortLabel: "বার্তা",
          icon: Mail,
          allowed: canMessages,
          badge: canMessages ? badges.unreadMessagesCount : 0,
          badgeTone: "red",
        },
        {
          href: "/admin/issues",
          label: "নাগরিক সমস্যা বোর্ড",
          shortLabel: "সমস্যা",
          icon: Wrench,
          allowed: canMessages || isSuperAdmin,
        },
      ],
    },
    {
      id: "organization",
      title: "সংগঠন ও নিয়ন্ত্রণ",
      items: [
        {
          href: "/admin/membership",
          label: "সদস্যপদ আবেদন",
          shortLabel: "সদস্য আবেদন",
          icon: UserPlus,
          allowed: canMembership,
          badge: canMembership ? (badges.pendingMembershipCount ?? 0) : 0,
          badgeTone: "amber",
        },
        {
          href: "/admin/members",
          label: "কমিটি ও নেতৃবৃন্দ",
          shortLabel: "সদস্য",
          icon: Users,
          allowed: canMembers,
        },
        {
          href: "/verify",
          label: "QR কার্ড যাচাই",
          shortLabel: "QR যাচাই",
          icon: QrCode,
          allowed: true,
        },
        {
          href: "/admin/hero",
          label: "হিরো ব্যানার",
          shortLabel: "হিরো",
          icon: Sparkles,
          allowed: canHero,
        },
        {
          href: "/admin/users",
          label: "ব্যবহারকারী ও ভূমিকা",
          shortLabel: "ইউজার",
          icon: UserCog,
          allowed: canUsers,
        },
        {
          href: "/admin/analytics",
          label: "ভিজিটর ও অ্যানালিটিক্স",
          shortLabel: "ভিজিটর",
          icon: Activity,
          allowed: isSuperAdmin,
        },
        {
          href: "/admin/push",
          label: "পুশ নোটিফিকেশন",
          shortLabel: "পুশ",
          icon: BellRing,
          allowed: isSuperAdmin,
        },
        {
          href: "/admin/voter-lookup",
          label: "ভোটার তালিকা যাচাই",
          shortLabel: "ভোটার",
          icon: SearchCheck,
          allowed: canVoterList,
        },
        {
          href: "/admin/settings",
          label: "সাইট সেটিংস ও পরিচিতি",
          shortLabel: "সেটিংস",
          icon: Settings,
          allowed: canSettings,
        },
      ],
    },
    {
      id: "account",
      title: "ব্যক্তিগত নিরাপত্তা",
      items: [
        {
          href: "/admin/account",
          label: "ইউজারনেম ও পাসওয়ার্ড",
          shortLabel: "অ্যাকাউন্ট",
          icon: KeyRound,
          allowed: true,
        },
      ],
    },
  ];

  const navGroups: NavGroup[] = rawNavGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => i.allowed) }))
    .filter((g) => g.items.length > 0);

  const flatNavItems = navGroups.flatMap((g) => g.items);

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const activeItem =
    flatNavItems.find((i) => isActive(i.href)) ?? flatNavItems[0];

  // Smart mobile bottom bar: Dashboard + up to 2 highest-priority permitted items + Menu trigger
  const mobileQuickItems: NavItem[] = [
    flatNavItems[0],
    ...flatNavItems
      .filter(
        (item) =>
          item.href !== "/admin" &&
          item.href !== "/admin/account"
      )
      .slice(0, 2),
  ];
  if (mobileQuickItems.length < 3) {
    const acc = flatNavItems.find((i) => i.href === "/admin/account");
    if (acc && !mobileQuickItems.some((m) => m.href === acc.href)) {
      mobileQuickItems.push(acc);
    }
  }

  const renderSidebar = (isMobileDrawer: boolean) => {
    const collapsed = !isMobileDrawer && compactRail;

    return (
      <div className="flex h-full flex-col bg-gradient-to-b from-[#002B1F] via-[#003325] to-[#00241A] text-emerald-50">
        {/* Top Brand + Collapse Control */}
        <div
          className={`border-b border-white/10 ${
            collapsed ? "px-2.5 py-4" : "p-4 sm:p-5"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/admin"
              onClick={() => setSidebarOpen(false)}
              className={`flex min-w-0 items-center ${
                collapsed ? "mx-auto justify-center" : ""
              }`}
              title="ড্যাশবোর্ড"
            >
              {collapsed ? (
                <NcpLogo variant="light" compact iconOnly />
              ) : (
                <NcpLogo variant="light" compact />
              )}
            </Link>

            {isMobileDrawer ? (
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="সাইডবার বন্ধ করুন"
                className="shrink-0 rounded-xl bg-white/10 p-2 text-white transition hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCompactRail((v) => !v)}
                aria-label={collapsed ? "সাইডবার বড় করুন" : "সাইডবার ছোট করুন"}
                title={collapsed ? "সাইডবার বড় করুন" : "সাইডবার ছোট করুন"}
                className="hidden shrink-0 rounded-lg bg-white/10 p-1.5 text-emerald-200 transition hover:bg-white/20 hover:text-white lg:inline-flex"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {!collapsed && (
            <Link
              href="/admin/account"
              onClick={() => setSidebarOpen(false)}
              className="mt-3.5 flex items-start gap-2.5 rounded-2xl border border-white/10 bg-white/8 px-3 py-2.5 text-xs transition hover:border-white/25 hover:bg-white/12"
            >
              <div className="mt-0.5 shrink-0">
                <UserAvatar
                  src={profile.photo_url}
                  name={profile.full_name}
                  size="sm"
                  showOnlineDot
                />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="truncate text-sm font-bold text-white">
                  {profile.full_name}
                </div>
                <div className="truncate font-semibold text-emerald-200">
                  {displayDesignation}
                </div>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <span className="inline-block rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-100">
                    {getRoleLabelBn(role)}
                  </span>
                  {profile.username && (
                    <span className="truncate font-mono text-[10px] text-emerald-300/80">
                      @{profile.username}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          )}
        </div>

        {/* Categorized Navigation */}
        <nav
          aria-label="এডমিন নেভিগেশন"
          className={`flex-1 overflow-y-auto ${
            collapsed ? "space-y-3 px-2 py-3" : "space-y-4 p-3"
          }`}
        >
          {navGroups.map((group) => (
            <div key={group.id} className="space-y-1">
              {!collapsed ? (
                <div className="px-3 pb-1 text-[10px] font-bold tracking-wider text-emerald-300/65 uppercase">
                  {group.title}
                </div>
              ) : (
                <div className="mx-3 border-t border-white/10 pt-1" />
              )}

              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                const badgeCount = item.badge ?? 0;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    target={item.newTab ? "_blank" : undefined}
                    rel={item.newTab ? "noopener noreferrer" : undefined}
                    onClick={() => setSidebarOpen(false)}
                    title={collapsed ? item.label : undefined}
                    className={`group relative flex items-center ${
                      collapsed
                        ? "justify-center rounded-xl px-2 py-2.5"
                        : "justify-between gap-2.5 rounded-xl px-3.5 py-2.5"
                    } text-sm font-semibold transition ${
                      active
                        ? "bg-gradient-to-r from-[#006A4E] to-[#005B42] text-white shadow-sm ring-1 ring-white/20"
                        : "text-emerald-100/85 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon
                        className={`h-4 w-4 shrink-0 transition ${
                          active
                            ? "text-[#FF6B74]"
                            : "text-emerald-300 group-hover:text-white"
                        }`}
                      />
                      {!collapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </div>

                    {!collapsed && badgeCount > 0 && (
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                          item.badgeTone === "amber"
                            ? "bg-amber-400 text-amber-950"
                            : "bg-[#E63946] text-white"
                        }`}
                      >
                        {toBengaliDigits(badgeCount)}
                      </span>
                    )}

                    {collapsed && badgeCount > 0 && (
                      <span
                        className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ring-2 ring-[#003325] ${
                          item.badgeTone === "amber"
                            ? "bg-amber-400"
                            : "bg-[#E63946]"
                        }`}
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Actions */}
        <div
          className={`space-y-2 border-t border-white/10 ${
            collapsed ? "p-2.5" : "p-3.5"
          }`}
        >
          <Link
            href="/"
            target="_blank"
            title="মূল ওয়েবসাইট দেখুন"
            className={`flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 ${
              collapsed ? "px-2 py-2.5" : "px-3 py-2"
            } text-xs font-bold text-white transition hover:bg-white/15`}
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>মূল ওয়েবসাইট দেখুন</span>}
          </Link>

          <form action={signOutAdminAction}>
            <button
              type="submit"
              title="লগআউট করুন"
              className={`flex w-full items-center justify-center gap-2 rounded-xl bg-[#E63946] ${
                collapsed ? "px-2 py-2.5" : "px-3 py-2"
              } text-xs font-bold text-white transition hover:bg-[#C81E2B]`}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              {!collapsed && <span>লগআউট করুন</span>}
            </button>
          </form>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#F4F8F6]">
      {/* Desktop Smart Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 transition-[width] duration-200 lg:block ${
          compactRail ? "w-[78px]" : "w-72"
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebar(false)}</div>
      </aside>

      {/* Mobile Drawer (lightweight solid scrim for smooth Android 60fps performance) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="fixed inset-0 bg-black/55" />
          <div
            className="relative z-10 h-full w-[82vw] max-w-[300px] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b-2 border-[#E63946] bg-gradient-to-r from-[#003B2A] via-[#005941] to-[#004431] px-2.5 py-2 text-white shadow-sm sm:gap-4 sm:px-6 lg:border-b lg:border-[#DBE7E1] lg:bg-white lg:bg-none lg:px-8 lg:py-3 lg:text-[#0D1B16] lg:shadow-none">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="মেনু খুলুন"
              className="shrink-0 rounded-xl border border-white/20 bg-white/12 p-2 text-white transition active:scale-95 hover:bg-white/20 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[13.5px] font-extrabold text-white sm:text-base lg:text-lg lg:text-[#0D1B16]">
                  <span className="lg:hidden">
                    {activeItem?.shortLabel || "ড্যাশবোর্ড"}
                  </span>
                  <span className="hidden lg:inline">
                    এনসিপি বাকলিয়া — {activeItem?.label || "কন্ট্রোল প্যানেল"}
                  </span>
                </h1>
              </div>
              <p className="truncate text-[10.5px] font-medium text-amber-200 sm:text-xs lg:text-slate-500">
                <span className="lg:hidden">{displayDesignation}</span>
                <span className="hidden lg:inline">
                  {profile.full_name} • {displayDesignation} ({getRoleLabelBn(role)})
                </span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Compact unified alert pill on mobile */}
            {((canApprove && badges.pendingCount > 0) ||
              (canMembership && (badges.pendingMembershipCount ?? 0) > 0) ||
              (canMessages && badges.unreadMessagesCount > 0)) && (
              <Link
                href={
                  canApprove && badges.pendingCount > 0
                    ? "/admin#pending-authorizations"
                    : canMembership && (badges.pendingMembershipCount ?? 0) > 0
                      ? "/admin/membership?status=pending"
                      : "/admin/messages"
                }
                aria-label="নোটিফিকেশন দেখুন"
                className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-[#E63946] px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs transition active:scale-95 sm:hidden"
              >
                <BellRing className="h-3.5 w-3.5 text-amber-200" />
                <span>
                  {toBengaliDigits(
                    (canApprove ? badges.pendingCount : 0) +
                      (canMembership ? (badges.pendingMembershipCount ?? 0) : 0) +
                      (canMessages ? badges.unreadMessagesCount : 0)
                  )}
                </span>
              </Link>
            )}

            {/* Desktop / Tablet individual badge pills */}
            {canApprove && badges.pendingCount > 0 && (
              <Link
                href="/admin#pending-authorizations"
                title="সুপার এডমিনের অনুমোদনের অপেক্ষায় থাকা কাজ"
                data-testid="super-admin-pending-bell"
                className="hidden items-center gap-1.5 rounded-full border border-amber-300/80 bg-[#E63946] px-3 py-1 text-[11px] font-extrabold text-white shadow-2xs transition hover:brightness-110 sm:inline-flex lg:border-[#E63946]/35 lg:bg-red-50 lg:text-[#C81E2B] lg:hover:bg-red-100"
              >
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75 lg:bg-[#E63946]" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-white lg:bg-[#E63946]" />
                </span>
                <BellRing className="h-3.5 w-3.5 text-amber-200 lg:text-[#E63946]" />
                <span>অনুমোদন বাকি:</span>
                <span>{toBengaliDigits(badges.pendingCount)}</span>
              </Link>
            )}

            {canMembership && (badges.pendingMembershipCount ?? 0) > 0 && (
              <Link
                href="/admin/membership?status=pending"
                title="নতুন সদস্যপদ আবেদন"
                className="hidden items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#004D38] transition hover:bg-emerald-100 sm:inline-flex"
              >
                <UserPlus className="h-3 w-3 text-[#006A4E]" />
                <span>আবেদন:</span>
                <span>{toBengaliDigits(badges.pendingMembershipCount ?? 0)}</span>
              </Link>
            )}

            {canMessages && badges.unreadMessagesCount > 0 && (
              <Link
                href="/admin/messages"
                title="অপঠিত নাগরিক বার্তা"
                className="hidden items-center gap-1 rounded-full border border-[#E63946]/25 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-[#C81E2B] transition hover:bg-red-100 sm:inline-flex"
              >
                <Mail className="h-3 w-3" />
                <span>{toBengaliDigits(badges.unreadMessagesCount)}</span>
              </Link>
            )}

            <Link
              href="/"
              target="_blank"
              title="মূল ওয়েবসাইট দেখুন"
              className="hidden items-center gap-1 rounded-full border border-white/25 bg-white/12 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/20 sm:inline-flex lg:border-[#DBE7E1] lg:bg-white lg:text-[#004D38] lg:hover:border-[#006A4E]"
            >
              <Globe className="h-3.5 w-3.5 text-amber-200 lg:text-[#006A4E]" />
              <span>সাইট</span>
            </Link>

            <div className="hidden text-right md:block">
              <div className="text-xs font-bold text-white lg:text-[#0D1B16]">
                {profile.full_name}
              </div>
              <div className="text-[11px] font-semibold text-amber-200 lg:text-[#006A4E]">
                {displayDesignation}
              </div>
            </div>

            <Link
              href="/admin/account"
              title={`${profile.full_name} (${displayDesignation}) — প্রোফাইল ছবি ও নিরাপত্তা`}
              aria-label={`${profile.full_name} প্রোফাইল ও অ্যাকাউন্ট`}
              className="inline-flex shrink-0 items-center justify-center rounded-full ring-2 ring-amber-300/85 transition active:scale-95 hover:scale-105 lg:ring-[#006A4E]/25 lg:hover:ring-[#006A4E]"
            >
              <UserAvatar
                src={profile.photo_url}
                name={profile.full_name}
                size="sm"
                showOnlineDot
              />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-2.5 py-3 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Lightweight Mobile Bottom Smart App Bar */}
      <nav
        aria-label="মোবাইল দ্রুত নেভিগেশন"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#DBE7E1] bg-white px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,51,37,0.08)] lg:hidden"
      >
        {mobileQuickItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          const badgeCount = item.badge ?? 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              target={item.newTab ? "_blank" : undefined}
              rel={item.newTab ? "noopener noreferrer" : undefined}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-bold transition active:scale-95 ${
                active
                  ? "text-[#006A4E]"
                  : "text-slate-600 hover:text-[#004D38]"
              }`}
            >
              <div
                className={`relative flex h-7 w-10 items-center justify-center rounded-full transition ${
                  active ? "bg-[#006A4E] text-white shadow-xs" : ""
                }`}
              >
                <Icon className="h-4 w-4" />
                {badgeCount > 0 && (
                  <span
                    className={`absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-extrabold ring-2 ring-white ${
                      item.badgeTone === "amber"
                        ? "bg-amber-400 text-amber-950"
                        : "bg-[#E63946] text-white"
                    }`}
                  >
                    {toBengaliDigits(badgeCount)}
                  </span>
                )}
              </div>
              <span className="max-w-full truncate">{item.shortLabel}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-bold text-slate-600 transition active:scale-95 hover:text-[#006A4E]"
        >
          <div className="flex h-7 w-10 items-center justify-center rounded-full bg-slate-100 text-[#004D38]">
            <Menu className="h-4 w-4" />
          </div>
          <span>সব মেনু</span>
        </button>
      </nav>
    </div>
  );
}
