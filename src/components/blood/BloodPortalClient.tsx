"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Droplets,
  HeartHandshake,
  Loader2,
  MapPin,
  PhoneCall,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";
import {
  BLOOD_COMPATIBILITY,
  BLOOD_GROUPS,
  BLOOD_GROUP_OPTIONS,
  BLOOD_REQUEST_STATUS_META,
  BLOOD_REQUEST_URGENCY_META,
  CHATTOGRAM_BLOOD_BANKS,
  VALID_BLOOD_WARDS,
} from "@/lib/blood/constants";
import { getWardLabelBn, MEMBERSHIP_WARD_OPTIONS } from "@/lib/membership/validation";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import type {
  BloodGroup,
  BloodRequestUrgency,
  MembershipWard,
  PublicBloodSummary,
} from "@/types/database";

type PortalTab = "request" | "donate" | "banks";

const INPUT_CLASS =
  "w-full rounded-xl border border-[#D7E4DE] bg-white px-3.5 py-2.5 text-sm text-[#0D1B16] transition placeholder:text-slate-400 focus:border-[#05513A] focus:outline-hidden focus:ring-2 focus:ring-[#05513A]/10";

interface TrackedRequestResult {
  tracking_id: string;
  blood_group: string;
  bags_needed: number;
  hospital_name: string;
  status: string;
  status_label_bn: string;
  status_description_bn: string;
  coordinator_note: string | null;
  updated_at: string;
}

