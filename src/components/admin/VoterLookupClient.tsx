"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  MapPin,
  Printer,
  Search,
  SearchCheck,
  SlidersHorizontal,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type { VoterAreaRow, VoterRecordRow } from "@/lib/supabase/voters";
import { toBengaliDigits } from "@/lib/utils/bengali";

const WARD_LABELS: Record<number, string> = {
  17: "১৭নং পশ্চিম বাকলিয়া",
  18: "১৮নং পূর্ব বাকলিয়া",
  19: "১৯নং দক্ষিণ বাকলিয়া",
  35: "৩৫নং বক্সিরহাট",
};

const GENDER_LABELS: Record<string, { bn: string; cls: string }> = {
  male: { bn: "পুরুষ", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  female: { bn: "নারী", cls: "bg-pink-50 text-pink-700 border-pink-200" },
  hijra: { bn: "হিজড়া", cls: "bg-purple-50 text-purple-700 border-purple-200" },
};

export function VoterLookupClient({
  isConfigured,
  areas,
  initialParams,
}: {
  isConfigured: boolean;
  areas: VoterAreaRow[];
  initialParams?: {
    q?: string;
    voterNo?: string;
    name?: string;
    father?: string;
    mother?: string;
    address?: string;
    ward?: string;
  };
}) {
  const [q, setQ] = useState(initialParams?.q ?? "");
  const [voterNo, setVoterNo] = useState(initialParams?.voterNo ?? "");
  const [name, setName] = useState(initialParams?.name ?? "");
  const [father, setFather] = useState(initialParams?.father ?? "");
  const [mother, setMother] = useState(initialParams?.mother ?? "");
  const [address, setAddress] = useState(initialParams?.address ?? "");
  const [ward, setWard] = useState(initialParams?.ward ?? "");
  const [gender, setGender] = useState("");
  const [areaNo, setAreaNo] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      initialParams?.voterNo ||
        initialParams?.name ||
        initialParams?.father ||
        initialParams?.mother ||
        initialParams?.address
    )
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<VoterRecordRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [hasSearched, setHasSearched] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const wardTotals = useMemo(() => {
    const map: Record<number, number> = { 17: 0, 18: 0, 19: 0, 35: 0 };
    for (const a of areas) {
      map[a.ward] = (map[a.ward] ?? 0) + (a.total_voters ?? 0);
    }
    return map;
  }, [areas]);

  const grandTotal = useMemo(
    () => Object.values(wardTotals).reduce((s, n) => s + n, 0),
    [wardTotals]
  );

  const filteredAreas = useMemo(() => {
    if (!ward) return areas;
    return areas.filter((a) => String(a.ward) === ward);
  }, [areas, ward]);

  const runSearch = useCallback(
    async (
      targetPage = 1,
      overrides?: Partial<{
        q: string;
        voterNo: string;
        name: string;
        father: string;
        mother: string;
        address: string;
        ward: string;
        gender: string;
        areaNo: string;
      }>
    ) => {
      const vals = {
        q: overrides?.q ?? q,
        voterNo: overrides?.voterNo ?? voterNo,
        name: overrides?.name ?? name,
        father: overrides?.father ?? father,
        mother: overrides?.mother ?? mother,
        address: overrides?.address ?? address,
        ward: overrides?.ward ?? ward,
        gender: overrides?.gender ?? gender,
        areaNo: overrides?.areaNo ?? areaNo,
      };

      const params = new URLSearchParams();
      if (vals.q.trim()) params.set("q", vals.q.trim());
      if (vals.voterNo.trim()) params.set("voterNo", vals.voterNo.trim());
      if (vals.name.trim()) params.set("name", vals.name.trim());
      if (vals.father.trim()) params.set("father", vals.father.trim());
      if (vals.mother.trim()) params.set("mother", vals.mother.trim());
      if (vals.address.trim()) params.set("address", vals.address.trim());
      if (vals.ward) params.set("ward", vals.ward);
      if (vals.gender) params.set("gender", vals.gender);
      if (vals.areaNo) params.set("areaNo", vals.areaNo);
      params.set("page", String(targetPage));

      if (
        !vals.q.trim() &&
        !vals.voterNo.trim() &&
        !vals.name.trim() &&
        !vals.father.trim() &&
        !vals.mother.trim() &&
        !vals.address.trim() &&
        !vals.ward &&
        !vals.gender &&
        !vals.areaNo
      ) {
        setError("ভোটার আইডি, নাম, পিতা, মাতা, ঠিকানা অথবা ওয়ার্ড লিখুন।");
        return;
      }

      setLoading(true);
      setError(null);
      setHasSearched(true);
      try {
        const res = await fetch(`/api/admin/voters/search?${params.toString()}`);
        const json = (await res.json()) as {
          ok?: boolean;
          message?: string;
          rows?: VoterRecordRow[];
          total?: number;
          page?: number;
          pageSize?: number;
        };
        if (!res.ok || !json.ok) {
          setError(json.message || "অনুসন্ধানে ত্রুটি হয়েছে।");
          setRows([]);
          setTotal(0);
          return;
        }
        setRows(json.rows ?? []);
        setTotal(json.total ?? 0);
        setPage(json.page ?? targetPage);
        setPageSize(json.pageSize ?? 25);
      } catch {
        setError("সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।");
        setRows([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    },
    [q, voterNo, name, father, mother, address, ward, gender, areaNo]
  );

  // Auto-run search if launched from /admin/membership "ভোটার যাচাই" button
  useEffect(() => {
    if (!isConfigured) return;
    if (
      initialParams?.q ||
      initialParams?.voterNo ||
      initialParams?.name ||
      initialParams?.father ||
      initialParams?.mother ||
      initialParams?.address
    ) {
      void Promise.resolve().then(() => runSearch(1));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClear = () => {
    setQ("");
    setVoterNo("");
    setName("");
    setFather("");
    setMother("");
    setAddress("");
    setWard("");
    setGender("");
    setAreaNo("");
    setRows([]);
    setTotal(0);
    setPage(1);
    setError(null);
    setHasSearched(false);
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(text);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  const totalPages = Math.min(20, Math.max(1, Math.ceil(total / pageSize)));

  const printListUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (voterNo.trim()) params.set("voterNo", voterNo.trim());
    if (name.trim()) params.set("name", name.trim());
    if (father.trim()) params.set("father", father.trim());
    if (mother.trim()) params.set("mother", mother.trim());
    if (address.trim()) params.set("address", address.trim());
    if (ward) params.set("ward", ward);
    if (gender) params.set("gender", gender);
    if (areaNo) params.set("areaNo", areaNo);
    params.set("autoprint", "1");
    return `/admin/voter-print?${params.toString()}`;
  }, [q, voterNo, name, father, mother, address, ward, gender, areaNo]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#004D38] text-amber-300 shadow-sm">
            <SearchCheck className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-extrabold text-[#0D1B16] sm:text-xl">
              ভোটার তালিকা যাচাই (স্মার্ট সার্চ)
            </h1>
            <p className="text-xs text-slate-600">
              বাকলিয়া থানা • ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫ • মোট{" "}
              <strong>{toBengaliDigits(grandTotal || 155292)}</strong> ভোটার (শুধু সুপার এডমিন)
            </p>
          </div>
        </div>
      </div>

      {!isConfigured && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 sm:text-sm">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-extrabold">Supabase সংযোগ কনফিগার করা হয়নি</p>
            <p className="mt-1">
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
                SUPABASE_URL
              </code>{" "}
              এবং{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
                SUPABASE_SERVICE_ROLE_KEY
              </code>{" "}
              `.env.local` ও Vercel Environment Variables-এ যোগ করুন।
            </p>
          </div>
        </div>
      )}

      {/* Ward Summary Pills */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([17, 18, 19, 35] as const).map((w) => {
          const active = ward === String(w);
          return (
            <button
              key={w}
              type="button"
              onClick={() => {
                const next = active ? "" : String(w);
                setWard(next);
                setAreaNo("");
                if (hasSearched || next) {
                  void runSearch(1, { ward: next, areaNo: "" });
                }
              }}
              className={`rounded-2xl border px-3 py-2.5 text-left transition ${
                active
                  ? "border-[#004D38] bg-[#004D38] text-white shadow-sm"
                  : "border-[#DBE7E1] bg-white text-[#0D1B16] hover:border-[#006A4E]"
              }`}
            >
              <div className={`text-[11px] font-bold ${active ? "text-emerald-200" : "text-[#006A4E]"}`}>
                {WARD_LABELS[w]}
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-base font-extrabold tabular-nums">
                <Users className="h-3.5 w-3.5 opacity-75" />
                <span>{toBengaliDigits(wardTotals[w] || 0)}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Search Card */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(1);
        }}
        className="space-y-3 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#006A4E]" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ভোটার আইডি (বাংলা/ইংরেজি), নাম, পিতা, মাতা বা ঠিকানার যেকোনো শব্দ..."
              className="w-full rounded-2xl border border-[#DBE7E1] bg-[#F8FBFA] py-3 pl-10 pr-4 text-sm focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading || !isConfigured}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#006A4E] px-5 py-3 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#004D38] disabled:opacity-60 sm:flex-none"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              <span>খুঁজুন</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAdvanced((s) => !s)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border px-3.5 py-3 text-xs font-bold transition ${
                showAdvanced
                  ? "border-[#004D38] bg-[#004D38]/10 text-[#004D38]"
                  : "border-[#DBE7E1] bg-[#F4F8F6] text-slate-700 hover:border-[#006A4E]"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden sm:inline">বিস্তারিত</span>
            </button>
            {(hasSearched || q || voterNo || name || father || mother || address || ward || gender || areaNo) && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="রিসেট"
                className="inline-flex items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-3 py-3 text-xs font-bold text-[#C81E2B]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Advanced Multi-Field Search */}
        {showAdvanced && (
          <div className="grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              value={voterNo}
              onChange={(e) => setVoterNo(e.target.value)}
              placeholder="ভোটার নং (যেমন: ১৫১৬৪৪... বা 151644...)"
              className="rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3 py-2 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="নাম (পূর্ণ বা আংশিক)"
              className="rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3 py-2 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            />
            <input
              type="text"
              value={father}
              onChange={(e) => setFather(e.target.value)}
              placeholder="পিতার / স্বামীর নাম"
              className="rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3 py-2 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            />
            <input
              type="text"
              value={mother}
              onChange={(e) => setMother(e.target.value)}
              placeholder="মাতার নাম"
              className="rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3 py-2 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            />
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="ঠিকানার পূর্ণ বা যেকোনো শব্দ"
              className="rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3 py-2 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden sm:col-span-2"
            />
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3 py-2 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            >
              <option value="">সব লিঙ্গ</option>
              <option value="male">পুরুষ</option>
              <option value="female">নারী</option>
              <option value="hijra">হিজড়া</option>
            </select>
            <select
              value={areaNo}
              onChange={(e) => setAreaNo(e.target.value)}
              className="rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3 py-2 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            >
              <option value="">সব ভোটার এলাকা ({toBengaliDigits(filteredAreas.length)})</option>
              {filteredAreas.map((a) => (
                <option key={a.area_no} value={a.area_no}>
                  W{toBengaliDigits(a.ward)} • {a.area_name} ({toBengaliDigits(a.total_voters)})
                </option>
              ))}
            </select>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-900"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-[#E63946]" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Results */}
      {hasSearched && !loading && (
        <div className="rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#003B2A] sm:text-sm">
              <UserCheck className="h-4 w-4 text-[#006A4E]" />
              <span>
                ফলাফল পাওয়া গেছে:{" "}
                <strong className="text-[#006A4E]">{toBengaliDigits(total)}</strong> জন
                {total > pageSize && (
                  <span className="ml-1 font-normal text-slate-500">
                    (পৃষ্ঠা {toBengaliDigits(page)}/{toBengaliDigits(totalPages)})
                  </span>
                )}
              </span>
            </div>
            {rows.length > 0 && (
              <Link
                href={printListUrl}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004D38] px-3.5 py-2 text-xs font-extrabold text-white shadow-2xs transition hover:bg-[#003A2A]"
              >
                <Printer className="h-3.5 w-3.5 text-amber-300" />
                <span>
                  PDF / প্রিন্ট
                  {total > 500 ? " (প্রথম ৫০০)" : ""}
                </span>
              </Link>
            )}
          </div>

          {rows.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 sm:text-sm">
              কোনো ভোটার তথ্য মেলেনি — বানান কিছুটা কমিয়ে বা শুধু একটি শব্দ/ভোটার নম্বর দিয়ে চেষ্টা করুন।
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500">
                      <th className="py-2 pr-3">নাম ও ভোটার নং</th>
                      <th className="px-2 py-2">পিতা / স্বামী ও মাতা</th>
                      <th className="px-2 py-2">জন্মতারিখ / পেশা</th>
                      <th className="px-2 py-2">ওয়ার্ড ও এলাকা</th>
                      <th className="py-2 pl-2">ঠিকানা</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => {
                      const g = GENDER_LABELS[r.gender] ?? GENDER_LABELS.male;
                      return (
                        <tr key={r.id} className="align-top transition hover:bg-[#F4F8F6]">
                          <td className="py-3 pr-3">
                            <div className="font-extrabold text-[#0D1B16]">{r.name_bn}</div>
                            <div className="mt-1 flex items-center gap-1.5">
                              <span className="rounded bg-[#004D38]/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#004D38]">
                                {r.voter_no}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopy(r.voter_no)}
                                title="ভোটার নং কপি"
                                className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-[#004D38]"
                              >
                                {copiedId === r.voter_no ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                              <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-bold ${g.cls}`}>
                                {g.bn}
                              </span>
                            </div>
                          </td>
                          <td className="px-2 py-3 text-[11px] text-slate-700">
                            <div>
                              <span className="text-slate-400">পিতা:</span> {r.father_bn || "—"}
                            </div>
                            <div className="mt-0.5">
                              <span className="text-slate-400">মাতা:</span> {r.mother_bn || "—"}
                            </div>
                          </td>
                          <td className="px-2 py-3 text-[11px] text-slate-700">
                            <div className="font-mono font-semibold">{r.dob || "—"}</div>
                            <div className="mt-0.5 text-slate-500">{r.occupation_bn || "—"}</div>
                          </td>
                          <td className="px-2 py-3 text-[11px]">
                            <div className="font-bold text-[#006A4E]">
                              ওয়ার্ড {toBengaliDigits(r.ward)} • ক্রমিক {toBengaliDigits(r.serial_no)}
                            </div>
                            <div className="mt-0.5 text-slate-600">{r.area_name}</div>
                          </td>
                          <td className="max-w-[260px] py-3 pl-2 text-[11px] leading-relaxed text-slate-600">
                            <div>{r.address_bn || "—"}</div>
                            <Link
                              href={`/admin/voter-print?id=${r.id}&autoprint=1`}
                              target="_blank"
                              className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-[#DBE7E1] bg-white px-2 py-1 text-[10px] font-bold text-[#004D38] transition hover:border-[#006A4E] hover:bg-emerald-50"
                            >
                              <Printer className="h-3 w-3" />
                              <span>স্লিপ / PDF</span>
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="space-y-2.5 lg:hidden">
                {rows.map((r) => {
                  const g = GENDER_LABELS[r.gender] ?? GENDER_LABELS.male;
                  return (
                    <div
                      key={r.id}
                      className="rounded-2xl border border-[#DBE7E1] bg-[#FAFDFB] p-3.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-extrabold text-[#0D1B16]">{r.name_bn}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-[#004D38]/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#004D38]">
                              {r.voter_no}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopy(r.voter_no)}
                              className="inline-flex items-center gap-0.5 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#004D38] ring-1 ring-slate-200"
                            >
                              {copiedId === r.voter_no ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}
                              <span>কপি</span>
                            </button>
                            <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-bold ${g.cls}`}>
                              {g.bn}
                            </span>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#004D38]">
                          W{toBengaliDigits(r.ward)}
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] text-slate-700">
                        <div>
                          <span className="text-slate-400">পিতা: </span>
                          {r.father_bn || "—"}
                        </div>
                        <div>
                          <span className="text-slate-400">মাতা: </span>
                          {r.mother_bn || "—"}
                        </div>
                        <div>
                          <span className="text-slate-400">জন্ম: </span>
                          <span className="font-mono">{r.dob || "—"}</span>
                        </div>
                        <div>
                          <span className="text-slate-400">পেশা: </span>
                          {r.occupation_bn || "—"}
                        </div>
                      </div>

                      <div className="mt-2 flex items-start justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-600">
                        <div className="flex min-w-0 items-start gap-1">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E63946]" />
                          <span>
                            <strong>{r.area_name}</strong> — {r.address_bn || "—"}
                          </span>
                        </div>
                        <Link
                          href={`/admin/voter-print?id=${r.id}&autoprint=1`}
                          target="_blank"
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#DBE7E1] bg-white px-2 py-1 text-[10px] font-bold text-[#004D38]"
                        >
                          <Printer className="h-3 w-3" />
                          <span>PDF</span>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                  <button
                    type="button"
                    disabled={page <= 1 || loading}
                    onClick={() => void runSearch(page - 1)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#DBE7E1] px-3 py-1.5 font-bold text-[#004D38] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>আগের পাতা</span>
                  </button>
                  <span className="font-bold text-slate-600">
                    {toBengaliDigits(page)} / {toBengaliDigits(totalPages)}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages || loading}
                    onClick={() => void runSearch(page + 1)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#DBE7E1] px-3 py-1.5 font-bold text-[#004D38] disabled:opacity-40"
                  >
                    <span>পরের পাতা</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
