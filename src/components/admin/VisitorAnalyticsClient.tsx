"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Activity,
  Bot,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Info,
  Laptop,
  MapPin,
  Monitor,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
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
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";

function DeviceIcon({ type, className = "h-4 w-4" }: { type: string; className?: string }) {
  switch (type) {
    case "mobile":
      return <Smartphone className={className} />;
    case "tablet":
      return <Tablet className={className} />;
    case "bot":
      return <Bot className={className} />;
    default:
      return <Monitor className={className} />;
  }
}

function shortDateBn(dateKey: string): string {
  const parts = dateKey.split("-");
  if (parts.length !== 3) return dateKey;
  return `${toBengaliDigits(Number(parts[2]))}/${toBengaliDigits(Number(parts[1]))}`;
}

export function VisitorAnalyticsClient({ data }: { data: VisitorAnalyticsData }) {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [dateFilter, setDateFilter] = useState<"today" | "7d" | "all">("all");
  const [trafficFilter, setTrafficFilter] = useState<"human" | "bot" | "all">("human");
  const [deviceFilter, setDeviceFilter] = useState<string>("all");
  const [browserFilter, setBrowserFilter] = useState<string>("all");
  const [locationFilter, setLocationFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showRuleInfo, setShowRuleInfo] = useState(true);

  // Modals
  const [selectedSession, setSelectedSession] = useState<VisitorSessionRecord | null>(null);
  const [selectedPage, setSelectedPage] = useState<TopPageDetail | null>(null);
  const [copiedIp, setCopiedIp] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedSession && !selectedPage) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedSession(null);
        setSelectedPage(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedSession, selectedPage]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    router.refresh();
    window.setTimeout(() => setRefreshing(false), 700);
  };

  const handleCopyIp = async (ip: string) => {
    try {
      await navigator.clipboard.writeText(ip);
      setCopiedIp(ip);
      window.setTimeout(() => setCopiedIp(null), 1800);
    } catch {
      // Clipboard blocked
    }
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

  const hasActiveFilters =
    deviceFilter !== "all" ||
    browserFilter !== "all" ||
    locationFilter !== "all" ||
    Boolean(searchQuery.trim()) ||
    dateFilter !== "all" ||
    trafficFilter !== "human";

  const clearFilters = () => {
    setDateFilter("all");
    setTrafficFilter("human");
    setDeviceFilter("all");
    setBrowserFilter("all");
    setLocationFilter("all");
    setSearchQuery("");
  };

  const renderBreakdownCard = (
    title: string,
    icon: React.ReactNode,
    items: AnalyticsBreakdownItem[],
    activeKey: string,
    onSelect: (key: string) => void,
    emptyText: string
  ) => {
    const total = items.reduce((sum, i) => sum + i.sessions, 0) || 1;
    return (
      <div className="rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0D1B16]">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#006A4E]/10 text-[#006A4E]">
              {icon}
            </span>
            <span>{title}</span>
          </div>
          {activeKey !== "all" && (
            <button
              type="button"
              onClick={() => onSelect("all")}
              className="text-[11px] font-bold text-[#E63946] hover:underline"
            >
              ফিল্টার তুলুন
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-400">{emptyText}</p>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => {
              const pct = Math.max(4, Math.round((item.sessions / total) * 100));
              const isSelected = activeKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelect(isSelected ? "all" : item.key)}
                  className={`block w-full rounded-xl p-2 text-left transition ${
                    isSelected
                      ? "bg-[#006A4E]/10 ring-1 ring-[#006A4E]"
                      : "hover:bg-[#F4F8F6]"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-bold text-[#0D1B16]">
                      {item.label}
                    </span>
                    <span className="shrink-0 font-semibold text-slate-500">
                      {toBengaliDigits(item.sessions)} জন ({toBengaliDigits(pct)}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isSelected ? "bg-[#E63946]" : "bg-[#006A4E]"
                      }`}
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
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#DBE7E1] bg-gradient-to-br from-[#003325] via-[#004D38] to-[#00281d] p-4 text-white shadow-md sm:rounded-3xl sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold text-amber-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>শুধুমাত্র সুপার এডমিন • রিয়েল-টাইম অ্যানালিটিক্স</span>
            </div>
            <h2 className="text-xl font-extrabold sm:text-2xl">
              ভিজিটর ও ট্রাফিক অ্যানালিটিক্স
            </h2>
            <p className="max-w-2xl text-xs text-emerald-100/90 sm:text-sm">
              ডিভাইস, লোকেশন, ব্রাউজার, IP ঠিকানা, শীর্ষ ভিজিটেড পেজ ও রিফ্রেশ হিট — যেকোনো
              সারিতে ক্লিক করলে পূর্ণাঙ্গ বিস্তারিত খুলবে।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRuleInfo((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/20"
            >
              <Info className="h-3.5 w-3.5 text-amber-300" />
              <span>গণনার নিয়ম</span>
            </button>
            <button
              type="button"
              onClick={handleManualRefresh}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#004D38] shadow-sm transition hover:bg-emerald-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>রিফ্রেশ</span>
            </button>
          </div>
        </div>
      </div>

      {/* Refresh Counting Explanation Banner */}
      {showRuleInfo && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-[#0D1B16] sm:text-sm">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-extrabold text-[#004D38]">
              <Info className="h-4 w-4 shrink-0 text-[#006A4E]" />
              <span>একই ব্যক্তি বারবার রিফ্রেশ করলে কীভাবে গণনা হয়?</span>
            </div>
            <button
              type="button"
              onClick={() => setShowRuleInfo(false)}
              aria-label="বন্ধ করুন"
              className="rounded-lg p-1 text-slate-500 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200/80 bg-white p-3">
              <div className="font-bold text-[#006A4E]">১. ইউনিক ভিজিটর (Unique)</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                একজন ব্যক্তি একই দিনে (বাংলাদেশ সময়) যতবারই রিলোড করুক বা একাধিক পেজ দেখুক,{" "}
                <strong className="text-[#0D1B16]">১ জন ইউনিক ভিজিটর</strong> হিসেবে গণনা হয়
                (সুরক্ষিত কুকি + ডিভাইস হ্যাশ দিয়ে)।
              </p>
            </div>
            <div className="rounded-xl border border-amber-200/80 bg-white p-3">
              <div className="font-bold text-amber-700">
                ২. রিফ্রেশ হিট (Refresh Hit)
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                একই ভিজিটর একই পেজে{" "}
                <strong className="text-[#0D1B16]">
                  {toBengaliDigits(data.refreshWindowMinutes)} মিনিটের মধ্যে
                </strong>{" "}
                বারবার রিফ্রেশ করলে ইউনিক বা নিউজ ভিউ বাড়বে না—শুধু{" "}
                <strong>রিফ্রেশ হিট</strong> হিসেবে আলাদা গণনা হবে।
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="font-bold text-slate-700">৩. মোট হিট ও বট ফিল্টার</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                মোট হিট = সব লোড। তবে Googlebot, Facebook বা WhatsApp প্রিভিউ ক্রলারগুলো{" "}
                <strong className="text-[#0D1B16]">বট</strong> হিসেবে আলাদা রাখা হয়।
              </p>
            </div>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {[
          {
            label: "আজকের মোট ভিউ",
            value: toBengaliDigits(data.totals.todayViews),
            sub: "বাংলাদেশ সময় অনুযায়ী",
            icon: Eye,
            accent: "text-[#006A4E] bg-[#006A4E]/10",
          },
          {
            label: "আজকের ইউনিক ভিজিটর",
            value: toBengaliDigits(data.totals.todayUniqueVisitors),
            sub: "একই ব্যক্তি = ১ জন",
            icon: Users,
            accent: "text-blue-700 bg-blue-50",
          },
          {
            label: "আজকের রিফ্রেশ হিট",
            value: toBengaliDigits(data.totals.todayRefreshHits),
            sub: `${toBengaliDigits(data.refreshWindowMinutes)} মি. এর ভেতরে`,
            icon: RefreshCw,
            accent: "text-amber-700 bg-amber-50",
          },
          {
            label: "সর্বমোট পেজভিউ",
            value: toBengaliDigits(data.totals.allTimeViews),
            sub: "সকল সময়ের মোট",
            icon: Activity,
            accent: "text-emerald-700 bg-emerald-50",
          },
          {
            label: "মোবাইল ভিজিটর",
            value: `${toBengaliDigits(data.totals.mobileSharePct)}%`,
            sub: `${toBengaliDigits(data.totals.sampledHumanCount)}টি সেশনে`,
            icon: Smartphone,
            accent: "text-purple-700 bg-purple-50",
          },
          {
            label: "আজকের বট হিট",
            value: toBengaliDigits(data.totals.todayBotHits),
            sub: "আলাদাভাবে চিহ্নিত",
            icon: Bot,
            accent: "text-[#E63946] bg-red-50",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs sm:p-4"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${kpi.accent}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="text-xl font-extrabold text-[#0D1B16] sm:text-2xl">
                {kpi.value}
              </div>
              <div className="mt-0.5 text-[11px] font-bold text-slate-700 sm:text-xs">
                {kpi.label}
              </div>
              <div className="text-[10px] text-slate-400">{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      {/* 14-Day Trend Bar Chart */}
      <div className="rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
              গত ১৪ দিনের ট্রাফিক প্রবণতা
            </h3>
            <p className="text-[11px] text-slate-500">
              সবুজ বার: মোট ভিউ • গাঢ় অংশ: ইউনিক ভিজিটর
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-300" /> মোট ভিউ
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#006A4E]" /> ইউনিক
            </span>
          </div>
        </div>

        <div className="grid grid-cols-14 items-end gap-1 pt-2 sm:gap-2">
          {data.dailyTrend.map((day) => {
            const totalPct = day.views > 0 ? Math.max(8, Math.round((day.views / maxDailyViews) * 100)) : 2;
            const uniqPct = day.unique_visitors > 0 ? Math.max(6, Math.round((day.unique_visitors / maxDailyViews) * 100)) : 0;
            return (
              <div
                key={day.date}
                title={`${day.date}: মোট ${day.views} ভিউ, ${day.unique_visitors} ইউনিক, ${day.refresh_hits} রিফ্রেশ`}
                className="flex flex-col items-center gap-1"
              >
                <span className="hidden text-[9px] font-bold text-slate-500 sm:block">
                  {day.views > 0 ? toBengaliDigits(day.views) : ""}
                </span>
                <div className="relative flex h-24 w-full items-end justify-center overflow-hidden rounded-t-md bg-slate-100 sm:h-28">
                  <div
                    className="w-full rounded-t-md bg-emerald-200 transition-all"
                    style={{ height: `${totalPct}%` }}
                  />
                  {uniqPct > 0 && (
                    <div
                      className="absolute inset-x-0 bottom-0 rounded-t-md bg-[#006A4E]"
                      style={{ height: `${Math.min(uniqPct, totalPct)}%` }}
                    />
                  )}
                </div>
                <span className="text-[9px] font-semibold text-slate-500">
                  {shortDateBn(day.date)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Breakdown Cards (Click to filter sessions) */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {renderBreakdownCard(
          "ডিভাইস",
          <Smartphone className="h-4 w-4" />,
          data.devices,
          deviceFilter,
          setDeviceFilter,
          "এখনো কোনো ডিভাইস ডেটা জমা হয়নি"
        )}
        {renderBreakdownCard(
          "ব্রাউজার ও অ্যাপ",
          <Globe className="h-4 w-4" />,
          data.browsers,
          browserFilter,
          setBrowserFilter,
          "এখনো কোনো ব্রাউজার ডেটা জমা হয়নি"
        )}
        {renderBreakdownCard(
          "লোকেশন (শহর/দেশ)",
          <MapPin className="h-4 w-4" />,
          data.locations,
          locationFilter,
          setLocationFilter,
          "এখনো কোনো লোকেশন ডেটা জমা হয়নি"
        )}
        {renderBreakdownCard(
          "ট্রাফিক উৎস (Referrer)",
          <Share2 className="h-4 w-4" />,
          data.referrers,
          "all",
          (val) => setSearchQuery(val === "all" ? "" : val),
          "এখনো কোনো রেফারার ডেটা জমা হয়নি"
        )}
      </div>

      {/* Top Visited Pages (Click to inspect visitors of that page) */}
      <div className="rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#006A4E]/10 text-[#006A4E]">
              <FileText className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
                সর্বাধিক ভিজিটেড পেজ (Top Visited Pages)
              </h3>
              <p className="text-[11px] text-slate-500">
                কোনো পেজে ক্লিক করলে কারা সেটি ভিজিট করেছে তা দেখতে পাবেন
              </p>
            </div>
          </div>
        </div>

        {data.topPages.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            এখনো কোনো পেজভিউ রেকর্ড হয়নি।
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.topPages.slice(0, 12).map((page, idx) => (
              <button
                key={page.page_path}
                type="button"
                onClick={() => setSelectedPage(page)}
                className="flex w-full flex-col gap-2 py-3 text-left transition hover:bg-[#F4F8F6] sm:flex-row sm:items-center sm:justify-between sm:rounded-xl sm:px-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#006A4E]/10 text-xs font-extrabold text-[#004D38]">
                    {toBengaliDigits(idx + 1)}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#0D1B16] sm:text-sm">
                      {page.title}
                    </div>
                    <div className="truncate font-mono text-[11px] text-slate-500">
                      {page.page_path}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 pl-10 text-[11px] sm:pl-0">
                  <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 font-bold text-[#004D38]">
                    মোট: {toBengaliDigits(page.total_views)}
                  </span>
                  {page.unique_views > 0 && (
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-bold text-blue-700">
                      ইউনিক: {toBengaliDigits(page.unique_views)}
                    </span>
                  )}
                  {page.refresh_hits > 0 && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-bold text-amber-700">
                      রিফ্রেশ: {toBengaliDigits(page.refresh_hits)}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Visitor Sessions Table & Mobile Cards */}
      <div className="rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
                সাম্প্রতিক ভিজিটর সেশন ({toBengaliDigits(filteredSessions.length)})
              </h3>
              <p className="text-[11px] text-slate-500">
                সর্বশেষ {toBengaliDigits(data.totals.sampledSessionsCount)}টি সেশন • যেকোনো
                সারিতে ক্লিক করলে পূর্ণাঙ্গ তথ্য দেখা যাবে
              </p>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-[#C81E2B] hover:bg-red-100"
              >
                সব ফিল্টার রিসেট
              </button>
            )}
          </div>

          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1.5">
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
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    dateFilter === t.id
                      ? "bg-[#006A4E] text-white"
                      : "border border-[#DBE7E1] bg-[#F4F8F6] text-slate-700"
                  }`}
                >
                  {t.label}
                </button>
              ))}

              <span className="mx-1 hidden self-center text-slate-300 sm:inline">|</span>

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
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    trafficFilter === t.id
                      ? "bg-[#004D38] text-white"
                      : "border border-[#DBE7E1] bg-white text-slate-600"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="IP, শহর, ব্রাউজার বা পেজ খুঁজুন..."
                className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] py-2 pl-9 pr-3 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden sm:text-sm"
              />
            </div>
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DBE7E1] bg-[#F4F8F6]/60 px-4 py-10 text-center text-xs text-slate-500">
            কোনো ভিজিটর সেশন পাওয়া যায়নি। এই আপডেট লাইভ হওয়ার পর নতুন ভিজিটর এলেই এখানে
            ডিভাইস, লোকেশন, ব্রাউজার ও IP সহ বিস্তারিত দেখা যাবে।
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500">
                    <th className="py-2.5 pr-3">ডিভাইস ও ব্রাউজার</th>
                    <th className="px-3 py-2.5">লোকেশন</th>
                    <th className="px-3 py-2.5">IP ঠিকানা</th>
                    <th className="px-3 py-2.5">সর্বশেষ পেজ</th>
                    <th className="px-3 py-2.5 text-center">হিট / রিফ্রেশ</th>
                    <th className="py-2.5 pl-3 text-right">সর্বশেষ সময়</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSessions.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => setSelectedSession(s)}
                      className="cursor-pointer transition hover:bg-[#F4F8F6]"
                    >
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#006A4E]/10 text-[#006A4E]">
                            <DeviceIcon type={s.device_type} className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-bold text-[#0D1B16]">
                              <span className="truncate">{s.device_label}</span>
                              {s.is_bot && (
                                <span className="rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-bold text-[#C81E2B]">
                                  BOT
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {s.browser} • {s.os}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-700">
                        <div className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E63946]" />
                          <span>{s.location_label}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] font-semibold text-[#004D38]">
                        {s.ip_address}
                      </td>
                      <td className="max-w-[220px] px-3 py-3">
                        <div className="truncate font-semibold text-[#0D1B16]">
                          {s.last_page_title}
                        </div>
                        <div className="truncate font-mono text-[10px] text-slate-400">
                          {s.last_page_path}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <div className="inline-flex items-center gap-1">
                          <span className="rounded-full bg-[#006A4E]/10 px-2 py-0.5 font-bold text-[#004D38]">
                            {toBengaliDigits(s.total_hits)}
                          </span>
                          {s.refresh_count > 0 && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              ↻{toBengaliDigits(s.refresh_count)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 pl-3 text-right text-[11px] text-slate-500">
                        {formatBengaliDate(s.last_seen_at, { includeTime: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-2.5 lg:hidden">
              {filteredSessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSession(s)}
                  className="block w-full rounded-2xl border border-[#DBE7E1] bg-[#FAFDFB] p-3.5 text-left transition active:scale-[0.99] hover:border-[#006A4E]/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#006A4E]/10 text-[#006A4E]">
                        <DeviceIcon type={s.device_type} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-[#0D1B16]">
                          {s.device_label} • {s.browser}
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          {s.os} • {s.location_label}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#006A4E] px-2 py-0.5 text-[10px] font-bold text-white">
                      {toBengaliDigits(s.total_hits)} হিট
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px]">
                    <span className="font-mono font-semibold text-[#004D38]">
                      IP: {s.ip_address}
                    </span>
                    <span className="text-slate-500">
                      {formatBengaliDate(s.last_seen_at, { includeTime: true })}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-semibold text-slate-700">
                      {s.last_page_path}
                    </span>
                    {s.refresh_count > 0 && (
                      <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        রিফ্রেশ: {toBengaliDigits(s.refresh_count)}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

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
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#003325] to-[#005941] px-4 py-4 text-white sm:px-6">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold">
                      <DeviceIcon type={selectedSession.device_type} className="h-3.5 w-3.5" />
                      {selectedSession.device_label}
                    </span>
                    {selectedSession.is_bot ? (
                      <span className="rounded-full bg-[#E63946] px-2 py-0.5 text-[10px] font-bold">
                        বট / ক্রলার
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-400/25 px-2 py-0.5 text-[10px] font-bold text-emerald-100">
                        মানব ভিজিটর
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-extrabold sm:text-lg">
                    ভিজিটরের পূর্ণাঙ্গ বিবরণ
                  </h3>
                  <p className="text-[11px] text-emerald-100">
                    তারিখ: {selectedSession.date_key} • সেশন আইডি: #{selectedSession.visitor_hash}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSession(null)}
                  aria-label="বন্ধ করুন"
                  className="shrink-0 rounded-full bg-white/15 p-2 text-white hover:bg-[#E63946]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] p-3 text-center">
                    <div className="text-lg font-extrabold text-[#004D38]">
                      {toBengaliDigits(selectedSession.total_hits)}
                    </div>
                    <div className="text-[10px] font-bold text-slate-600">মোট হিট</div>
                  </div>
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-center">
                    <div className="text-lg font-extrabold text-blue-800">
                      {toBengaliDigits(selectedSession.unique_pages_count)}
                    </div>
                    <div className="text-[10px] font-bold text-blue-700">ভিন্ন পেজ</div>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center">
                    <div className="text-lg font-extrabold text-amber-800">
                      {toBengaliDigits(selectedSession.refresh_count)}
                    </div>
                    <div className="text-[10px] font-bold text-amber-700">রিফ্রেশ হিট</div>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="text-[10px] font-bold text-slate-400">IP ঠিকানা</div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-[#004D38]">
                        {selectedSession.ip_address}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyIp(selectedSession.ip_address)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E]/10 px-2 py-1 text-[10px] font-bold text-[#004D38]"
                      >
                        {copiedIp === selectedSession.ip_address ? (
                          <>
                            <Check className="h-3 w-3" /> কপি
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> কপি
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="text-[10px] font-bold text-slate-400">লোকেশন</div>
                    <div className="mt-1 font-bold text-[#0D1B16]">
                      {selectedSession.location_label}
                    </div>
                    {(selectedSession.timezone || (selectedSession.latitude && selectedSession.longitude)) && (
                      <div className="mt-0.5 text-[10px] text-slate-500">
                        {selectedSession.timezone ? `TZ: ${selectedSession.timezone}` : ""}
                        {selectedSession.latitude && selectedSession.longitude
                          ? ` • ${selectedSession.latitude}, ${selectedSession.longitude}`
                          : ""}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400">
                      <Laptop className="h-3 w-3" /> ডিভাইস ও অপারেটিং সিস্টেম
                    </div>
                    <div className="mt-1 font-bold text-[#0D1B16]">
                      {selectedSession.device_label} ({selectedSession.os})
                    </div>
                    {selectedSession.screen && (
                      <div className="mt-0.5 text-[10px] text-slate-500">
                        স্ক্রিন: {selectedSession.screen}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400">
                      <Globe className="h-3 w-3" /> ব্রাউজার ও ট্রাফিক উৎস
                    </div>
                    <div className="mt-1 font-bold text-[#0D1B16]">
                      {selectedSession.browser}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-500">
                      উৎস: {selectedSession.referrer_source}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400">
                      <Clock className="h-3 w-3" /> প্রথম ভিজিট
                    </div>
                    <div className="mt-1 font-semibold text-[#0D1B16]">
                      {formatBengaliDate(selectedSession.first_seen_at, {
                        includeWeekday: true,
                        includeTime: true,
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400">
                      <Clock className="h-3 w-3" /> সর্বশেষ ভিজিট
                    </div>
                    <div className="mt-1 font-semibold text-[#0D1B16]">
                      {formatBengaliDate(selectedSession.last_seen_at, {
                        includeWeekday: true,
                        includeTime: true,
                      })}
                    </div>
                  </div>
                </div>

                {selectedSession.referrer_url && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="text-[10px] font-bold text-slate-400">
                      পূর্ণ রেফারার URL
                    </div>
                    <div className="mt-1 break-all font-mono text-[11px] text-slate-700">
                      {selectedSession.referrer_url}
                    </div>
                  </div>
                )}

                {/* Visited Pages Timeline */}
                <div>
                  <h4 className="mb-2.5 text-xs font-extrabold text-[#0D1B16] sm:text-sm">
                    দেখা পেজসমূহ ({toBengaliDigits(selectedSession.pages_visited.length)})
                  </h4>
                  <div className="space-y-2">
                    {[...selectedSession.pages_visited]
                      .sort((a, b) => b.last_at.localeCompare(a.last_at))
                      .map((p) => (
                        <div
                          key={p.path}
                          className="flex items-start justify-between gap-3 rounded-xl border border-[#DBE7E1] bg-[#FAFDFB] p-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-bold text-[#0D1B16]">
                              <span className="truncate">{p.title}</span>
                              <a
                                href={p.path}
                                target="_blank"
                                rel="noreferrer"
                                className="shrink-0 text-[#006A4E]"
                                aria-label="পেজ খুলুন"
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                            <div className="truncate font-mono text-[10px] text-slate-500">
                              {p.path}
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              সর্বশেষ: {formatBengaliDate(p.last_at, { includeTime: true })}
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <span className="rounded-full bg-[#006A4E]/10 px-2 py-0.5 text-[10px] font-bold text-[#004D38]">
                              {toBengaliDigits(p.hits)} হিট
                            </span>
                            {p.refreshes > 0 && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                ↻ {toBengaliDigits(p.refreshes)} রিফ্রেশ
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Raw User-Agent */}
                {selectedSession.user_agent && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="text-[10px] font-bold text-slate-400">
                      Raw User-Agent
                    </div>
                    <div className="mt-1 break-all font-mono text-[10px] text-slate-600">
                      {selectedSession.user_agent}
                    </div>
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
              className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-[#F4F8F6] px-4 py-4 sm:px-6">
                <div className="min-w-0 space-y-1">
                  <h3 className="break-words text-base font-extrabold text-[#0D1B16] sm:text-lg">
                    {selectedPage.title}
                  </h3>
                  <a
                    href={selectedPage.page_path}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 break-all font-mono text-xs font-semibold text-[#006A4E] hover:underline"
                  >
                    <span>{selectedPage.page_path}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPage(null)}
                  aria-label="বন্ধ করুন"
                  className="shrink-0 rounded-full bg-white p-2 text-slate-600 shadow-xs hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] p-3 text-center">
                    <div className="text-lg font-extrabold text-[#004D38]">
                      {toBengaliDigits(selectedPage.total_views)}
                    </div>
                    <div className="text-[10px] font-bold text-slate-600">মোট ভিউ</div>
                  </div>
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-center">
                    <div className="text-lg font-extrabold text-blue-800">
                      {toBengaliDigits(selectedPage.unique_views)}
                    </div>
                    <div className="text-[10px] font-bold text-blue-700">ইউনিক</div>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center">
                    <div className="text-lg font-extrabold text-amber-800">
                      {toBengaliDigits(selectedPage.refresh_hits)}
                    </div>
                    <div className="text-[10px] font-bold text-amber-700">রিফ্রেশ হিট</div>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-extrabold text-[#0D1B16] sm:text-sm">
                    যারা এই পেজটি ভিজিট করেছেন ({toBengaliDigits(pageVisitors.length)})
                  </h4>
                  {pageVisitors.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      সাম্প্রতিক সেশনগুলোতে এই পেজের বিস্তারিত রেকর্ড এখনো জমা হয়নি।
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {pageVisitors.map((v) => {
                        const hitInfo = v.pages_visited.find(
                          (p) => p.path === selectedPage.page_path
                        );
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              setSelectedPage(null);
                              setSelectedSession(v);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#DBE7E1] bg-white p-3 text-left text-xs transition hover:border-[#006A4E] hover:bg-[#F4F8F6]"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-bold text-[#0D1B16]">
                                {v.device_label} • {v.browser}
                              </div>
                              <div className="truncate text-[11px] text-slate-500">
                                {v.location_label} • IP: {v.ip_address}
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 text-[10px] font-bold text-[#004D38]">
                              {toBengaliDigits(hitInfo?.hits ?? 1)} হিট →
                            </span>
                          </button>
                        );
                      })}
                    </div>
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
