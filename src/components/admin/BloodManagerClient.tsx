"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Droplets,
  Filter,
  Loader2,
  MapPin,
  MessageCircle,
  PauseCircle,
  PhoneCall,
  PlayCircle,
  Search,
  UserCheck,
  Users,
} from "lucide-react";
import {
  markDonorDonatedAction,
  toggleBloodDonorStatusAction,
  updateBloodRequestAction,
} from "@/app/actions/blood";
import {
  BLOOD_GROUPS,
  BLOOD_REQUEST_STATUS_META,
  BLOOD_REQUEST_URGENCY_META,
  VALID_BLOOD_WARDS,
} from "@/lib/blood/constants";
import { getWardLabelBn } from "@/lib/membership/validation";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import type {
  AdminUnifiedBloodDonor,
  BloodGroup,
  BloodRequestRecord,
  BloodRequestStatus,
  MembershipWard,
} from "@/types/database";

type AdminBloodTab = "requests" | "donors";

function buildWaHref(mobile: string, text: string): string {
  const digits = mobile.replace(/\D/g, "");
  const intl = digits.startsWith("01") ? `88${digits}` : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export function BloodManagerClient({
  donors,
  requests,
}: {
  donors: AdminUnifiedBloodDonor[];
  requests: BloodRequestRecord[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminBloodTab>("requests");

  // Donor directory filters
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<BloodGroup | "ALL">("ALL");
  const [wardFilter, setWardFilter] = useState<MembershipWard | "ALL">("ALL");
  const [eligibilityFilter, setEligibilityFilter] = useState<
    "eligible" | "all" | "cooldown"
  >("all");
  const [sourceFilter, setSourceFilter] = useState<
    "all" | "membership" | "volunteer"
  >("all");

  // Request filters & drafts
  const [reqFilter, setReqFilter] = useState<"active" | "fulfilled" | "all">(
    "active"
  );
  const [reqDrafts, setReqDrafts] = useState<
    Record<string, { status: BloodRequestStatus; note: string }>
  >(() => {
    const map: Record<string, { status: BloodRequestStatus; note: string }> = {};
    for (const r of requests) {
      map[r.id] = { status: r.status, note: r.coordinator_note ?? "" };
    }
    return map;
  });

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const stats = useMemo(() => {
    const activeDonors = donors.filter((d) => !d.isPaused);
    const eligibleNow = activeDonors.filter((d) => d.eligibleNow).length;
    const openReqs = requests.filter(
      (r) => r.status === "open" || r.status === "coordinating"
    ).length;
    const fulfilledReqs = requests.filter((r) => r.status === "fulfilled").length;
    return {
      totalActive: activeDonors.length,
      eligibleNow,
      openReqs,
      fulfilledReqs,
    };
  }, [donors, requests]);

  const filteredRequests = useMemo(() => {
    if (reqFilter === "active") {
      return requests.filter(
        (r) => r.status === "open" || r.status === "coordinating"
      );
    }
    if (reqFilter === "fulfilled") {
      return requests.filter((r) => r.status === "fulfilled");
    }
    return requests;
  }, [requests, reqFilter]);

  const filteredDonors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return donors.filter((d) => {
      if (groupFilter !== "ALL" && d.bloodGroup !== groupFilter) return false;
      if (wardFilter !== "ALL" && d.ward !== wardFilter) return false;
      if (sourceFilter !== "all" && d.source !== sourceFilter) return false;
      if (eligibilityFilter === "eligible" && (!d.eligibleNow || d.isPaused)) {
        return false;
      }
      if (eligibilityFilter === "cooldown" && d.eligibleNow) return false;
      if (q) {
        const hay =
          `${d.fullName} ${d.areaName} ${d.mobile} ${d.applicationId ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    donors,
    groupFilter,
    wardFilter,
    sourceFilter,
    eligibilityFilter,
    search,
  ]);

  const handleFindMatchingDonors = (req: BloodRequestRecord) => {
    setGroupFilter(req.blood_group);
    setWardFilter("ALL");
    setEligibilityFilter("eligible");
    setActiveTab("donors");
  };

  const handleSaveRequest = async (id: string) => {
    const draft = reqDrafts[id];
    if (!draft) return;
    setBusyKey(`req:${id}`);
    setFeedback(null);
    const res = await updateBloodRequestAction({
      id,
      status: draft.status,
      coordinatorNote: draft.note,
    });
    setBusyKey(null);
    setFeedback({ ok: res.success, message: res.message });
    if (res.success) router.refresh();
  };

  const handleMarkDonatedToday = async (donor: AdminUnifiedBloodDonor) => {
    setBusyKey(`donate:${donor.key}`);
    setFeedback(null);
    const res = await markDonorDonatedAction({
      source: donor.source,
      docId: donor.docId,
    });
    setBusyKey(null);
    setFeedback({ ok: res.success, message: res.message });
    if (res.success) router.refresh();
  };

  const handleTogglePause = async (donor: AdminUnifiedBloodDonor) => {
    if (donor.source !== "volunteer") return;
    setBusyKey(`pause:${donor.key}`);
    setFeedback(null);
    const res = await toggleBloodDonorStatusAction({
      docId: donor.docId,
      status: donor.isPaused ? "active" : "paused",
    });
    setBusyKey(null);
    setFeedback({ ok: res.success, message: res.message });
    if (res.success) router.refresh();
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
          <div className="flex items-center justify-between text-xs font-bold text-rose-900">
            <span>চলমান জরুরি আবেদন</span>
            <Activity className="h-4 w-4 text-[#C82834]" />
          </div>
          <div className="mt-1 font-mono text-2xl font-black text-[#9F1239]">
            {toBengaliDigits(stats.openReqs)}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-950">
            <span>এখনই প্রস্তুত ডোনার</span>
            <UserCheck className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-1 font-mono text-2xl font-black text-emerald-800">
            {toBengaliDigits(stats.eligibleNow)}
          </div>
        </div>

        <div className="rounded-2xl border border-[#D7E4DE] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#033F2D]">
            <span>মোট সক্রিয় ডোনার</span>
            <Users className="h-4 w-4 text-[#05513A]" />
          </div>
          <div className="mt-1 font-mono text-2xl font-black text-[#033F2D]">
            {toBengaliDigits(stats.totalActive)}
          </div>
        </div>

        <div className="rounded-2xl border border-[#D7E4DE] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#033F2D]">
            <span>সফল রক্তদান সম্পন্ন</span>
            <CheckCircle2 className="h-4 w-4 text-[#05513A]" />
          </div>
          <div className="mt-1 font-mono text-2xl font-black text-[#05513A]">
            {toBengaliDigits(stats.fulfilledReqs)}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-bold ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Main Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D7E4DE] bg-white p-2.5">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("requests")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "requests"
                ? "bg-[#C82834] text-white shadow-2xs"
                : "text-[#033F2D] hover:bg-[#F5F9F7]"
            }`}
          >
            <Droplets className="h-4 w-4" />
            <span>জরুরি আবেদন ({toBengaliDigits(requests.length)})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("donors")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "donors"
                ? "bg-[#05513A] text-white shadow-2xs"
                : "text-[#033F2D] hover:bg-[#F5F9F7]"
            }`}
          >
            <Users className="h-4 w-4" />
            <span>রক্তদাতা ডিরেক্টরি ({toBengaliDigits(donors.length)})</span>
          </button>
        </div>

        <a
          href="/blood"
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl border border-[#D7E4DE] bg-[#F5F9F7] px-3 py-1.5 text-xs font-bold text-[#05513A] hover:bg-emerald-50"
        >
          পাবলিক পোর্টাল দেখুন ↗
        </a>
      </div>

      {/* TAB 1: Urgent Blood Requests */}
      {activeTab === "requests" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "active", label: "চলমান ও সমন্বয়ধীন" },
                { id: "fulfilled", label: "রক্তদান সম্পন্ন" },
                { id: "all", label: "সকল আবেদন" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReqFilter(f.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  reqFilter === f.id
                    ? "bg-[#033F2D] text-white"
                    : "border border-[#D7E4DE] bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredRequests.length === 0 ? (
            <div className="rounded-2xl border border-[#D7E4DE] bg-white p-8 text-center text-sm font-semibold text-slate-500">
              এই বিভাগে কোনো রক্তের আবেদন নেই।
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRequests.map((req) => {
                const draft = reqDrafts[req.id] ?? {
                  status: req.status,
                  note: req.coordinator_note ?? "",
                };
                const urg =
                  BLOOD_REQUEST_URGENCY_META[req.urgency] ??
                  BLOOD_REQUEST_URGENCY_META.urgent;
                const stMeta =
                  BLOOD_REQUEST_STATUS_META[req.status] ??
                  BLOOD_REQUEST_STATUS_META.open;
                const isBusy = busyKey === `req:${req.id}`;

                const waMsg = `আসসালামু আলাইকুম, এনসিপি বাকলিয়া জরুরি রক্তদান সমন্বয় ডেস্ক থেকে যোগাযোগ করছি (${req.tracking_id})। আপনার ${req.blood_group} রক্তের আবেদন বিষয়ে কথা বলছি।`;

                return (
                  <article
                    key={req.id}
                    className="rounded-2xl border border-[#D7E4DE] bg-white p-4 shadow-2xs sm:p-5"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-[#C82834] px-2.5 py-1 font-mono text-sm font-black text-white">
                            {req.blood_group} • {toBengaliDigits(req.bags_needed)} ব্যাগ
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${urg.badgeClass}`}
                          >
                            {urg.shortBn}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${stMeta.badgeClass}`}
                          >
                            {stMeta.labelBn}
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-500">
                            {req.tracking_id}
                          </span>
                        </div>

                        <div className="text-sm font-extrabold text-[#033F2D]">
                          {req.patient_issue}
                        </div>

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Building2 className="h-3.5 w-3.5 text-[#05513A]" />
                            {req.hospital_name}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {getWardLabelBn(req.ward)} • {req.area_name}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            {formatBengaliDate(req.created_at, { includeTime: true })}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-xs font-bold text-slate-700">
                            যোগাযোগ: {req.contact_name} ({req.contact_mobile})
                          </span>
                          <a
                            href={`tel:${req.contact_mobile_normalized}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#05513A] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#033F2D]"
                          >
                            <PhoneCall className="h-3 w-3" />
                            <span>কল</span>
                          </a>
                          <a
                            href={buildWaHref(req.contact_mobile_normalized, waMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3 w-3" />
                            <span>WhatsApp</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleFindMatchingDonors(req)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-[#B21F2A] hover:bg-rose-100"
                          >
                            <Droplets className="h-3 w-3" />
                            <span>{req.blood_group} ডোনার খুঁজুন →</span>
                          </button>
                        </div>
                      </div>

                      {/* Coordinator Controls */}
                      <div className="flex w-full flex-col gap-2 rounded-xl border border-slate-200 bg-[#F8FBFA] p-3 lg:w-80">
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setReqDrafts((prev) => ({
                              ...prev,
                              [req.id]: {
                                ...draft,
                                status: e.target.value as BloodRequestStatus,
                              },
                            }))
                          }
                          className="rounded-lg border border-[#D7E4DE] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0D1B16]"
                        >
                          <option value="open">ডোনার খোঁজা হচ্ছে (Open)</option>
                          <option value="coordinating">
                            সমন্বয় চলমান (Coordinating)
                          </option>
                          <option value="fulfilled">রক্তদান সম্পন্ন (Fulfilled)</option>
                          <option value="closed">বন্ধ / বাতিল (Closed)</option>
                        </select>

                        <input
                          type="text"
                          value={draft.note}
                          onChange={(e) =>
                            setReqDrafts((prev) => ({
                              ...prev,
                              [req.id]: { ...draft, note: e.target.value },
                            }))
                          }
                          placeholder="সমন্বয় নোট (রোগীর পরিবারও দেখবে)..."
                          className="rounded-lg border border-[#D7E4DE] bg-white px-2.5 py-1.5 text-xs text-[#0D1B16]"
                        />

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleSaveRequest(req.id)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#05513A] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#033F2D] disabled:opacity-60"
                        >
                          {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          <span>হালনাগাদ সংরক্ষণ</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Unified Donors Directory */}
      {activeTab === "donors" && (
        <div className="space-y-4">
          {/* Multi-filter Toolbar */}
          <div className="grid gap-2.5 rounded-2xl border border-[#D7E4DE] bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="নাম, এলাকা, মোবাইল বা আবেদন আইডি..."
                className="w-full rounded-xl border border-[#D7E4DE] bg-[#F8FBFA] py-2 pl-9 pr-3 text-xs text-[#0D1B16] focus:border-[#05513A] focus:outline-hidden"
              />
            </div>

            <select
              value={groupFilter}
              onChange={(e) =>
                setGroupFilter(e.target.value as BloodGroup | "ALL")
              }
              className="rounded-xl border border-[#D7E4DE] bg-[#F8FBFA] px-3 py-2 text-xs font-bold text-[#0D1B16]"
            >
              <option value="ALL">সকল রক্তের গ্রুপ</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  গ্রুপ: {bg}
                </option>
              ))}
            </select>

            <select
              value={wardFilter}
              onChange={(e) =>
                setWardFilter(e.target.value as MembershipWard | "ALL")
              }
              className="rounded-xl border border-[#D7E4DE] bg-[#F8FBFA] px-3 py-2 text-xs font-bold text-[#0D1B16]"
            >
              <option value="ALL">সকল ওয়ার্ড</option>
              {VALID_BLOOD_WARDS.map((w) => (
                <option key={w} value={w}>
                  {getWardLabelBn(w)}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <select
                value={eligibilityFilter}
                onChange={(e) =>
                  setEligibilityFilter(
                    e.target.value as "eligible" | "all" | "cooldown"
                  )
                }
                className="flex-1 rounded-xl border border-[#D7E4DE] bg-[#F8FBFA] px-2.5 py-2 text-xs font-bold text-[#0D1B16]"
              >
                <option value="all">সকল অবস্থা</option>
                <option value="eligible">এখনই প্রস্তুত ✓</option>
                <option value="cooldown">৯০ দিন বিশ্রামে</option>
              </select>

              <select
                value={sourceFilter}
                onChange={(e) =>
                  setSourceFilter(
                    e.target.value as "all" | "membership" | "volunteer"
                  )
                }
                className="flex-1 rounded-xl border border-[#D7E4DE] bg-[#F8FBFA] px-2.5 py-2 text-xs font-bold text-[#0D1B16]"
              >
                <option value="all">সকল উৎস</option>
                <option value="membership">NCP সদস্য</option>
                <option value="volunteer">স্বেচ্ছাসেবী</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-[#05513A]" />
              মিলছে: {toBengaliDigits(filteredDonors.length)} জন রক্তদাতা
            </span>
          </div>

          {filteredDonors.length === 0 ? (
            <div className="rounded-2xl border border-[#D7E4DE] bg-white p-8 text-center text-sm font-semibold text-slate-500">
              নির্বাচিত ফিল্টারে কোনো রক্তদাতা পাওয়া যায়নি।
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filteredDonors.map((donor) => {
                const isDonating = busyKey === `donate:${donor.key}`;
                const isPausing = busyKey === `pause:${donor.key}`;
                const emergencyWa = `আসসালামু আলাইকুম ${donor.fullName}, এনসিপি বাকলিয়া জরুরি রক্তদান নেটওয়ার্ক থেকে বলছি। বাকলিয়া/চট্টগ্রামে একটি রোগীর জন্য জরুরি ${donor.bloodGroup} রক্তের প্রয়োজন — আপনি কি আজ রক্তদান করতে পারবেন?`;

                return (
                  <article
                    key={donor.key}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow-2xs ${
                      donor.isPaused
                        ? "border-slate-200 bg-slate-50/75"
                        : donor.eligibleNow
                          ? "border-[#D7E4DE] bg-white"
                          : "border-amber-200 bg-amber-50/35"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C82834] font-mono text-sm font-black text-white">
                            {donor.bloodGroup}
                          </span>
                          <div>
                            <h3 className="text-sm font-extrabold text-[#033F2D]">
                              {donor.fullName}
                            </h3>
                            <p className="text-[11px] font-semibold text-slate-600">
                              {getWardLabelBn(donor.ward)} • {donor.areaName}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap justify-end gap-1">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              donor.source === "membership"
                                ? donor.membershipApproved
                                  ? "bg-emerald-100 text-emerald-900"
                                  : "bg-amber-100 text-amber-900"
                                : "bg-sky-100 text-sky-900"
                            }`}
                          >
                            {donor.source === "membership"
                              ? donor.membershipApproved
                                ? "NCP সদস্য"
                                : "সদস্য আবেদন (পেন্ডিং)"
                              : "স্বেচ্ছাসেবী"}
                          </span>

                          {donor.isPaused ? (
                            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                              বিরতিতে
                            </span>
                          ) : donor.eligibleNow ? (
                            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                              প্রস্তুত ✓
                            </span>
                          ) : (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              {toBengaliDigits(donor.daysUntilEligible)} দিন বিশ্রাম
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                        <span className="font-mono font-bold text-[#033F2D]">
                          {donor.mobile}
                        </span>
                        {donor.lastDonationDate && (
                          <span>
                            শেষ রক্তদান:{" "}
                            <strong>{donor.lastDonationDate}</strong>
                            {donor.nextEligibleDate
                              ? ` (পরবর্তী: ${donor.nextEligibleDate})`
                              : ""}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                      <a
                        href={`tel:${donor.mobileNormalized || donor.mobile}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#05513A] px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#033F2D]"
                      >
                        <PhoneCall className="h-3 w-3" />
                        <span>কল করুন</span>
                      </a>

                      <a
                        href={buildWaHref(
                          donor.whatsappNumber ||
                            donor.mobileNormalized ||
                            donor.mobile,
                          emergencyWa
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-3 w-3" />
                        <span>WhatsApp</span>
                      </a>

                      <button
                        type="button"
                        disabled={isDonating}
                        onClick={() => void handleMarkDonatedToday(donor)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-[#B21F2A] hover:bg-rose-100 disabled:opacity-60"
                      >
                        {isDonating ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <CalendarCheck2 className="h-3 w-3" />
                        )}
                        <span>আজ রক্ত দিয়েছেন</span>
                      </button>

                      {donor.source === "volunteer" && (
                        <button
                          type="button"
                          disabled={isPausing}
                          onClick={() => void handleTogglePause(donor)}
                          className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-60"
                          title={
                            donor.isPaused
                              ? "পুনরায় সক্রিয় করুন"
                              : "সাময়িক বিরতি দিন"
                          }
                        >
                          {donor.isPaused ? (
                            <>
                              <PlayCircle className="h-3.5 w-3.5 text-emerald-700" />
                              <span>সক্রিয়</span>
                            </>
                          ) : (
                            <>
                              <PauseCircle className="h-3.5 w-3.5 text-amber-700" />
                              <span>বিরতি</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
