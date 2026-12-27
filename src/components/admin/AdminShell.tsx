"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
  Clock,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";
import type { AdminProfile } from "@/types/database";
import {
  getRoleLabel,
  hasPermission,
  isSuperAdminSubject,
} from "@/lib/auth/permissions";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { NcpLogo } from "@/components/brand/NcpLogo";
import {
  LanguageSwitch,
  useSiteLanguage,
} from "@/components/i18n/LanguageProvider";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { MandatoryEmailVerifyModal } from "@/components/admin/MandatoryEmailVerifyModal";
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
  emailDeliveryConfigured = false,
  children,
}: {
  profile: AdminProfile;
  badges?: {
    pendingCount: number;
    unreadMessagesCount: number;
    pendingMembershipCount?: number;
    treasuryPendingCount?: number;
  };
  emailDeliveryConfigured?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [compactRail, setCompactRail] = useState(false);
  const [emailVerifiedLocal, setEmailVerifiedLocal] = useState(
    Boolean(profile.email_verified)
  );
  const [idleWarningSeconds, setIdleWarningSeconds] = useState<number | null>(null);
  const [idleMinutesLeft, setIdleMinutesLeft] = useState(30);

  const IDLE_LIMIT_MS = 30 * 60 * 1000;
  const IDLE_WARN_AT_MS = 28 * 60 * 1000;
  const KEEPALIVE_INTERVAL_MS = 3 * 60 * 1000;

  const lastActivityRef = useRef<number>(0);
  const lastKeepaliveRef = useRef<number>(0);
  const lockingOutRef = useRef<boolean>(false);

  const triggerIdleLockout = useCallback(async () => {
    if (lockingOutRef.current) return;
    lockingOutRef.current = true;
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } catch {}
    router.replace("/admin/login?reason=idle_timeout");
  }, [router]);

  const extendActiveSession = useCallback(async () => {
    lastActivityRef.current = Date.now();
    lastKeepaliveRef.current = Date.now();
    setIdleWarningSeconds(null);
    setIdleMinutesLeft(30);
    try {
      const res = await fetch("/api/auth/session/keepalive", {
        method: "POST",
        cache: "no-store",
      });
      if (res.status === 401) {
        await triggerIdleLockout();
      }
    } catch {}
  }, [triggerIdleLockout]);

  useEffect(() => {
    const now = Date.now();
    lastActivityRef.current = now;
    lastKeepaliveRef.current = now;

    const markActivity = () => {
      const ts = Date.now();
      // If modal is NOT yet open, user activity silently refreshes idle timer
      if (ts - lastActivityRef.current < IDLE_WARN_AT_MS) {
        lastActivityRef.current = ts;
        if (ts - lastKeepaliveRef.current >= KEEPALIVE_INTERVAL_MS) {
          lastKeepaliveRef.current = ts;
          void fetch("/api/auth/session/keepalive", {
            method: "POST",
            cache: "no-store",
          }).then((res) => {
            if (res.status === 401) {
              void triggerIdleLockout();
            }
          });
        }
      }
    };

    const checkIdleState = () => {
      const ts = Date.now();
      const elapsed = ts - lastActivityRef.current;
      if (elapsed >= IDLE_LIMIT_MS) {
        void triggerIdleLockout();
        return;
      }
      const minsLeft = Math.max(1, Math.ceil((IDLE_LIMIT_MS - elapsed) / 60000));
      setIdleMinutesLeft(minsLeft);
      if (elapsed >= IDLE_WARN_AT_MS) {
        setIdleWarningSeconds(Math.max(1, Math.ceil((IDLE_LIMIT_MS - elapsed) / 1000)));
      } else {
        setIdleWarningSeconds(null);
      }
    };

    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((evt) =>
      window.addEventListener(evt, markActivity, { passive: true })
    );
    window.addEventListener("visibilitychange", checkIdleState);
    const intervalId = window.setInterval(checkIdleState, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, markActivity));
      window.removeEventListener("visibilitychange", checkIdleState);
      window.clearInterval(intervalId);
    };
  }, [IDLE_LIMIT_MS, IDLE_WARN_AT_MS, KEEPALIVE_INTERVAL_MS, triggerIdleLockout]);

  const fmtNum = (n: number) => (isEn ? String(n) : toBengaliDigits(n));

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

  const roleLabel = getRoleLabel(role, lang);
  const displayDesignation =
    isEn || !profile.designation ? roleLabel : profile.designation;

  const rawNavGroups: NavGroup[] = [
    {
      id: "overview",
      title: isEn ? "Overview" : "মূল কেন্দ্র",
      items: [
        {
          href: "/admin",
          label: isTreasurer
            ? isEn
              ? "Treasurer Dashboard"
              : "কোষাধ্যক্ষ ড্যাশবোর্ড"
            : canApprove
              ? isEn
                ? "Dashboard & Approvals"
                : "ড্যাশবোর্ড ও অনুমোদন"
              : isEn
                ? "My Dashboard"
                : "আমার ড্যাশবোর্ড",
          shortLabel: isEn ? "Dashboard" : "ড্যাশবোর্ড",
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
      title: isEn ? "Treasury Office" : "কোষাধ্যক্ষ দপ্তর",
      items: [
        {
          href: "/admin/treasury",
          label: isTreasurer
            ? isEn
              ? "Funds, Dues & Ledger"
              : "তহবিল, চাঁদা ও লেজার"
            : isEn
              ? "Treasury (View Only)"
              : "কোষাধ্যক্ষ (দেখুন)",
          shortLabel: isEn ? "Treasury" : "কোষাধ্যক্ষ",
          icon: Landmark,
          allowed: canTreasury,
        },
        {
          href: "/admin/treasury/report",
          label: isEn ? "Audit Report (PDF)" : "অডিট প্রতিবেদন (PDF)",
          shortLabel: isEn ? "Report" : "রিপোর্ট",
          icon: Printer,
          allowed: canTreasury,
          newTab: true,
        },
      ],
    },
    {
      id: "content",
      title: isEn ? "Content & Media" : "কন্টেন্ট ও প্রচার",
      items: [
        {
          href: "/admin/news",
          label: isEn ? "News & Updates" : "সংবাদ ও আপডেট",
          shortLabel: isEn ? "News" : "সংবাদ",
          icon: Newspaper,
          allowed: canNews,
        },
        {
          href: "/admin/notices",
          label: isEn ? "Notices & Programs" : "নোটিশ ও কর্মসূচি",
          shortLabel: isEn ? "Notices" : "নোটিশ",
          icon: Bell,
          allowed: canNotices,
        },
        {
          href: "/admin/ticker",
          label: isEn ? "Announcement Ticker" : "চলমান ঘোষণা বার",
          shortLabel: isEn ? "Ticker" : "ঘোষণা",
          icon: Megaphone,
          allowed: canTicker,
        },
        {
          href: "/admin/photocard",
          label: isEn ? "Photocard Maker" : "ফটোকার্ড মেকার",
          shortLabel: isEn ? "Photocard" : "ফটোকার্ড",
          icon: FileImage,
          allowed: !isTreasurer,
        },
        {
          href: "/admin/gallery",
          label: isEn ? "Photo Gallery" : "ফটো গ্যালারি",
          shortLabel: isEn ? "Gallery" : "গ্যালারি",
          icon: ImageIcon,
          allowed: canGallery,
        },
        {
          href: "/admin/messages",
          label: isEn ? "Citizen Messages" : "নাগরিক বার্তা",
          shortLabel: isEn ? "Messages" : "বার্তা",
          icon: Mail,
          allowed: canMessages,
          badge: canMessages ? badges.unreadMessagesCount : 0,
          badgeTone: "red",
        },
        {
          href: "/admin/issues",
          label: isEn ? "Citizen Issues Board" : "নাগরিক সমস্যা বোর্ড",
          shortLabel: isEn ? "Issues" : "সমস্যা",
          icon: Wrench,
          allowed: canMessages || isSuperAdmin,
        },
      ],
    },
    {
      id: "organization",
      title: isEn ? "Organization & Control" : "সংগঠন ও নিয়ন্ত্রণ",
      items: [
        {
          href: "/admin/membership",
          label: isEn ? "Membership Apps" : "সদস্যপদ আবেদন",
          shortLabel: isEn ? "Join Apps" : "সদস্য আবেদন",
          icon: UserPlus,
          allowed: canMembership,
          badge: canMembership ? (badges.pendingMembershipCount ?? 0) : 0,
          badgeTone: "amber",
        },
        {
          href: "/admin/members",
          label: isEn ? "Committee & Leaders" : "কমিটি ও নেতৃবৃন্দ",
          shortLabel: isEn ? "Leaders" : "সদস্য",
          icon: Users,
          allowed: canMembers,
        },
        {
          href: "/verify",
          label: isEn ? "Verify QR Card" : "QR কার্ড যাচাই",
          shortLabel: isEn ? "Verify QR" : "QR যাচাই",
          icon: QrCode,
          allowed: true,
        },
        {
          href: "/admin/hero",
          label: isEn ? "Hero Banner" : "হিরো ব্যানার",
          shortLabel: isEn ? "Hero" : "হিরো",
          icon: Sparkles,
          allowed: canHero,
        },
        {
          href: "/admin/users",
          label: isEn ? "Users & Permissions" : "ব্যবহারকারী ও ভূমিকা",
          shortLabel: isEn ? "Users" : "ইউজার",
          icon: UserCog,
          allowed: canUsers,
        },
        {
          href: "/admin/analytics",
          label: isEn ? "Visitor Analytics" : "ভিজিটর ও অ্যানালিটিক্স",
          shortLabel: isEn ? "Analytics" : "ভিজিটর",
          icon: Activity,
          allowed: isSuperAdmin,
        },
        {
          href: "/admin/push",
          label: isEn ? "Push Notifications" : "পুশ নোটিফিকেশন",
          shortLabel: isEn ? "Push" : "পুশ",
          icon: BellRing,
          allowed: isSuperAdmin,
        },
        {
          href: "/admin/voter-lookup",
          label: isEn ? "Voter List Lookup" : "ভোটার তালিকা যাচাই",
          shortLabel: isEn ? "Voters" : "ভোটার",
          icon: SearchCheck,
          allowed: canVoterList,
        },
        {
          href: "/admin/settings",
          label: isEn ? "Site Settings" : "সাইট সেটিংস ও পরিচিতি",
          shortLabel: isEn ? "Settings" : "সেটিংস",
          icon: Settings,
          allowed: canSettings,
        },
      ],
    },
    {
      id: "account",
      title: isEn ? "Personal Security" : "ব্যক্তিগত নিরাপত্তা",
      items: [
        {
          href: "/admin/account",
          label: isEn ? "Username & Password" : "ইউজারনেম ও পাসওয়ার্ড",
          shortLabel: isEn ? "Account" : "অ্যাকাউন্ট",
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
        (item) => item.href !== "/admin" && item.href !== "/admin/account"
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
        {/* Top Brand + Collapse / Language Control */}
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
              title={isEn ? "Dashboard" : "ড্যাশবোর্ড"}
            >
              {collapsed ? (
                <NcpLogo variant="light" compact iconOnly translate />
              ) : (
                <NcpLogo variant="light" compact translate />
              )}
            </Link>

            {isMobileDrawer ? (
              <div className="flex shrink-0 items-center gap-1.5">
                <LanguageSwitch surface="dark" compact />
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label={isEn ? "Close menu" : "সাইডবার বন্ধ করুন"}
                  className="shrink-0 rounded-xl bg-white/10 p-2 text-white transition hover:bg-white/20"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setCompactRail((v) => !v)}
                aria-label={
                  collapsed
                    ? isEn
                      ? "Expand sidebar"
                      : "সাইডবার বড় করুন"
                    : isEn
                      ? "Collapse sidebar"
                      : "সাইডবার ছোট করুন"
                }
                title={
                  collapsed
                    ? isEn
                      ? "Expand sidebar"
                      : "সাইডবার বড় করুন"
                    : isEn
                      ? "Collapse sidebar"
                      : "সাইডবার ছোট করুন"
                }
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
                    {roleLabel}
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
          aria-label={isEn ? "Admin navigation" : "এডমিন নেভিগেশন"}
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
                        {fmtNum(badgeCount)}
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
            title={isEn ? "View Live Site" : "মূল ওয়েবসাইট দেখুন"}
            className={`flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 ${
              collapsed ? "px-2 py-2.5" : "px-3 py-2"
            } text-xs font-bold text-white transition hover:bg-white/15`}
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && (
              <span>{isEn ? "View Live Site" : "মূল ওয়েবসাইট দেখুন"}</span>
            )}
          </Link>

          <form action={signOutAdminAction}>
            <button
              type="submit"
              title={isEn ? "Log Out" : "লগআউট করুন"}
              className={`flex w-full items-center justify-center gap-2 rounded-xl bg-[#E63946] ${
                collapsed ? "px-2 py-2.5" : "px-3 py-2"
              } text-xs font-bold text-white transition hover:bg-[#C81E2B]`}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              {!collapsed && <span>{isEn ? "Log Out" : "লগআউট করুন"}</span>}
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
              aria-label={isEn ? "Open menu" : "মেনু খুলুন"}
              className="shrink-0 rounded-xl border border-white/20 bg-white/12 p-2 text-white transition active:scale-95 hover:bg-white/20 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[13.5px] font-extrabold text-white sm:text-base lg:text-lg lg:text-[#0D1B16]">
                  <span className="lg:hidden">
                    {activeItem?.shortLabel ||
                      (isEn ? "Dashboard" : "ড্যাশবোর্ড")}
                  </span>
                  <span className="hidden lg:inline">
                    {isEn ? "NCP Bakalia — " : "এনসিপি বাকলিয়া — "}
                    {activeItem?.label ||
                      (isEn ? "Control Panel" : "কন্ট্রোল প্যানেল")}
                  </span>
                </h1>
              </div>
              <p className="truncate text-[10.5px] font-medium text-amber-200 sm:text-xs lg:text-slate-500">
                <span className="lg:hidden">{displayDesignation}</span>
                <span className="hidden lg:inline">
                  {profile.full_name} • {displayDesignation} ({roleLabel})
                </span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Persistent EN / BN Language Toggle Bar */}
            <LanguageSwitch surface="responsive" compact />

            {/* Session Auto-Lock Indicator */}
            <Link
              href="/admin/account"
              title={
                isEn
                  ? "Auto-locks after 30m inactivity or browser close"
                  : "৩০ মিনিট নিষ্ক্রিয় থাকলে বা ব্রাউজার বন্ধ করলে সেশন লক হবে"
              }
              className="hidden items-center gap-1 rounded-full border border-emerald-300/35 bg-white/10 px-2.5 py-1 font-mono text-[10.5px] font-bold text-emerald-100 transition hover:bg-white/20 xl:inline-flex lg:border-[#DBE7E1] lg:bg-[#F4F8F6] lg:text-[#004D38]"
            >
              <Clock className="h-3 w-3 text-amber-300 lg:text-[#006A4E]" />
              <span>{fmtNum(idleMinutesLeft)}m</span>
            </Link>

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
                aria-label={isEn ? "View notifications" : "নোটিফিকেশন দেখুন"}
                className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-[#E63946] px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs transition active:scale-95 sm:hidden"
              >
                <BellRing className="h-3.5 w-3.5 text-amber-200" />
                <span>
                  {fmtNum(
                    (canApprove ? badges.pendingCount : 0) +
                      (canMembership
                        ? (badges.pendingMembershipCount ?? 0)
                        : 0) +
                      (canMessages ? badges.unreadMessagesCount : 0)
                  )}
                </span>
              </Link>
            )}

            {/* Desktop / Tablet individual badge pills */}
            {canApprove && badges.pendingCount > 0 && (
              <Link
                href="/admin#pending-authorizations"
                title={
                  isEn
                    ? "Tasks awaiting Super Admin approval"
                    : "সুপার এডমিনের অনুমোদনের অপেক্ষায় থাকা কাজ"
                }
                data-testid="super-admin-pending-bell"
                className="hidden items-center gap-1.5 rounded-full border border-amber-300/80 bg-[#E63946] px-3 py-1 text-[11px] font-extrabold text-white shadow-2xs transition hover:brightness-110 sm:inline-flex lg:border-[#E63946]/35 lg:bg-red-50 lg:text-[#C81E2B] lg:hover:bg-red-100"
              >
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75 lg:bg-[#E63946]" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-white lg:bg-[#E63946]" />
                </span>
                <BellRing className="h-3.5 w-3.5 text-amber-200 lg:text-[#E63946]" />
                <span>{isEn ? "Pending:" : "অনুমোদন বাকি:"}</span>
                <span>{fmtNum(badges.pendingCount)}</span>
              </Link>
            )}

            {canMembership && (badges.pendingMembershipCount ?? 0) > 0 && (
              <Link
                href="/admin/membership?status=pending"
                title={
                  isEn ? "New membership applications" : "নতুন সদস্যপদ আবেদন"
                }
                className="hidden items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#004D38] transition hover:bg-emerald-100 sm:inline-flex"
              >
                <UserPlus className="h-3 w-3 text-[#006A4E]" />
                <span>{isEn ? "Apps:" : "আবেদন:"}</span>
                <span>{fmtNum(badges.pendingMembershipCount ?? 0)}</span>
              </Link>
            )}

            {canMessages && badges.unreadMessagesCount > 0 && (
              <Link
                href="/admin/messages"
                title={isEn ? "Unread citizen messages" : "অপঠিত নাগরিক বার্তা"}
                className="hidden items-center gap-1 rounded-full border border-[#E63946]/25 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-[#C81E2B] transition hover:bg-red-100 sm:inline-flex"
              >
                <Mail className="h-3 w-3" />
                <span>{fmtNum(badges.unreadMessagesCount)}</span>
              </Link>
            )}

            <Link
              href="/"
              target="_blank"
              title={isEn ? "View Live Site" : "মূল ওয়েবসাইট দেখুন"}
              className="hidden items-center gap-1 rounded-full border border-white/25 bg-white/12 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/20 sm:inline-flex lg:border-[#DBE7E1] lg:bg-white lg:text-[#004D38] lg:hover:border-[#006A4E]"
            >
              <Globe className="h-3.5 w-3.5 text-amber-200 lg:text-[#006A4E]" />
              <span>{isEn ? "Site" : "সাইট"}</span>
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
              title={
                isEn
                  ? `${profile.full_name} (${displayDesignation}) — Profile & Security`
                  : `${profile.full_name} (${displayDesignation}) — প্রোফাইল ছবি ও নিরাপত্তা`
              }
              aria-label={
                isEn
                  ? `${profile.full_name} profile & account`
                  : `${profile.full_name} প্রোফাইল ও অ্যাকাউন্ট`
              }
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

      {/* Mandatory First-Time Email Add & Verification Popup */}
      {!emailVerifiedLocal && (
        <MandatoryEmailVerifyModal
          profile={profile}
          initialMailConfigured={emailDeliveryConfigured}
          onVerified={() => setEmailVerifiedLocal(true)}
        />
      )}

      {/* Idle Session Auto-Lock Warning Modal */}
      {idleWarningSeconds !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-amber-400/50 bg-[#081914] p-6 text-white shadow-2xl">
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">
                  {isEn
                    ? "Session Expiring Due to Inactivity"
                    : "নিষ্ক্রিয়তার কারণে সেশন বন্ধ হচ্ছে"}
                </h3>
                <p className="font-mono text-xs font-bold text-amber-300">
                  {isEn
                    ? `Auto-lock in ${idleWarningSeconds}s`
                    : `${fmtNum(idleWarningSeconds)} সেকেন্ড পর অটো-লক হবে`}
                </p>
              </div>
            </div>
            <p className="mb-5 text-xs leading-relaxed text-slate-300">
              {isEn
                ? "For account security, admin sessions automatically sign out after 30 minutes of inactivity."
                : "নিরাপত্তার জন্য ৩০ মিনিট নিষ্ক্রিয় থাকলে এডমিন সেশন স্বয়ংক্রিয়ভাবে বন্ধ হয়ে যায়। কাজ চালিয়ে যেতে নিচের বাটনে ক্লিক করুন।"}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void extendActiveSession()}
                className="flex-1 rounded-xl bg-gradient-to-r from-[#10B981] to-[#06B6D4] px-4 py-2.5 text-xs font-extrabold text-[#031711] hover:brightness-110"
              >
                {isEn ? "Continue Session" : "সেশন চালু রাখুন"}
              </button>
              <button
                type="button"
                onClick={() => void triggerIdleLockout()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-400/35 bg-red-500/15 px-4 py-2.5 text-xs font-bold text-red-200 hover:bg-red-500/25"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{isEn ? "Log Out Now" : "লগআউট করুন"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightweight Mobile Bottom Smart App Bar */}
      <nav
        aria-label={
          isEn ? "Mobile quick navigation" : "মোবাইল দ্রুত নেভিগেশন"
        }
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
                    {fmtNum(badgeCount)}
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
          <span>{isEn ? "All Menu" : "সব মেনু"}</span>
        </button>
      </nav>
    </div>
  );
}
