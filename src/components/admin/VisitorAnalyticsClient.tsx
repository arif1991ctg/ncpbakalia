"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Bot,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  HelpCircle,
  Laptop,
  Link2,
  MapPin,
  Monitor,
  RefreshCw,
  Search,
  Share2,
  Smartphone,
  Tablet,
  Users,
  X,
} from "lucide-react";
import type {
  AnalyticsBreakdownItem,
  TopPageDetail,
  VisitorAnalyticsData,
  VisitorSessionRecord,
} from "@/lib/analytics/parse";
import { DEFAULT_SITE_URL } from "@/lib/seo/site";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

type PanelTab = "overview" | "visitors" | "pages" | "breakdown";

interface SourceBadgeMeta {
  shortLabel: string;
  fullLabel: string;
  badgeClass: string;
  barClass: string;
  dotClass: string;
}

const HASH_PALETTE: Array<{ badgeClass: string; barClass: string; dotClass: string }> = [
  {
    badgeClass: "border-violet-200 bg-violet-50 text-violet-800",
    barClass: "bg-violet-600",
    dotClass: "bg-violet-600",
  },
  {
    badgeClass: "border-orange-200 bg-orange-50 text-orange-800",
    barClass: "bg-orange-500",
    dotClass: "bg-orange-500",
  },
  {
    badgeClass: "border-teal-200 bg-teal-50 text-teal-800",
    barClass: "bg-teal-600",
    dotClass: "bg-teal-600",
  },
  {
    badgeClass: "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-800",
    barClass: "bg-fuchsia-600",
    dotClass: "bg-fuchsia-600",
  },
  {
    badgeClass: "border-lime-300 bg-lime-50 text-lime-800",
    barClass: "bg-lime-600",
    dotClass: "bg-lime-600",
  },
  {
    badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
    barClass: "bg-rose-500",
    dotClass: "bg-rose-500",
  },
];

function hashIndex(input: string, len: number): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h % len;
}

function getSourceBadgeMeta(rawSource?: string | null): SourceBadgeMeta {
  const full = (rawSource || "Direct (সরাসরি)").trim();
  const low = full.toLowerCase();

  if (low.includes("messenger")) {
    return {
      shortLabel: "Messenger",
      fullLabel: full,
      badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-700",
      barClass: "bg-indigo-600",
      dotClass: "bg-indigo-600",
    };
  }
  if (low.startsWith("facebook") || low === "fb") {
    const suffix = full.match(/\(([^)]+)\)/)?.[1];
    const shortLabel =
      suffix?.toLowerCase() === "app"
        ? "FB App"
        : suffix
          ? `FB • ${suffix}`
          : "FB";
    return {
      shortLabel,
      fullLabel: full,
      badgeClass: "border-blue-200 bg-blue-50 text-blue-700",
      barClass: "bg-blue-600",
      dotClass: "bg-blue-600",
    };
  }
  if (low.startsWith("whatsapp") || low === "wa") {
    const suffix = full.match(/\(([^)]+)\)/)?.[1];
    const shortLabel =
      suffix?.toLowerCase() === "app"
        ? "WA App"
        : suffix
          ? `WA • ${suffix}`
          : "WA";
    return {
      shortLabel,
      fullLabel: full,
      badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
      barClass: "bg-emerald-600",
      dotClass: "bg-emerald-600",
    };
  }
  if (low.includes("google")) {
    const suffix = full.match(/\(([^)]+)\)/)?.[1];
    return {
      shortLabel: suffix ? `Search • ${suffix}` : "Search",
      fullLabel: full,
      badgeClass: "border-amber-300 bg-amber-50 text-amber-800",
      barClass: "bg-amber-500",
      dotClass: "bg-amber-500",
    };
  }
  if (low.includes("bing")) {
    return {
      shortLabel: "Bing",
      fullLabel: full,
      badgeClass: "border-cyan-200 bg-cyan-50 text-cyan-800",
      barClass: "bg-cyan-600",
      dotClass: "bg-cyan-600",
    };
  }
  if (low.includes("youtube")) {
    return {
      shortLabel: "YT",
      fullLabel: full,
      badgeClass: "border-red-200 bg-red-50 text-red-700",
      barClass: "bg-red-600",
      dotClass: "bg-red-600",
    };
  }
  if (low.includes("instagram")) {
    return {
      shortLabel: low.includes("(app)") ? "IG App" : "IG",
      fullLabel: full,
      badgeClass: "border-pink-200 bg-pink-50 text-pink-700",
      barClass: "bg-pink-600",
      dotClass: "bg-pink-600",
    };
  }
  if (low.includes("telegram")) {
    return {
      shortLabel: "TG",
      fullLabel: full,
      badgeClass: "border-sky-200 bg-sky-50 text-sky-700",
      barClass: "bg-sky-500",
      dotClass: "bg-sky-500",
    };
  }
  if (low.startsWith("x /") || low.includes("twitter")) {
    return {
      shortLabel: "X",
      fullLabel: full,
      badgeClass: "border-slate-300 bg-slate-100 text-slate-900",
      barClass: "bg-slate-800",
      dotClass: "bg-slate-800",
    };
  }
  if (low.startsWith("campaign:")) {
    const tag = full.replace(/^campaign:\s*/i, "").trim();
    return {
      shortLabel: tag || "Campaign",
      fullLabel: full,
      badgeClass: "border-purple-200 bg-purple-50 text-purple-700",
      barClass: "bg-purple-600",
      dotClass: "bg-purple-600",
    };
  }
  if (low.startsWith("internal")) {
    return {
      shortLabel: "সাইট",
      fullLabel: full,
      badgeClass: "border-teal-200 bg-teal-50 text-teal-700",
      barClass: "bg-teal-600",
      dotClass: "bg-teal-600",
    };
  }
  if (low.startsWith("direct")) {
    return {
      shortLabel: "Direct",
      fullLabel: full,
      badgeClass: "border-slate-200 bg-slate-100 text-slate-600",
      barClass: "bg-slate-400",
      dotClass: "bg-slate-400",
    };
  }

  const pick = HASH_PALETTE[hashIndex(low, HASH_PALETTE.length)]!;
  return {
    shortLabel: full.length > 18 ? `${full.slice(0, 16)}…` : full,
    fullLabel: full,
    ...pick,
  };
}