export function BloodPortalClient({
  summary,
  initialTab = "request",
  initialBloodGroup = "",
}: {
  summary: PublicBloodSummary;
  initialTab?: PortalTab;
  initialBloodGroup?: string;
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";

  const [activeTab, setActiveTab] = useState<PortalTab>(initialTab);
  const [selectedWardFilter, setSelectedWardFilter] = useState<
    MembershipWard | "ALL"
  >("ALL");
  const [selectedGroup, setSelectedGroup] = useState<BloodGroup | null>(() => {
    const clean = initialBloodGroup.trim().toUpperCase();
    return BLOOD_GROUPS.includes(clean as BloodGroup)
      ? (clean as BloodGroup)
      : null;
  });

  // Urgent blood request form state
  const [reqBloodGroup, setReqBloodGroup] = useState<BloodGroup | "">(
    () => selectedGroup ?? ""
  );
  const [reqBags, setReqBags] = useState<number>(1);
  const [reqUrgency, setReqUrgency] = useState<BloodRequestUrgency>("urgent");
  const [reqWard, setReqWard] = useState<MembershipWard>("Ward 17");
  const [reqArea, setReqArea] = useState("");
  const [reqHospital, setReqHospital] = useState("");
  const [reqIssue, setReqIssue] = useState("");
  const [reqContactName, setReqContactName] = useState("");
  const [reqContactMobile, setReqContactMobile] = useState("");
  const [reqHoneypot, setReqHoneypot] = useState("");
  const [reqBusy, setReqBusy] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqSuccess, setReqSuccess] = useState<{
    trackingId: string;
    bloodGroup: string;
    matchingEligibleCount: number;
    message: string;
  } | null>(null);
  const [copiedTracking, setCopiedTracking] = useState(false);

  // Donor registration form state
  const [donorName, setDonorName] = useState("");
  const [donorGroup, setDonorGroup] = useState<BloodGroup | "">(
    () => selectedGroup ?? ""
  );
  const [donorMobile, setDonorMobile] = useState("");
  const [donorWard, setDonorWard] = useState<MembershipWard>("Ward 17");
  const [donorArea, setDonorArea] = useState("");
  const [donorLastDate, setDonorLastDate] = useState("");
  const [donorHoneypot, setDonorHoneypot] = useState("");
  const [donorBusy, setDonorBusy] = useState(false);
  const [donorError, setDonorError] = useState<string | null>(null);
  const [donorSuccess, setDonorSuccess] = useState<{
    message: string;
    eligibleNow: boolean;
    daysRemaining: number;
  } | null>(null);

  // Tracking lookup state
  const [trackId, setTrackId] = useState("");
  const [trackMobile, setTrackMobile] = useState("");
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackResult, setTrackResult] = useState<TrackedRequestResult | null>(
    null
  );
  const [copiedBankId, setCopiedBankId] = useState<string | null>(null);

  const displayedStats = useMemo(() => {
    return summary.groups.map((g) => {
      if (selectedWardFilter === "ALL") {
        return {
          blood_group: g.blood_group,
          total: g.total_active,
          eligible: g.eligible_now,
        };
      }
      const wardStat = g.by_ward[selectedWardFilter] ?? { total: 0, eligible: 0 };
      return {
        blood_group: g.blood_group,
        total: wardStat.total,
        eligible: wardStat.eligible,
      };
    });
  }, [summary.groups, selectedWardFilter]);

  const wardTotalEligible = useMemo(
    () => displayedStats.reduce((sum, item) => sum + item.eligible, 0),
    [displayedStats]
  );

  const wardTotalActive = useMemo(
    () => displayedStats.reduce((sum, item) => sum + item.total, 0),
    [displayedStats]
  );

  const compatibilityInfo = selectedGroup
    ? BLOOD_COMPATIBILITY[selectedGroup]
    : null;

  const fmtNum = (n: number) => (isEn ? String(n) : toBengaliDigits(n));

  const jumpToRequestWithGroup = (group: BloodGroup) => {
    setSelectedGroup(group);
    setReqBloodGroup(group);
    setActiveTab("request");
    setReqSuccess(null);
    document
      .getElementById("blood-action-desk")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const jumpToDonateWithGroup = (group: BloodGroup) => {
    setSelectedGroup(group);
    setDonorGroup(group);
    setActiveTab("donate");
    setDonorSuccess(null);
    document
      .getElementById("blood-action-desk")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError(null);
    setReqBusy(true);
    try {
      const res = await fetch("/api/blood/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blood_group: reqBloodGroup,
          bags_needed: reqBags,
          urgency: reqUrgency,
          ward: reqWard,
          area_name: reqArea,
          hospital_name: reqHospital,
          patient_issue: reqIssue,
          contact_name: reqContactName,
          contact_mobile: reqContactMobile,
          website_url: reqHoneypot,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        tracking_id?: string;
        blood_group?: string;
        matchingEligibleCount?: number;
      } | null;

      if (!res.ok || !json?.success || !json.tracking_id) {
        setReqError(json?.message || "তথ্য যাচাই করে আবার চেষ্টা করুন।");
        return;
      }

      setReqSuccess({
        trackingId: json.tracking_id,
        bloodGroup: json.blood_group || reqBloodGroup,
        matchingEligibleCount: json.matchingEligibleCount ?? 0,
        message: json.message || "আবেদন গৃহীত হয়েছে।",
      });
      setTrackId(json.tracking_id);
      setTrackMobile(reqContactMobile);
      setReqArea("");
      setReqHospital("");
      setReqIssue("");
    } catch {
      setReqError("নেটওয়ার্ক সমস্যা। আবার চেষ্টা করুন।");
    } finally {
      setReqBusy(false);
    }
  };

  const handleDonorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDonorError(null);
    setDonorBusy(true);
    try {
      const res = await fetch("/api/blood/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: donorName,
          blood_group: donorGroup,
          mobile: donorMobile,
          ward: donorWard,
          area_name: donorArea,
          last_donation_date: donorLastDate,
          website_url: donorHoneypot,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        eligibleNow?: boolean;
        daysRemaining?: number;
      } | null;

      if (!res.ok || !json?.success) {
        setDonorError(json?.message || "নিবন্ধন করা যায়নি।");
        return;
      }

      setDonorSuccess({
        message: json.message || "নিবন্ধন সম্পন্ন হয়েছে।",
        eligibleNow: json.eligibleNow ?? true,
        daysRemaining: json.daysRemaining ?? 0,
      });
      setDonorName("");
      setDonorArea("");
      setDonorLastDate("");
    } catch {
      setDonorError("নেটওয়ার্ক সমস্যা। আবার চেষ্টা করুন।");
    } finally {
      setDonorBusy(false);
    }
  };

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackResult(null);
    setTrackBusy(true);
    try {
      const res = await fetch("/api/blood/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: trackId.trim(),
          mobile: trackMobile.trim(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        request?: TrackedRequestResult;
      } | null;

      if (!res.ok || !json?.success || !json.request) {
        setTrackError(json?.message || "আবেদন খুঁজে পাওয়া যায়নি।");
        return;
      }

      setTrackResult(json.request);
    } catch {
      setTrackError("নেটওয়ার্ক সমস্যা। আবার চেষ্টা করুন।");
    } finally {
      setTrackBusy(false);
    }
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedBankId(key);
      setTimeout(() => setCopiedBankId(null), 2200);
    } catch {}
  };

  return (
    <div className="space-y-6">
      {/* Compact Live KPI + Quick Privacy Reassurance Bar */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-2xl border border-rose-200 bg-[linear-gradient(135deg,#FFF5F6_0%,#FFE4E8_100%)] p-3.5 shadow-2xs sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-rose-900 sm:text-xs">
              {isEn ? "Eligible Now" : "এখনই প্রস্তুত ডোনার"}
            </span>
            <Droplets className="h-4 w-4 shrink-0 text-[#C82834]" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-black text-[#9F1239] sm:text-3xl">
            {fmtNum(wardTotalEligible)}
          </div>
          <p className="mt-0.5 text-[10.5px] text-rose-800/80 sm:text-xs">
            {isEn
              ? `Out of ${wardTotalActive} active`
              : `মোট ${fmtNum(wardTotalActive)} সক্রিয় ডোনার`}
          </p>
        </div>

        <div className="rounded-2xl border border-[#D7E4DE] bg-white p-3.5 shadow-2xs sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#033F2D] sm:text-xs">
              {isEn ? "Active Appeals" : "চলমান আবেদন"}
            </span>
            <Activity className="h-4 w-4 shrink-0 text-[#05513A]" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-black text-[#033F2D] sm:text-3xl">
            {fmtNum(summary.openRequestsCount)}
          </div>
          <p className="mt-0.5 text-[10.5px] text-slate-600 sm:text-xs">
            {isEn ? "Under coordination" : "সমন্বয় চলমান"}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-3.5 shadow-2xs sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-emerald-950 sm:text-xs">
              {isEn ? "Fulfilled" : "সফল সমন্বয়"}
            </span>
            <HeartHandshake className="h-4 w-4 shrink-0 text-emerald-700" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-black text-emerald-800 sm:text-3xl">
            {fmtNum(summary.fulfilledRequestsCount)}
          </div>
          <p className="mt-0.5 text-[10.5px] text-emerald-900/75 sm:text-xs">
            {isEn ? "Confirmed help" : "সম্পন্ন রক্তদান"}
          </p>
        </div>
      </section>

      {/* Ward Filter + Live 8-Group Donor Matrix + Smart Compatibility Checker */}
      <section className="rounded-3xl border border-[#D7E4DE] bg-white p-4 shadow-2xs sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#033F2D] sm:text-lg">
              <ShieldCheck className="h-4 w-4 text-[#05513A]" />
              <span>
                {isEn
                  ? "Live Bakalia Donor Availability"
                  : "বাকলিয়া ডোনার প্রাপ্যতা (গ্রুপ ও ওয়ার্ডভিত্তিক)"}
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {isEn
                ? "Includes approved NCP Bakalia members & volunteers. Numbers stay strictly confidential."
                : "অনুমোদিত এনসিপি সদস্য ও স্বেচ্ছাসেবী ডোনার (৯০ দিনের বিশ্রাম শেষে স্বয়ংক্রিয়ভাবে প্রস্তুত)। ব্যক্তিগত নম্বর সম্পূর্ণ গোপন।"}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedWardFilter("ALL")}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                selectedWardFilter === "ALL"
                  ? "bg-[#05513A] text-white shadow-2xs"
                  : "border border-[#D7E4DE] bg-[#F5F9F7] text-[#033F2D] hover:bg-emerald-50"
              }`}
            >
              {isEn ? "All Wards" : "সকল ওয়ার্ড"}
            </button>
            {VALID_BLOOD_WARDS.map((ward) => (
              <button
                key={ward}
                type="button"
                onClick={() => setSelectedWardFilter(ward)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  selectedWardFilter === ward
                    ? "bg-[#05513A] text-white shadow-2xs"
                    : "border border-[#D7E4DE] bg-[#F5F9F7] text-[#033F2D] hover:bg-emerald-50"
                }`}
              >
                {ward.replace("Ward ", isEn ? "Ward " : "ওয়ার্ড ")}
              </button>
            ))}
          </div>
        </div>

        {/* 8-Blood-Group Grid */}
        <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8 sm:gap-2.5">
          {displayedStats.map((item) => {
            const isSel = selectedGroup === item.blood_group;
            const hasReady = item.eligible > 0;
            return (
              <button
                key={item.blood_group}
                type="button"
                data-testid={`blood-group-tile-${item.blood_group}`}
                onClick={() =>
                  setSelectedGroup(isSel ? null : item.blood_group)
                }
                className={`group flex flex-col items-center justify-center rounded-2xl border p-2.5 text-center transition active:scale-[0.98] sm:p-3 ${
                  isSel
                    ? "border-[#C82834] bg-[#C82834] text-white shadow-md ring-2 ring-[#C82834]/25"
                    : hasReady
                      ? "border-rose-200 bg-rose-50/55 text-[#0D1B16] hover:border-[#C82834]/60 hover:bg-rose-50"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                }`}
              >
                <span
                  className={`font-mono text-lg font-black sm:text-xl ${
                    isSel ? "text-white" : "text-[#C82834]"
                  }`}
                >
                  {item.blood_group}
                </span>
                <span
                  className={`mt-1 text-xs font-extrabold tabular-nums ${
                    isSel
                      ? "text-rose-50"
                      : hasReady
                        ? "text-[#033F2D]"
                        : "text-slate-500"
                  }`}
                >
                  {fmtNum(item.eligible)}{" "}
                  <span className="text-[10px] font-semibold">
                    {isEn ? "ready" : "প্রস্তুত"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Interactive Compatibility Strip when a Blood Group is tapped */}
        {selectedGroup && compatibilityInfo && (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-[#FFF9FA] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-[#C82834] px-2.5 py-0.5 font-mono text-sm font-black text-white">
                  {selectedGroup}
                </span>
                <span className="text-xs font-bold text-slate-800">
                  {compatibilityInfo.noteBn}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-700">
                <span>
                  <strong className="text-[#033F2D]">রক্ত নিতে পারবে:</strong>{" "}
                  <span className="font-mono font-bold text-[#B21F2A]">
                    {compatibilityInfo.canReceiveFrom.join(", ")}
                  </span>
                </span>
                <span>
                  <strong className="text-[#033F2D]">রক্ত দিতে পারবে:</strong>{" "}
                  <span className="font-mono font-bold text-[#05513A]">
                    {compatibilityInfo.canDonateTo.join(", ")}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => jumpToRequestWithGroup(selectedGroup)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C82834] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#B21F2A]"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{selectedGroup} রক্ত চাই</span>
              </button>
              <button
                type="button"
                onClick={() => jumpToDonateWithGroup(selectedGroup)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D7E4DE] bg-white px-3.5 py-2 text-xs font-bold text-[#033F2D] transition hover:bg-emerald-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>ডোনার হিসেবে যুক্ত হোন</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Active Anonymized Urgent Appeals (If any open requests exist) */}
      {summary.recentOpenAppeals.length > 0 && (
        <section className="rounded-3xl border border-rose-200 bg-[linear-gradient(135deg,#FFF7F8_0%,#FFFFFF_100%)] p-4 shadow-2xs sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#9F1239] sm:text-base">
              <Sparkles className="h-4 w-4 text-[#C82834]" />
              <span>চলমান জরুরি রক্তের প্রয়োজন (পরিচয় গোপন)</span>
            </h2>
            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-[#B21F2A]">
              {fmtNum(summary.openRequestsCount)} টি সক্রিয়
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {summary.recentOpenAppeals.map((appeal) => {
              const urg =
                BLOOD_REQUEST_URGENCY_META[appeal.urgency] ??
                BLOOD_REQUEST_URGENCY_META.urgent;
              const statMeta =
                BLOOD_REQUEST_STATUS_META[appeal.status] ??
                BLOOD_REQUEST_STATUS_META.open;
              return (
                <div
                  key={appeal.id}
                  className="flex flex-col justify-between gap-2.5 rounded-2xl border border-rose-200/80 bg-white p-3.5 shadow-2xs"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#C82834] px-2.5 py-1 font-mono text-sm font-black text-white">
                        <Droplets className="h-3.5 w-3.5" />
                        {appeal.blood_group} ({fmtNum(appeal.bags_needed)} ব্যাগ)
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${urg.badgeClass}`}
                      >
                        {urg.shortBn}
                      </span>
                    </div>

                    <div className="flex items-start gap-1.5 text-xs font-bold text-[#0D1B16]">
                      <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#05513A]" />
                      <span>{appeal.hospital_name}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-slate-400" />
                        {getWardLabelBn(appeal.ward)} • {appeal.area_name}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statMeta.badgeClass}`}
                      >
                        {statMeta.labelBn}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => jumpToDonateWithGroup(appeal.blood_group)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-extrabold text-[#B21F2A] transition hover:bg-[#C82834] hover:text-white"
                  >
                    <HeartHandshake className="h-3.5 w-3.5" />
                    <span>এই গ্রুপে রক্ত দিতে চাই</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Interactive 3-Tab Blood Action Desk */}
      <section
        id="blood-action-desk"
        className="overflow-hidden rounded-3xl border border-[#D7E4DE] bg-white shadow-xs"
      >
        {/* Mobile & Desktop Clean Pill Tabs */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-[#E3EDE8] bg-[#F5F9F7] p-2 sm:p-2.5">
          <button
            type="button"
            data-testid="blood-tab-request"
            onClick={() => setActiveTab("request")}
            className={`flex items-center justify-center gap-1 rounded-2xl px-1.5 py-2.5 text-[11px] font-extrabold transition sm:gap-1.5 sm:px-3 sm:text-sm ${
              activeTab === "request"
                ? "bg-[#C82834] text-white shadow-xs"
                : "text-[#033F2D] hover:bg-white"
            }`}
          >
            <Droplets className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span className="sm:hidden">
              {isEn ? "Request" : "রক্ত চাই"}
            </span>
            <span className="hidden sm:inline">
              {isEn ? "Request Blood" : "জরুরি রক্ত চাই"}
            </span>
          </button>

          <button
            type="button"
            data-testid="blood-tab-donate"
            onClick={() => setActiveTab("donate")}
            className={`flex items-center justify-center gap-1 rounded-2xl px-1.5 py-2.5 text-[11px] font-extrabold transition sm:gap-1.5 sm:px-3 sm:text-sm ${
              activeTab === "donate"
                ? "bg-[#05513A] text-white shadow-xs"
                : "text-[#033F2D] hover:bg-white"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span className="sm:hidden">
              {isEn ? "Be Donor" : "ডোনার হোন"}
            </span>
            <span className="hidden sm:inline">
              {isEn ? "Register Donor" : "ডোনার নিবন্ধন"}
            </span>
          </button>

          <button
            type="button"
            data-testid="blood-tab-banks"
            onClick={() => setActiveTab("banks")}
            className={`flex items-center justify-center gap-1 rounded-2xl px-1.5 py-2.5 text-[11px] font-extrabold transition sm:gap-1.5 sm:px-3 sm:text-sm ${
              activeTab === "banks"
                ? "bg-[#033F2D] text-white shadow-xs"
                : "text-[#033F2D] hover:bg-white"
            }`}
          >
            <Building2 className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span className="sm:hidden">
              {isEn ? "Banks" : "ব্লাড ব্যাংক"}
            </span>
            <span className="hidden sm:inline">
              {isEn ? "Banks & Track" : "ব্লাড ব্যাংক ও ট্র্যাক"}
            </span>
          </button>
        </div>

        {/* TAB 1: Urgent Blood Request */}
        {activeTab === "request" && (
          <div className="p-4 sm:p-7">
            {reqSuccess ? (
              <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 text-center sm:p-6">
                <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#033F2D]">
                    রক্তের আবেদন গৃহীত হয়েছে
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                    {reqSuccess.message}
                  </p>
                </div>

                <div className="rounded-xl border border-[#D7E4DE] bg-white p-4">
                  <div className="text-[11px] font-bold text-slate-500">
                    আবেদন ট্র্যাকিং কোড
                  </div>
                  <div className="mt-1 flex items-center justify-center gap-2">
                    <span className="font-mono text-2xl font-black tracking-wider text-[#C82834]">
                      {reqSuccess.trackingId}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            reqSuccess.trackingId
                          );
                          setCopiedTracking(true);
                          setTimeout(() => setCopiedTracking(false), 2200);
                        } catch {}
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedTracking ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>কপি</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>কপি</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-2 text-xs font-bold text-[#05513A]">
                    এই মুহূর্তে{" "}
                    <span className="font-mono">{reqSuccess.bloodGroup}</span>{" "}
                    (বা O-) গ্রুপের{" "}
                    {fmtNum(reqSuccess.matchingEligibleCount)} জন ডোনার প্রস্তুত
                    আছেন।
                  </p>
                </div>

                <div className="flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("banks");
                    }}
                    className="rounded-xl bg-[#05513A] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#033F2D]"
                  >
                    আবেদন ট্র্যাক / ব্লাড ব্যাংক দেখুন
                  </button>
                  <button
                    type="button"
                    onClick={() => setReqSuccess(null)}
                    className="rounded-xl border border-[#D7E4DE] bg-white px-4 py-2 text-xs font-bold text-[#033F2D] hover:bg-slate-50"
                  >
                    নতুন আবেদন করুন
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-[#033F2D]">
                      জরুরি রক্তের আবেদন ফর্ম
                    </h3>
                    <p className="text-xs text-slate-600">
                      বাকলিয়া ও চট্টগ্রাম মেডিকেল অঞ্চলের রোগীদের দ্রুত ডোনার সমন্বয়।
                    </p>
                  </div>
                  <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-bold text-[#B21F2A]">
                    ফোন নম্বর শুধুমাত্র সমন্বয়কের কাছে থাকবে
                  </span>
                </div>

                <input
                  type="text"
                  name="website_url"
                  value={reqHoneypot}
                  onChange={(e) => setReqHoneypot(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  aria-hidden="true"
                />

                {reqError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#C82834]" />
                    <span>{reqError}</span>
                  </div>
                )}

                <div className="grid gap-3.5 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="req_blood_group"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      প্রয়োজনীয় রক্তের গ্রুপ{" "}
                      <span className="text-[#C82834]">*</span>
                    </label>
                    <select
                      id="req_blood_group"
                      required
                      value={reqBloodGroup}
                      onChange={(e) =>
                        setReqBloodGroup(e.target.value as BloodGroup | "")
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="">নির্বাচন করুন</option>
                      {BLOOD_GROUP_OPTIONS.map((bg) => (
                        <option key={bg.value} value={bg.value}>
                          {bg.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="req_bags"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      ব্যাগের সংখ্যা <span className="text-[#C82834]">*</span>
                    </label>
                    <select
                      id="req_bags"
                      value={reqBags}
                      onChange={(e) => setReqBags(Number(e.target.value))}
                      className={INPUT_CLASS}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {fmtNum(n)} ব্যাগ
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="req_urgency"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      জরুরি মাত্রা <span className="text-[#C82834]">*</span>
                    </label>
                    <select
                      id="req_urgency"
                      value={reqUrgency}
                      onChange={(e) =>
                        setReqUrgency(e.target.value as BloodRequestUrgency)
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="critical">অতি জরুরি (এখনই প্রয়োজন)</option>
                      <option value="urgent">জরুরি (২৪ ঘণ্টার মধ্যে)</option>
                      <option value="scheduled">নির্ধারিত অপারেশন</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="req_hospital"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      হাসপাতালের নাম <span className="text-[#C82834]">*</span>
                    </label>
                    <input
                      id="req_hospital"
                      type="text"
                      required
                      value={reqHospital}
                      onChange={(e) => setReqHospital(e.target.value)}
                      placeholder="যেমন: চমেক হাসপাতাল (ওয়ার্ড ১২)"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="req_ward"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      রোগীর ওয়ার্ড (বাকলিয়া){" "}
                      <span className="text-[#C82834]">*</span>
                    </label>
                    <select
                      id="req_ward"
                      value={reqWard}
                      onChange={(e) =>
                        setReqWard(e.target.value as MembershipWard)
                      }
                      className={INPUT_CLASS}
                    >
                      {MEMBERSHIP_WARD_OPTIONS.map((w) => (
                        <option key={w.value} value={w.value}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="req_area"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      এলাকা / অবস্থান <span className="text-[#C82834]">*</span>
                    </label>
                    <input
                      id="req_area"
                      type="text"
                      required
                      value={reqArea}
                      onChange={(e) => setReqArea(e.target.value)}
                      placeholder="যেমন: কালামিয়ার বাজার / চকবাজার"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="req_issue"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      রোগীর সমস্যা / কারণ{" "}
                      <span className="text-[#C82834]">*</span>
                    </label>
                    <input
                      id="req_issue"
                      type="text"
                      required
                      value={reqIssue}
                      onChange={(e) => setReqIssue(e.target.value)}
                      placeholder="যেমন: ডেলিভারি অপারেশন / ডেঙ্গু / থ্যালাসেমিয়া"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="req_contact_name"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      যোগাযোগকারীর নাম{" "}
                      <span className="text-[#C82834]">*</span>
                    </label>
                    <input
                      id="req_contact_name"
                      type="text"
                      required
                      value={reqContactName}
                      onChange={(e) => setReqContactName(e.target.value)}
                      placeholder="আপনার নাম"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="req_contact_mobile"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      যোগাযোগকারীর মোবাইল নম্বর{" "}
                      <span className="text-[#C82834]">*</span>
                    </label>
                    <input
                      id="req_contact_mobile"
                      type="tel"
                      inputMode="tel"
                      required
                      value={reqContactMobile}
                      onChange={(e) => setReqContactMobile(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-[11px] text-slate-500">
                    জরুরি প্রয়োজনে সরাসরি{" "}
                    <Link
                      href="/emergency"
                      className="font-bold text-[#05513A] underline underline-offset-2"
                    >
                      হেল্পলাইন (১৬২৬৩ / ৯৯৯)
                    </Link>{" "}
                    ব্যবহার করুন।
                  </p>
                  <button
                    type="submit"
                    disabled={reqBusy}
                    data-testid="blood-request-submit"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#C82834] px-6 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#B21F2A] disabled:opacity-60 sm:w-auto"
                  >
                    {reqBusy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>পাঠানো হচ্ছে...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        <span>রক্তের আবেদন জমা দিন</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* TAB 2: Volunteer Donor Registration */}
        {activeTab === "donate" && (
          <div className="p-4 sm:p-7">
            {donorSuccess ? (
              <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center sm:p-6">
                <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <UserCheck className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#033F2D]">
                    {donorSuccess.message}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-700 sm:text-sm">
                    {donorSuccess.eligibleNow
                      ? "আপনি বর্তমানে রক্তদানের জন্য প্রস্তুত ডোনার তালিকায় যুক্ত হয়েছেন।"
                      : `সর্বশেষ রক্তদান অনুযায়ী আপনি আর ${fmtNum(
                          donorSuccess.daysRemaining
                        )} দিন পর স্বয়ংক্রিয়ভাবে প্রস্তুত তালিকায় চলে আসবেন।`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDonorSuccess(null)}
                  className="rounded-xl bg-[#05513A] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#033F2D]"
                >
                  আরেকজন ডোনার নিবন্ধন করুন
                </button>
              </div>
            ) : (
              <form onSubmit={handleDonorSubmit} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-[#033F2D]">
                      স্বেচ্ছাসেবী রক্তদাতা নিবন্ধন
                    </h3>
                    <p className="text-xs text-slate-600">
                      বাকলিয়ার মুমূর্ষু রোগীদের প্রাণ বাঁচাতে ৩০ সেকেন্ডে নাম নিবন্ধন করুন।
                    </p>
                  </div>
                  <Link
                    href="/join"
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-[#05513A] hover:bg-emerald-100"
                  >
                    <span>দলীয় সদস্য ও ডোনার একসাথে হতে →</span>
                  </Link>
                </div>

                <input
                  type="text"
                  name="website_url"
                  value={donorHoneypot}
                  onChange={(e) => setDonorHoneypot(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  aria-hidden="true"
                />

                {donorError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#C82834]" />
                    <span>{donorError}</span>
                  </div>
                )}

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="donor_name"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      পূর্ণ নাম <span className="text-[#C82834]">*</span>
                    </label>
                    <input
                      id="donor_name"
                      type="text"
                      required
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      placeholder="আপনার পূর্ণ নাম"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="donor_blood_group"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      রক্তের গ্রুপ <span className="text-[#C82834]">*</span>
                    </label>
                    <select
                      id="donor_blood_group"
                      required
                      value={donorGroup}
                      onChange={(e) =>
                        setDonorGroup(e.target.value as BloodGroup | "")
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="">নির্বাচন করুন</option>
                      {BLOOD_GROUP_OPTIONS.map((bg) => (
                        <option key={bg.value} value={bg.value}>
                          {bg.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="donor_mobile"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      মোবাইল নম্বর (গোপন থাকবে){" "}
                      <span className="text-[#C82834]">*</span>
                    </label>
                    <input
                      id="donor_mobile"
                      type="tel"
                      inputMode="tel"
                      required
                      value={donorMobile}
                      onChange={(e) => setDonorMobile(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="donor_ward"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      ওয়ার্ড <span className="text-[#C82834]">*</span>
                    </label>
                    <select
                      id="donor_ward"
                      value={donorWard}
                      onChange={(e) =>
                        setDonorWard(e.target.value as MembershipWard)
                      }
                      className={INPUT_CLASS}
                    >
                      {MEMBERSHIP_WARD_OPTIONS.map((w) => (
                        <option key={w.value} value={w.value}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="donor_area"
                      className="mb-1 block text-xs font-bold text-[#0D1B16]"
                    >
                      এলাকা <span className="text-[#C82834]">*</span>
                    </label>
                    <input
                      id="donor_area"
                      type="text"
                      required
                      value={donorArea}
                      onChange={(e) => setDonorArea(e.target.value)}
                      placeholder="যেমন: রাজাখালী / চাক্তাই / ডিসি রোড"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="donor_last_date"
                      className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#0D1B16]"
                    >
                      <CalendarClock className="h-3.5 w-3.5 text-[#05513A]" />
                      <span>
                        সর্বশেষ রক্তদান{" "}
                        <span className="font-normal text-slate-400">
                          (ঐচ্ছিক)
                        </span>
                      </span>
                    </label>
                    <input
                      id="donor_last_date"
                      type="date"
                      value={donorLastDate}
                      onChange={(e) => setDonorLastDate(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-[11px] text-slate-500">
                    আগে নিবন্ধন থাকলে একই নম্বরে সর্বশেষ রক্তদানের তারিখ আপডেট করা যাবে।
                  </p>
                  <button
                    type="submit"
                    disabled={donorBusy}
                    data-testid="blood-donor-submit"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#05513A] px-6 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#033F2D] disabled:opacity-60 sm:w-auto"
                  >
                    {donorBusy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>সংরক্ষণ হচ্ছে...</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" />
                        <span>রক্তদাতা হিসেবে নিবন্ধন করুন</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* TAB 3: Verified Blood Banks + Application Status Track */}
        {activeTab === "banks" && (
          <div className="space-y-6 p-4 sm:p-7">
            {/* Tracking Lookup Box */}
            <div className="rounded-2xl border border-[#D7E4DE] bg-[#F5F9F7] p-4 sm:p-5">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#033F2D]">
                <Search className="h-4 w-4 text-[#05513A]" />
                <span>রক্তের আবেদনের সর্বশেষ অবস্থা যাচাই করুন</span>
              </h3>

              <form
                onSubmit={handleTrackLookup}
                className="mt-3 grid gap-2.5 sm:grid-cols-[1fr_1fr_auto]"
              >
                <input
                  type="text"
                  required
                  value={trackId}
                  onChange={(e) => setTrackId(e.target.value)}
                  placeholder="ট্র্যাকিং আইডি (BKL-BL-XXXXXX)"
                  className={INPUT_CLASS}
                />
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  value={trackMobile}
                  onChange={(e) => setTrackMobile(e.target.value)}
                  placeholder="নিবন্ধিত মোবাইল (01XXXXXXXXX)"
                  className={INPUT_CLASS}
                />
                <button
                  type="submit"
                  disabled={trackBusy}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#05513A] px-5 text-xs font-extrabold text-white transition hover:bg-[#033F2D] disabled:opacity-60"
                >
                  {trackBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  <span>যাচাই</span>
                </button>
              </form>

              {trackError && (
                <p className="mt-2.5 text-xs font-semibold text-[#C82834]">
                  {trackError}
                </p>
              )}

              {trackResult && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-white p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-black text-[#033F2D]">
                      {trackResult.tracking_id} • {trackResult.blood_group} (
                      {fmtNum(trackResult.bags_needed)} ব্যাগ)
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-extrabold text-emerald-900">
                      {trackResult.status_label_bn}
                    </span>
                  </div>
                  <p className="mt-1.5 text-slate-700">
                    {trackResult.status_description_bn}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    হাসপাতাল: {trackResult.hospital_name}
                    {trackResult.updated_at
                      ? ` • হালনাগাদ: ${formatBengaliDate(trackResult.updated_at, {
                          includeTime: true,
                        })}`
                      : ""}
                  </p>
                  {trackResult.coordinator_note && (
                    <div className="mt-2 rounded-lg bg-[#F5F9F7] px-3 py-2 font-semibold text-[#033F2D]">
                      সমন্বয়ক নোট: {trackResult.coordinator_note}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Verified Chattogram 24/7 Blood Banks */}
            <div>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#033F2D] sm:text-base">
                <Building2 className="h-4 w-4 text-[#C82834]" />
                <span>চট্টগ্রামের যাচাইকৃত ২৪/৭ ব্লাড ব্যাংক হটলাইন</span>
              </h3>

              <div className="grid gap-3 md:grid-cols-3">
                {CHATTOGRAM_BLOOD_BANKS.map((bank) => {
                  const isCopied = copiedBankId === bank.id;
                  return (
                    <article
                      key={bank.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#D7E4DE] bg-white p-4 shadow-2xs"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-extrabold text-[#033F2D]">
                            {bank.nameBn}
                          </h4>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-[#B21F2A]">
                            <Clock className="h-2.5 w-2.5" />
                            {bank.hoursBn}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-600">
                          {bank.areaBn}
                        </p>
                        <p className="text-xs leading-relaxed text-slate-600">
                          {bank.noteBn}
                        </p>
                      </div>

                      <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-base font-black text-[#033F2D] tabular-nums">
                            {bank.phone}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleCopy(bank.id, bank.phone)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DBE7E1] bg-[#F5F9F7] px-2 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                            >
                              {isCopied ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>{isCopied ? "কপি" : "কপি"}</span>
                            </button>
                            <a
                              href={`tel:${bank.phone.replace(/[^\d+]/g, "")}`}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#C82834] px-3 text-[11px] font-extrabold text-white hover:bg-[#B21F2A]"
                            >
                              <PhoneCall className="h-3 w-3" />
                              <span>কল করুন</span>
                            </a>
                          </div>
                        </div>

                        {bank.altPhone && (
                          <div className="flex items-center justify-between text-[11px] text-slate-600">
                            <span>বিকল্প:</span>
                            <a
                              href={`tel:${bank.altPhone.replace(/[^\d+]/g, "")}`}
                              className="font-mono font-bold text-[#05513A] hover:underline"
                            >
                              {bank.altPhone}
                            </a>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