function SourceBadge({
  source,
  compact = false,
}: {
  source?: string | null;
  compact?: boolean;
}) {
  const meta = getSourceBadgeMeta(source);
  return (
    <span
      title={meta.fullLabel}
      className={`inline-flex max-w-[160px] shrink-0 items-center gap-1 rounded-full border font-extrabold leading-none ${
        compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-1 text-[10px]"
      } ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dotClass}`} />
      <span className="truncate">{meta.shortLabel}</span>
    </span>
  );
}

function safeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

function DeviceIcon({ type, className = "h-3.5 w-3.5" }: { type: string; className?: string }) {
  if (type === "mobile") return <Smartphone className={className} />;
  if (type === "tablet") return <Tablet className={className} />;
  if (type === "bot") return <Bot className={className} />;
  return <Monitor className={className} />;
}

function shortDateBn(dateKey: string): string {
  const parts = dateKey.split("-");
  if (parts.length !== 3) return dateKey;
  return `${toBengaliDigits(Number(parts[2]))}/${toBengaliDigits(Number(parts[1]))}`;
}

function getEntryPage(session: VisitorSessionRecord): { path: string; title: string } {
  if (session.pages_visited.length > 0) {
    const sorted = [...session.pages_visited].sort((a, b) =>
      a.first_at.localeCompare(b.first_at)
    );
    const first = sorted[0]!;
    return { path: first.path, title: first.title || first.path };
  }
  return {
    path: session.last_page_path || "/",
    title: session.last_page_title || session.last_page_path || "/",
  };
}

const UTM_PRESETS = [
  { id: "fb_post", label: "FB পোস্ট", param: "utm_source=fb_post" },
  { id: "facebook", label: "Facebook", param: "utm_source=facebook" },
  { id: "wa_group", label: "WA গ্রুপ", param: "utm_source=wa_group" },
  { id: "fb_messenger", label: "Messenger", param: "utm_source=fb_messenger" },
  { id: "poster_qr", label: "পোস্টার QR", param: "ref=poster_qr" },
  { id: "yt", label: "YouTube", param: "utm_source=youtube" },
] as const;

export function VisitorAnalyticsClient({ data }: { data: VisitorAnalyticsData }) {
  const router = useRouter();
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? String(n) : toBengaliDigits(n));
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<PanelTab>("overview");
  const [showRules, setShowRules] = useState(false);
  const [showLinkBuilder, setShowLinkBuilder] = useState(false);

  // Filters
  const [dateFilter, setDateFilter] = useState<"today" | "7d" | "all">("all");
  const [trafficFilter, setTrafficFilter] = useState<"human" | "bot" | "all">("human");
  const [deviceFilter, setDeviceFilter] = useState<string>("all");
  const [browserFilter, setBrowserFilter] = useState<string>("all");
  const [locationFilter, setLocationFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [selectedSession, setSelectedSession] = useState<VisitorSessionRecord | null>(null);
  const [selectedPage, setSelectedPage] = useState<TopPageDetail | null>(null);
  const [copiedIp, setCopiedIp] = useState<string | null>(null);

  // UTM link builder state
  const [utmPath, setUtmPath] = useState("/");
  const [utmPreset, setUtmPreset] = useState<string>("fb_post");
  const [utmCampaign, setUtmCampaign] = useState("");
  const [copiedUtm, setCopiedUtm] = useState(false);

  useEffect(() => {
    if (!selectedSession && !selectedPage && !showRules && !showLinkBuilder) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedSession(null);
        setSelectedPage(null);
        setShowRules(false);
        setShowLinkBuilder(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedSession, selectedPage, showRules, showLinkBuilder]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    router.refresh();
    window.setTimeout(() => setRefreshing(false), 650);
  };

  const handleCopyIp = async (ip: string) => {
    try {
      await navigator.clipboard.writeText(ip);
      setCopiedIp(ip);
      window.setTimeout(() => setCopiedIp(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const builtUtmUrl = useMemo(() => {
    const origin = DEFAULT_SITE_URL;
    const rawPath = utmPath.trim() || "/";
    const cleanPath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const presetObj = UTM_PRESETS.find((p) => p.id === utmPreset) ?? UTM_PRESETS[0];
    const parts: string[] = [presetObj.param];
    const camp = utmCampaign.trim().replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 32);
    if (camp && presetObj.param.startsWith("utm_source=")) {
      parts.push(`utm_campaign=${camp}`);
    }
    const sep = cleanPath.includes("?") ? "&" : "?";
    return `${origin}${cleanPath}${sep}${parts.join("&")}`;
  }, [utmPath, utmPreset, utmCampaign]);

  const handleCopyUtm = async () => {
    try {
      await navigator.clipboard.writeText(builtUtmUrl);
      setCopiedUtm(true);
      window.setTimeout(() => setCopiedUtm(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const applyFilterAndOpenVisitors = (
    kind: "device" | "browser" | "location" | "source" | "search",
    val: string
  ) => {
    if (kind === "device") setDeviceFilter(val);
    if (kind === "browser") setBrowserFilter(val);
    if (kind === "location") setLocationFilter(val);
    if (kind === "source") setSourceFilter(val);
    if (kind === "search") setSearchQuery(val === "all" ? "" : val);
    setActiveTab("visitors");
  };

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const recent7Keys = new Set(data.dailyTrend.slice(-7).map((d) => d.date));

    return data.sessions.filter((s) => {
      if (trafficFilter === "human" && s.is_bot) return false;
      if (trafficFilter === "bot" && !s.is_bot) return false;
      if (dateFilter === "today" && s.date_key !== data.todayDateKey) return false;
      if (dateFilter === "7d" && !recent7Keys.has(s.date_key)) return false;
      if (deviceFilter !== "all" && s.device_type !== deviceFilter) return false;
      if (browserFilter !== "all" && s.browser !== browserFilter) return false;
      if (locationFilter !== "all" && s.location_label !== locationFilter) return false;
      if (sourceFilter !== "all" && s.referrer_source !== sourceFilter) return false;

      if (q) {
        const hay = [
          s.ip_address,
          s.location_label,
          s.country,
          s.city ?? "",
          s.device_label,
          s.os,
          s.browser,
          s.referrer_source,
          getSourceBadgeMeta(s.referrer_source).shortLabel,
          s.referrer_url ?? "",
          s.last_page_path,
          s.last_page_title,
          ...s.pages_visited.map((p) => `${p.path} ${p.title}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    data.sessions,
    data.dailyTrend,
    data.todayDateKey,
    dateFilter,
    trafficFilter,
    deviceFilter,
    browserFilter,
    locationFilter,
    sourceFilter,
    searchQuery,
  ]);

  const maxDailyViews = useMemo(
    () => Math.max(1, ...data.dailyTrend.map((d) => d.views)),
    [data.dailyTrend]
  );

  const pageVisitors = useMemo(() => {
    if (!selectedPage) return [];
    return data.sessions.filter((s) =>
      s.pages_visited.some((p) => p.path === selectedPage.page_path)
    );
  }, [data.sessions, selectedPage]);

  const hasFilters =
    deviceFilter !== "all" ||
    browserFilter !== "all" ||
    locationFilter !== "all" ||
    sourceFilter !== "all" ||
    Boolean(searchQuery.trim()) ||
    dateFilter !== "all" ||
    trafficFilter !== "human";

  const clearFilters = () => {
    setDateFilter("all");
    setTrafficFilter("human");
    setDeviceFilter("all");
    setBrowserFilter("all");
    setLocationFilter("all");
    setSourceFilter("all");
    setSearchQuery("");
  };

  const renderCompactBreakdown = (
    title: string,
    icon: React.ReactNode,
    items: AnalyticsBreakdownItem[],
    kind: "device" | "browser" | "location" | "source" | "search",
    limit: number
  ) => {
    const sliced = items.slice(0, limit);
    const total = items.reduce((sum, i) => sum + i.sessions, 0) || 1;
    const isSource = kind === "source";
    return (
      <div className="rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-[#003B2A]">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#006A4E]/10 text-[#006A4E]">
            {icon}
          </span>
          <span>{title}</span>
        </div>

        {sliced.length === 0 ? (
          <div className="py-3 text-center text-[11px] text-slate-400">ডেটা নেই</div>
        ) : (
          <div className="space-y-1.5">
            {sliced.map((item) => {
              const pct = Math.max(5, Math.round((item.sessions / total) * 100));
              const meta = isSource ? getSourceBadgeMeta(item.label) : null;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => applyFilterAndOpenVisitors(kind, item.key)}
                  className="block w-full rounded-lg px-1.5 py-1 text-left transition hover:bg-[#F4F8F6]"
                >
                  <div className="mb-0.5 flex items-center justify-between gap-2 text-[11px]">
                    {meta ? (
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`} />
                        <span className="truncate font-bold text-[#0D1B16]">
                          {meta.shortLabel}
                        </span>
                      </span>
                    ) : (
                      <span className="truncate font-semibold text-[#0D1B16]">
                        {item.label}
                      </span>
                    )}
                    <span className="shrink-0 font-bold text-slate-500 tabular-nums">
                      {toBengaliDigits(item.sessions)} ({toBengaliDigits(pct)}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${meta ? meta.barClass : "bg-[#006A4E]"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#004D38] text-white shadow-xs">
            <Activity className="h-4 w-4" />
          </span>
          <h2 className="truncate text-base font-extrabold text-[#0D1B16] sm:text-lg">
            {isEn ? "Visitor Analytics" : "ভিজিটর ও অ্যানালিটিক্স"}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowLinkBuilder(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {isEn ? "Track Link" : "ট্র্যাক লিংক"}
            </span>
            <span className="sm:hidden">{isEn ? "Link" : "লিংক"}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#DBE7E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#004D38] hover:border-[#006A4E]"
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#006A4E]" />
            <span>{isEn ? "Rules" : "নিয়ম"}</span>
          </button>
          <button
            type="button"
            onClick={handleManualRefresh}
            className="inline-flex items-center gap-1 rounded-xl bg-[#006A4E] px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-[#004D38]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{isEn ? "Refresh" : "রিফ্রেশ"}</span>
          </button>
        </div>
      </div>

      {/* Ultra-Compact KPI Strip */}
      <div className="grid grid-cols-3 gap-2 sm:gap-2.5 lg:grid-cols-6">
        {[
          { label: isEn ? "Today Views" : "আজ ভিউ", value: fmt(data.totals.todayViews), icon: Eye, tone: "text-[#006A4E] bg-[#006A4E]/10" },
          { label: isEn ? "Today Unique" : "আজ ইউনিক", value: fmt(data.totals.todayUniqueVisitors), icon: Users, tone: "text-blue-700 bg-blue-50" },
          { label: isEn ? "Refresh Hits" : "রিফ্রেশ হিট", value: fmt(data.totals.todayRefreshHits), icon: RefreshCw, tone: "text-amber-700 bg-amber-50" },
          { label: isEn ? "All Views" : "মোট ভিউ", value: fmt(data.totals.allTimeViews), icon: Activity, tone: "text-emerald-700 bg-emerald-50" },
          { label: isEn ? "Mobile" : "মোবাইল", value: `${fmt(data.totals.mobileSharePct)}%`, icon: Smartphone, tone: "text-purple-700 bg-purple-50" },
          { label: isEn ? "Today Bots" : "আজ বট", value: fmt(data.totals.todayBotHits), icon: Bot, tone: "text-[#C81E2B] bg-red-50" },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="flex items-center gap-2 rounded-xl border border-[#DBE7E1] bg-white px-2.5 py-2 shadow-2xs sm:gap-2.5 sm:px-3 sm:py-2.5"
            >
              <span className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:flex ${kpi.tone}`}>
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-base font-extrabold leading-tight text-[#0D1B16] tabular-nums sm:text-lg">
                  {kpi.value}
                </div>
                <div className="truncate text-[10px] font-semibold text-slate-500 sm:text-[11px]">
                  {kpi.label}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Smart Tab Switcher */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-xl border border-[#DBE7E1] bg-white p-1 shadow-2xs">
        {(
          [
            { id: "overview", label: isEn ? "Overview" : "এক নজরে" },
            {
              id: "visitors",
              label: isEn
                ? `Visitors (${fmt(filteredSessions.length)})`
                : `ভিজিটর (${fmt(filteredSessions.length)})`,
            },
            {
              id: "pages",
              label: isEn
                ? `Pages (${fmt(data.topPages.length)})`
                : `পেজ (${fmt(data.topPages.length)})`,
            },
            { id: "breakdown", label: isEn ? "Breakdown" : "ব্রেকডাউন" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              activeTab === tab.id
                ? "bg-[#004D38] text-white shadow-2xs"
                : "text-slate-600 hover:bg-[#F4F8F6] hover:text-[#004D38]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ONE-GLANCE OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-3.5">
          {/* Compact Trend + Top 5 Pages Side-by-Side */}
          <div className="grid gap-3.5 lg:grid-cols-12">
            {/* 14-Day Trend */}
            <div className="rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs lg:col-span-7">
              <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-extrabold text-[#003B2A]">১৪ দিনের ট্রাফিক</span>
                <div className="flex items-center gap-2.5 text-[10px] font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-xs bg-emerald-200" /> ভিউ
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-xs bg-[#006A4E]" /> ইউনিক
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-14 items-end gap-1 pt-1">
                {data.dailyTrend.map((day) => {
                  const totalPct = day.views > 0 ? Math.max(10, Math.round((day.views / maxDailyViews) * 100)) : 3;
                  const uniqPct = day.unique_visitors > 0 ? Math.max(8, Math.round((day.unique_visitors / maxDailyViews) * 100)) : 0;
                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.views} ভিউ • ${day.unique_visitors} ইউনিক • ${day.refresh_hits} রিফ্রেশ`}
                      className="flex flex-col items-center gap-0.5"
                    >
                      <div className="relative flex h-20 w-full items-end overflow-hidden rounded-t bg-slate-100">
                        <div className="w-full rounded-t bg-emerald-200" style={{ height: `${totalPct}%` }} />
                        {uniqPct > 0 && (
                          <div
                            className="absolute inset-x-0 bottom-0 rounded-t bg-[#006A4E]"
                            style={{ height: `${Math.min(uniqPct, totalPct)}%` }}
                          />
                        )}
                      </div>
                      <span className="text-[8px] font-semibold text-slate-400 sm:text-[9px]">
                        {shortDateBn(day.date)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Top 5 Pages */}
            <div className="rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs lg:col-span-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-[#003B2A]">শীর্ষ পেজসমূহ</span>
                {data.topPages.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("pages")}
                    className="text-[10px] font-bold text-[#006A4E] hover:underline"
                  >
                    সব দেখুন →
                  </button>
                )}
              </div>

              {data.topPages.length === 0 ? (
                <div className="py-6 text-center text-[11px] text-slate-400">ডেটা নেই</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.topPages.slice(0, 5).map((p, i) => (
                    <button
                      key={p.page_path}
                      type="button"
                      onClick={() => setSelectedPage(p)}
                      className="flex w-full items-center justify-between gap-2 py-1.5 text-left transition hover:bg-[#F4F8F6]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#006A4E]/10 text-[10px] font-extrabold text-[#004D38]">
                          {toBengaliDigits(i + 1)}
                        </span>
                        <span className="truncate text-[11px] font-semibold text-[#0D1B16]">
                          {p.title}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#006A4E]/10 px-2 py-0.5 text-[10px] font-bold text-[#004D38] tabular-nums">
                        {toBengaliDigits(p.total_views)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Compact 4-Column Breakdown Snapshot */}
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {renderCompactBreakdown("উৎস (Source)", <Share2 className="h-3.5 w-3.5" />, data.referrers, "source", 5)}
            {renderCompactBreakdown("ডিভাইস", <Smartphone className="h-3.5 w-3.5" />, data.devices, "device", 4)}
            {renderCompactBreakdown("ব্রাউজার", <Globe className="h-3.5 w-3.5" />, data.browsers, "browser", 4)}
            {renderCompactBreakdown("লোকেশন", <MapPin className="h-3.5 w-3.5" />, data.locations, "location", 4)}
          </div>

          {/* Live Feed: Who (IP) came from WHICH Source on WHICH Link */}
          <div className="rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-[#003B2A]">
                সাম্প্রতিক ভিজিটর • উৎস ও লিংক
              </span>
              <button
                type="button"
                onClick={() => setActiveTab("visitors")}
                className="text-[10px] font-bold text-[#006A4E] hover:underline"
              >
                সম্পূর্ণ তালিকা →
              </button>
            </div>
            {filteredSessions.length === 0 ? (
              <div className="py-4 text-center text-[11px] text-slate-400">
                নতুন ভিজিটর এলেই এখানে IP, রঙিন উৎস ব্যাজ ও দেখা লিংক দেখা যাবে।
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredSessions.slice(0, 6).map((s) => {
                  const entry = getEntryPage(s);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSession(s)}
                      className="flex w-full flex-col gap-1.5 py-2.5 text-left text-[11px] transition hover:bg-[#F4F8F6] sm:flex-row sm:items-center sm:justify-between sm:rounded-lg sm:px-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#006A4E]/10 text-[#006A4E]">
                          <DeviceIcon type={s.device_type} />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[11px] font-extrabold text-[#004D38]">
                              {s.ip_address}
                            </span>
                            <SourceBadge source={s.referrer_source} compact />
                            <span className="inline-flex min-w-0 items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                              <ArrowRight className="h-2.5 w-2.5 shrink-0 text-[#006A4E]" />
                              <span className="max-w-[160px] truncate">{entry.path}</span>
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-slate-500">
                            {s.device_label} • {s.browser} • {s.location_label}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 pl-9 sm:pl-0">
                        <span className="rounded-full bg-[#006A4E]/10 px-2 py-0.5 text-[10px] font-bold text-[#004D38]">
                          {toBengaliDigits(s.total_hits)} হিট
                        </span>
                        {s.refresh_count > 0 && (
                          <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            ↻{toBengaliDigits(s.refresh_count)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: FULL VISITORS LIST */}
      {activeTab === "visitors" && (
        <div className="rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs sm:p-4">
          {/* Row 1: Date, traffic & search */}
          <div className="mb-2.5 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "today", label: "আজ" },
                  { id: "7d", label: "৭ দিন" },
                  { id: "all", label: "সব" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDateFilter(t.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    dateFilter === t.id
                      ? "bg-[#006A4E] text-white"
                      : "border border-[#DBE7E1] bg-[#F4F8F6] text-slate-700"
                  }`}
                >
                  {t.label}
                </button>
              ))}
              {(
                [
                  { id: "human", label: "মানুষ" },
                  { id: "bot", label: "বট" },
                  { id: "all", label: "সব ট্রাফিক" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTrafficFilter(t.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    trafficFilter === t.id
                      ? "bg-[#004D38] text-white"
                      : "border border-[#DBE7E1] bg-white text-slate-600"
                  }`}
                >
                  {t.label}
                </button>
              ))}
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold text-[#C81E2B]"
                >
                  রিসেট ×
                </button>
              )}
            </div>

            <div className="relative w-full lg:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="IP, FB, Search, লিংক, শহর..."
                className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] py-1.5 pl-8 pr-3 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
              />
            </div>
          </div>

          {/* Row 2: One-Tap Colorful Source Filter Chips */}
          {data.referrers.length > 0 && (
            <div className="no-scrollbar mb-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setSourceFilter("all")}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-extrabold transition ${
                  sourceFilter === "all"
                    ? "border-[#004D38] bg-[#004D38] text-white"
                    : "border-[#DBE7E1] bg-white text-slate-600 hover:border-[#006A4E]"
                }`}
              >
                সব উৎস
              </button>
              {data.referrers.slice(0, 10).map((r) => {
                const meta = getSourceBadgeMeta(r.label);
                const active = sourceFilter === r.key;
                return (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => setSourceFilter(active ? "all" : r.key)}
                    title={meta.fullLabel}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-extrabold transition ${
                      active
                        ? "border-[#0D1B16] bg-[#0D1B16] text-white"
                        : `${meta.badgeClass} hover:opacity-85`
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${active ? "bg-white" : meta.dotClass}`}
                    />
                    <span>{meta.shortLabel}</span>
                    <span className="opacity-70 tabular-nums">
                      ({toBengaliDigits(r.sessions)})
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredSessions.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">কোনো ভিজিটর সেশন পাওয়া যায়নি।</div>
          ) : (
            <>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500">
                      <th className="py-2 pr-3">IP ও ডিভাইস</th>
                      <th className="px-2 py-2">উৎস ও লিংক</th>
                      <th className="px-2 py-2">লোকেশন</th>
                      <th className="px-2 py-2 text-center">হিট</th>
                      <th className="py-2 pl-2 text-right">সময়</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSessions.map((s) => {
                      const entry = getEntryPage(s);
                      const movedPage = s.last_page_path && s.last_page_path !== entry.path;
                      return (
                        <tr
                          key={s.id}
                          onClick={() => setSelectedSession(s)}
                          className="cursor-pointer transition hover:bg-[#F4F8F6]"
                        >
                          <td className="py-2.5 pr-3">
                            <div className="flex items-center gap-2">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#006A4E]/10 text-[#006A4E]">
                                <DeviceIcon type={s.device_type} />
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-[11px] font-extrabold text-[#004D38]">
                                    {s.ip_address}
                                  </span>
                                  {s.is_bot && (
                                    <span className="rounded bg-red-100 px-1 py-0.5 text-[9px] font-bold text-[#C81E2B]">
                                      BOT
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {s.device_label} • {s.browser} • {s.os}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-2 py-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <SourceBadge source={s.referrer_source} />
                              <span
                                title={entry.title}
                                className="inline-flex max-w-[200px] items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700"
                              >
                                <ArrowRight className="h-2.5 w-2.5 shrink-0 text-[#006A4E]" />
                                <span className="truncate">{entry.path}</span>
                              </span>
                            </div>
                            {movedPage && (
                              <div className="mt-0.5 max-w-[260px] truncate text-[10px] text-slate-400">
                                সর্বশেষ: <span className="font-mono">{s.last_page_path}</span>
                              </div>
                            )}
                          </td>
                          <td className="px-2 py-2.5 text-[11px] text-slate-700">
                            {s.location_label}
                          </td>
                          <td className="px-2 py-2.5 text-center">
                            <span className="rounded-full bg-[#006A4E]/10 px-2 py-0.5 text-[10px] font-bold text-[#004D38]">
                              {toBengaliDigits(s.total_hits)}
                            </span>
                            {s.refresh_count > 0 && (
                              <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                ↻{toBengaliDigits(s.refresh_count)}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pl-2 text-right text-[10px] text-slate-500">
                            {formatBengaliDate(s.last_seen_at, { includeTime: true })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2 lg:hidden">
                {filteredSessions.map((s) => {
                  const entry = getEntryPage(s);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSession(s)}
                      className="block w-full rounded-xl border border-[#DBE7E1] bg-[#FAFDFB] p-3 text-left text-[11px] active:scale-[0.99]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-extrabold text-[#004D38]">
                          {s.ip_address}
                        </span>
                        <span className="shrink-0 rounded-full bg-[#006A4E] px-2 py-0.5 text-[10px] font-bold text-white">
                          {toBengaliDigits(s.total_hits)}
                          {s.refresh_count > 0 ? ` (↻${toBengaliDigits(s.refresh_count)})` : ""}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <SourceBadge source={s.referrer_source} compact />
                        <span className="inline-flex min-w-0 max-w-full items-center gap-0.5 rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200">
                          <ArrowRight className="h-2.5 w-2.5 shrink-0 text-[#006A4E]" />
                          <span className="truncate">{entry.path}</span>
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-slate-500">
                        <span className="truncate">
                          {s.device_label} • {s.browser}
                        </span>
                        <span className="shrink-0">{s.location_label}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: ALL TOP PAGES */}
      {activeTab === "pages" && (
        <div className="rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs sm:p-4">
          {data.topPages.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">কোনো পেজভিউ রেকর্ড নেই।</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.topPages.map((p, idx) => (
                <button
                  key={p.page_path}
                  type="button"
                  onClick={() => setSelectedPage(p)}
                  className="flex w-full flex-col gap-1.5 py-2.5 text-left transition hover:bg-[#F4F8F6] sm:flex-row sm:items-center sm:justify-between sm:rounded-lg sm:px-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#006A4E]/10 text-[11px] font-extrabold text-[#004D38]">
                      {toBengaliDigits(idx + 1)}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[#0D1B16]">{p.title}</div>
                      <div className="truncate font-mono text-[10px] text-slate-400">{p.page_path}</div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 pl-8 text-[10px] sm:pl-0">
                    <span className="rounded-full bg-[#006A4E]/10 px-2 py-0.5 font-bold text-[#004D38]">
                      মোট {toBengaliDigits(p.total_views)}
                    </span>
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 font-bold text-blue-700">
                      ইউনিক {toBengaliDigits(p.unique_views)}
                    </span>
                    {p.refresh_hits > 0 && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-700">
                        ↻ {toBengaliDigits(p.refresh_hits)}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: FULL BREAKDOWN */}
      {activeTab === "breakdown" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {renderCompactBreakdown("ট্রাফিক উৎস", <Share2 className="h-3.5 w-3.5" />, data.referrers, "source", 12)}
          {renderCompactBreakdown("ডিভাইস", <Smartphone className="h-3.5 w-3.5" />, data.devices, "device", 10)}
          {renderCompactBreakdown("ব্রাউজার ও অ্যাপ", <Globe className="h-3.5 w-3.5" />, data.browsers, "browser", 10)}
          {renderCompactBreakdown("অপারেটিং সিস্টেম", <Laptop className="h-3.5 w-3.5" />, data.operatingSystems, "search", 10)}
          {renderCompactBreakdown("লোকেশন", <MapPin className="h-3.5 w-3.5" />, data.locations, "location", 10)}
        </div>
      )}

      {/* Shareable UTM Tracking Link Builder Modal */}
      {showLinkBuilder &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs"
            onClick={() => setShowLinkBuilder(false)}
          >
            <div
              className="w-full max-w-md space-y-3.5 rounded-2xl border border-[#DBE7E1] bg-white p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#003B2A]">
                  <Link2 className="h-4 w-4 text-blue-600" />
                  <span>ট্র্যাকিং শেয়ার লিংক তৈরি করুন</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowLinkBuilder(false)}
                  aria-label="বন্ধ করুন"
                  className="rounded-lg bg-slate-100 p-1.5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">পেজ পাথ</label>
                  <input
                    type="text"
                    value={utmPath}
                    onChange={(e) => setUtmPath(e.target.value)}
                    placeholder="/ বা /join বা /ward/17"
                    className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3 py-2 font-mono text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block font-bold text-slate-700">উৎস বাছাই করুন</label>
                  <div className="flex flex-wrap gap-1.5">
                    {UTM_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setUtmPreset(p.id)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                          utmPreset === p.id
                            ? "border-[#004D38] bg-[#004D38] text-white"
                            : "border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E]"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    ক্যাম্পেইন নাম (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    value={utmCampaign}
                    onChange={(e) => setUtmCampaign(e.target.value)}
                    placeholder="যেমন: ward17 বা notice1"
                    className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3 py-2 font-mono text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
                  />
                </div>

                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3">
                  <div className="mb-1 text-[10px] font-bold text-blue-700">কপি করার লিংক:</div>
                  <div className="break-all font-mono text-[11px] font-semibold text-slate-800">
                    {builtUtmUrl}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyUtm}
                    className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#006A4E] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#004D38]"
                  >
                    {copiedUtm ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedUtm ? "লিংক কপি হয়েছে!" : "লিংক কপি করুন"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Compact Counting Rules Modal */}
      {showRules &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs"
            onClick={() => setShowRules(false)}
          >
            <div
              className="w-full max-w-md space-y-3 rounded-2xl border border-[#DBE7E1] bg-white p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#003B2A]">গণনার নিয়ম</h3>
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  aria-label="বন্ধ করুন"
                  className="rounded-lg bg-slate-100 p-1.5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2 text-xs leading-relaxed text-slate-600">
                <div className="rounded-xl bg-emerald-50 p-3">
                  <strong className="text-[#004D38]">ইউনিক ভিজিটর:</strong> একই ব্যক্তি বাংলাদেশ সময়ে দিনে যতবারই আসুক <strong>১ জন</strong> হিসেবে গণনা হয়।
                </div>
                <div className="rounded-xl bg-blue-50 p-3">
                  <strong className="text-blue-800">রঙিন উৎস ব্যাজ:</strong> <strong>FB</strong> (নীল), <strong>WA</strong> (সবুজ), <strong>Search</strong> (হলুদ/কমলা), <strong>Messenger</strong> (বেগুনি-নীল), <strong>Campaign</strong> (বেগুনি) ও <strong>Direct</strong> (ধূসর)।
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <strong className="text-amber-800">কোটা সুরক্ষা (রিফ্রেশ):</strong> একই পেজে <strong>{toBengaliDigits(data.refreshWindowMinutes)} মিনিটের মধ্যে</strong> বারবার রিলোড করলে ব্রাউজার ও সার্ভারেই থামিয়ে দেওয়া হয়—ফলে Firestore কোটা প্রায় <strong>৯৯% বাঁচে</strong>।
                </div>
                <div className="rounded-xl bg-slate-100 p-3">
                  <strong className="text-slate-800">বট ও রেট-লিমিট:</strong> Googlebot, Facebook/WhatsApp ক্রলার ও অতিরিক্ত রিকোয়েস্ট (মিনিটে ১৫+ প্রতি IP) Firestore-এ লেখা ছাড়াই বাদ দেওয়া হয়।
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Full Visitor Session Details Modal */}
      {selectedSession &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-2.5 backdrop-blur-xs sm:p-5"
            onClick={() => setSelectedSession(null)}
          >
            <div
              className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-[#003325] to-[#005941] px-4 py-3.5 text-white sm:px-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-200">
                    <DeviceIcon type={selectedSession.device_type} className="h-3.5 w-3.5" />
                    <span>{selectedSession.device_label}</span>
                    <SourceBadge source={selectedSession.referrer_source} compact />
                    {selectedSession.is_bot && (
                      <span className="rounded bg-[#E63946] px-1.5 py-0.5 text-[9px] text-white">
                        BOT
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-sm font-extrabold sm:text-base">
                    {selectedSession.location_label} • {selectedSession.browser}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSession(null)}
                  aria-label="বন্ধ করুন"
                  className="shrink-0 rounded-full bg-white/15 p-1.5 hover:bg-[#E63946]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-[#F4F8F6] p-2.5 text-center">
                    <div className="text-base font-extrabold text-[#004D38]">
                      {toBengaliDigits(selectedSession.total_hits)}
                    </div>
                    <div className="text-[10px] font-bold text-slate-500">মোট হিট</div>
                  </div>
                  <div className="rounded-xl bg-blue-50 p-2.5 text-center">
                    <div className="text-base font-extrabold text-blue-800">
                      {toBengaliDigits(selectedSession.unique_pages_count)}
                    </div>
                    <div className="text-[10px] font-bold text-blue-700">ভিন্ন পেজ</div>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-2.5 text-center">
                    <div className="text-base font-extrabold text-amber-800">
                      {toBengaliDigits(selectedSession.refresh_count)}
                    </div>
                    <div className="text-[10px] font-bold text-amber-700">রিফ্রেশ</div>
                  </div>
                </div>

                <div className="grid gap-2.5 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-2.5">
                    <div className="text-[10px] text-slate-400">IP ঠিকানা</div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#004D38]">
                        {selectedSession.ip_address}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyIp(selectedSession.ip_address)}
                        className="inline-flex items-center gap-1 rounded bg-[#006A4E]/10 px-2 py-0.5 text-[10px] font-bold text-[#004D38]"
                      >
                        {copiedIp === selectedSession.ip_address ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        <span>কপি</span>
                      </button>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-2.5">
                    <div className="text-[10px] text-slate-400">OS / স্ক্রিন</div>
                    <div className="mt-0.5 font-bold text-[#0D1B16]">
                      {selectedSession.os}
                      {selectedSession.screen ? ` • ${selectedSession.screen}` : ""}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-2.5">
                    <div className="text-[10px] text-slate-400">উৎস (Referrer)</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <SourceBadge source={selectedSession.referrer_source} />
                      <span className="text-[11px] font-semibold text-slate-600">
                        {selectedSession.referrer_source}
                      </span>
                    </div>
                    {safeExternalUrl(selectedSession.referrer_url) && (
                      <a
                        href={safeExternalUrl(selectedSession.referrer_url)!}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex max-w-full items-center gap-1 break-all font-mono text-[10px] text-blue-600 hover:underline"
                      >
                        <span className="truncate">{selectedSession.referrer_url}</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                      </a>
                    )}
                  </div>
                  <div className="rounded-xl border border-slate-200 p-2.5">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="h-3 w-3" /> শেষ ভিজিট
                    </div>
                    <div className="mt-0.5 font-semibold text-[#0D1B16]">
                      {formatBengaliDate(selectedSession.last_seen_at, { includeTime: true })}
                    </div>
                  </div>
                </div>

                {(selectedSession.timezone || (selectedSession.latitude && selectedSession.longitude)) && (
                  <div className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                    {selectedSession.timezone ? `TZ: ${selectedSession.timezone}` : ""}
                    {selectedSession.latitude && selectedSession.longitude
                      ? ` • ${selectedSession.latitude}, ${selectedSession.longitude}`
                      : ""}
                  </div>
                )}

                <div>
                  <h4 className="mb-2 text-xs font-extrabold text-[#0D1B16]">
                    দেখা পেজসমূহ ({toBengaliDigits(selectedSession.pages_visited.length)})
                  </h4>
                  <div className="space-y-1.5">
                    {[...selectedSession.pages_visited]
                      .sort((a, b) => a.first_at.localeCompare(b.first_at))
                      .map((p, idx) => (
                        <div
                          key={p.path}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#DBE7E1] bg-[#FAFDFB] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-bold text-[#0D1B16]">
                              {idx === 0 && (
                                <SourceBadge source={selectedSession.referrer_source} compact />
                              )}
                              <span className="truncate">{p.title}</span>
                              <a href={p.path} target="_blank" rel="noreferrer" className="text-[#006A4E]">
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                            <div className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                              {p.path}
                              {idx === 0 ? " • প্রবেশ লিংক" : ""}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1 text-[10px]">
                            <span className="rounded-full bg-[#006A4E]/10 px-2 py-0.5 font-bold text-[#004D38]">
                              {toBengaliDigits(p.hits)}
                            </span>
                            {p.refreshes > 0 && (
                              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 font-bold text-amber-800">
                                ↻{toBengaliDigits(p.refreshes)}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                {selectedSession.user_agent && (
                  <div className="rounded-xl bg-slate-50 p-2.5 font-mono text-[10px] break-all text-slate-500">
                    {selectedSession.user_agent}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Top Page Details Modal */}
      {selectedPage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-2.5 backdrop-blur-xs sm:p-5"
            onClick={() => setSelectedPage(null)}
          >
            <div
              className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 bg-[#F4F8F6] px-4 py-3.5 sm:px-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#0D1B16]">
                    <FileText className="h-4 w-4 shrink-0 text-[#006A4E]" />
                    <span className="truncate">{selectedPage.title}</span>
                  </div>
                  <a
                    href={selectedPage.page_path}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-0.5 inline-flex items-center gap-1 break-all font-mono text-[11px] font-semibold text-[#006A4E] hover:underline"
                  >
                    <span>{selectedPage.page_path}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPage(null)}
                  aria-label="বন্ধ করুন"
                  className="shrink-0 rounded-full bg-white p-1.5 text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[#F4F8F6] p-2.5">
                    <div className="text-base font-extrabold text-[#004D38]">
                      {toBengaliDigits(selectedPage.total_views)}
                    </div>
                    <div className="text-[10px] font-bold text-slate-500">মোট</div>
                  </div>
                  <div className="rounded-xl bg-blue-50 p-2.5">
                    <div className="text-base font-extrabold text-blue-800">
                      {toBengaliDigits(selectedPage.unique_views)}
                    </div>
                    <div className="text-[10px] font-bold text-blue-700">ইউনিক</div>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-2.5">
                    <div className="text-base font-extrabold text-amber-800">
                      {toBengaliDigits(selectedPage.refresh_hits)}
                    </div>
                    <div className="text-[10px] font-bold text-amber-700">রিফ্রেশ</div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {pageVisitors.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">বিস্তারিত সেশন ডেটা নেই।</p>
                  ) : (
                    pageVisitors.map((v) => {
                      const hit = v.pages_visited.find((p) => p.path === selectedPage.page_path);
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setSelectedPage(null);
                            setSelectedSession(v);
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#DBE7E1] px-3 py-2 text-left text-xs hover:bg-[#F4F8F6]"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] font-extrabold text-[#004D38]">
                                {v.ip_address}
                              </span>
                              <SourceBadge source={v.referrer_source} compact />
                            </div>
                            <div className="mt-0.5 truncate text-[10px] text-slate-500">
                              {v.device_label} • {v.browser} • {v.location_label}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-[#006A4E]/10 px-2 py-0.5 text-[10px] font-bold text-[#004D38]">
                            {toBengaliDigits(hit?.hits ?? 1)} →
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
