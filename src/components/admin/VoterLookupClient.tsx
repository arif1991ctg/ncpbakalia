"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  Loader2,
  MapPin,
  Printer,
  Search,
  SearchCheck,
  Sparkles,
  UserCheck,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  getFoldedHighlightSegments,
  type VoterAreaRow,
  type VoterMatchTier,
  type VoterRecordRow,
  type VoterSearchMode,
} from "@/lib/supabase/voters";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

const WARD_META: Record<number, { label: string; short: string }> = {
  17: { label: "১৭নং পশ্চিম বাকলিয়া", short: "পশ্চিম বাকলিয়া" },
  18: { label: "১৮নং পূর্ব বাকলিয়া", short: "পূর্ব বাকলিয়া" },
  19: { label: "১৯নং দক্ষিণ বাকলিয়া", short: "দক্ষিণ বাকলিয়া" },
  35: { label: "৩৫নং বক্সিরহাট", short: "বক্সিরহাট" },
};

const GENDER_LABELS: Record<string, { bn: string; cls: string }> = {
  male: { bn: "পুরুষ", cls: "border-sky-200 bg-sky-50 text-sky-700" },
  female: { bn: "নারী", cls: "border-rose-200 bg-rose-50 text-rose-700" },
  hijra: { bn: "হিজড়া", cls: "border-purple-200 bg-purple-50 text-purple-700" },
};

const FIELD_BADGE_LABELS: Record<string, string> = {
  voter_no: "ভোটার নং",
  name: "নাম",
  father: "পিতা",
  mother: "মাতা",
  dob: "জন্মতারিখ",
  address: "ঠিকানা",
  search: "সাধারণ মিল",
  fuzzy: "বানান সাদৃশ্য",
};

interface ParsedSummary {
  nameTokens: string[];
  fatherTokens: string[];
  motherTokens: string[];
  addressTokens: string[];
  qTokens: string[];
  voterNo: string;
  dobLabel?: string;
  ignoredHonorifics: string[];
}

function HighlightedText({
  text,
  tokens,
  fallback = "—",
}: {
  text: string | null | undefined;
  tokens?: string[];
  fallback?: string;
}) {
  if (!text) return <span>{fallback}</span>;
  const segments = getFoldedHighlightSegments(text, tokens);
  return (
    <>
      {segments.map((seg, i) =>
        seg.hit ? (
          <mark
            key={i}
            className="rounded-[4px] bg-amber-200/85 px-0.5 font-bold text-[#0D1B16]"
          >
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        )
      )}
    </>
  );
}

function MatchTierBadge({
  tier,
  matchedCount,
  totalTerms,
}: {
  tier?: VoterMatchTier;
  matchedCount?: number;
  totalTerms?: number;
}) {
  if (!tier || tier === "filter") return null;

  const ratio =
    totalTerms && totalTerms > 0 && matchedCount !== undefined
      ? ` ${toBengaliDigits(matchedCount)}/${toBengaliDigits(totalTerms)}`
      : "";

  if (tier === "exact") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-2xs">
        <Check className="h-2.5 w-2.5 stroke-[3]" />
        <span>সম্পূর্ণ মিল</span>
      </span>
    );
  }
  if (tier === "strong") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-extrabold text-teal-800">
        <Zap className="h-2.5 w-2.5" />
        <span>ভালো মিল{ratio}</span>
      </span>
    );
  }
  if (tier === "fuzzy") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
        <Sparkles className="h-2.5 w-2.5" />
        <span>বানান সাদৃশ্য</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-800">
      <span>আংশিক মিল{ratio}</span>
    </span>
  );
}

function formatVoterSummaryText(r: VoterRecordRow): string {
  const g = GENDER_LABELS[r.gender]?.bn ?? r.gender;
  return [
    `নাম: ${r.name_bn}`,
    `ভোটার নং: ${r.voter_no} (${g})`,
    `পিতা/স্বামী: ${r.father_bn || "—"}`,
    `মাতা: ${r.mother_bn || "—"}`,
    `জন্মতারিখ: ${r.dob || "—"} | পেশা: ${r.occupation_bn || "—"}`,
    `ওয়ার্ড: ${toBengaliDigits(r.ward)} | ক্রমিক: ${toBengaliDigits(r.serial_no)} | এলাকা: ${r.area_name}`,
    `ঠিকানা: ${r.address_bn || "—"}`,
  ].join("\n");
}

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
    dob?: string;
    ward?: string;
  };
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? n.toLocaleString("en-IN") : toBengaliDigits(n));
  const [q, setQ] = useState(initialParams?.q ?? "");
  const [voterNo, setVoterNo] = useState(initialParams?.voterNo ?? "");
  const [name, setName] = useState(initialParams?.name ?? "");
  const [father, setFather] = useState(initialParams?.father ?? "");
  const [mother, setMother] = useState(initialParams?.mother ?? "");
  const [address, setAddress] = useState(initialParams?.address ?? "");
  const [dob, setDob] = useState(initialParams?.dob ?? "");
  const [ward, setWard] = useState(initialParams?.ward ?? "");
  const [gender, setGender] = useState("");
  const [areaNo, setAreaNo] = useState("");
  const [mode, setMode] = useState<VoterSearchMode>("smart");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<VoterRecordRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [parsedSummary, setParsedSummary] = useState<ParsedSummary | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const omniInputRef = useRef<HTMLInputElement | null>(null);

  // Keyboard shortcut: "/" focuses main search input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      e.preventDefault();
      omniInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const stats = useMemo(() => {
    const wardTotals: Record<number, { voters: number; areas: number }> = {
      17: { voters: 0, areas: 0 },
      18: { voters: 0, areas: 0 },
      19: { voters: 0, areas: 0 },
      35: { voters: 0, areas: 0 },
    };
    let male = 0;
    let female = 0;
    let hijra = 0;
    for (const a of areas) {
      if (!wardTotals[a.ward]) wardTotals[a.ward] = { voters: 0, areas: 0 };
      wardTotals[a.ward].voters += a.total_voters ?? 0;
      wardTotals[a.ward].areas += 1;
      male += a.male_voters ?? 0;
      female += a.female_voters ?? 0;
      hijra += a.hijra_voters ?? 0;
    }
    const grandTotal = Object.values(wardTotals).reduce((s, x) => s + x.voters, 0);
    const maxWard = Math.max(1, ...Object.values(wardTotals).map((x) => x.voters));
    return { wardTotals, grandTotal, maxWard, male, female, hijra };
  }, [areas]);

  const filteredAreas = useMemo(() => {
    if (!ward) return areas;
    return areas.filter((a) => String(a.ward) === ward);
  }, [areas, ward]);

  const pageTierStats = useMemo(() => {
    const counts = { exact: 0, strong: 0, partial: 0, fuzzy: 0 };
    for (const r of rows) {
      if (r.match_tier === "exact") counts.exact += 1;
      else if (r.match_tier === "strong") counts.strong += 1;
      else if (r.match_tier === "partial") counts.partial += 1;
      else if (r.match_tier === "fuzzy") counts.fuzzy += 1;
    }
    return counts;
  }, [rows]);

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
        dob: string;
        ward: string;
        gender: string;
        areaNo: string;
        mode: VoterSearchMode;
      }>
    ) => {
      const vals = {
        q: overrides?.q ?? q,
        voterNo: overrides?.voterNo ?? voterNo,
        name: overrides?.name ?? name,
        father: overrides?.father ?? father,
        mother: overrides?.mother ?? mother,
        address: overrides?.address ?? address,
        dob: overrides?.dob ?? dob,
        ward: overrides?.ward ?? ward,
        gender: overrides?.gender ?? gender,
        areaNo: overrides?.areaNo ?? areaNo,
        mode: overrides?.mode ?? mode,
      };

      const params = new URLSearchParams();
      if (vals.q.trim()) params.set("q", vals.q.trim());
      if (vals.voterNo.trim()) params.set("voterNo", vals.voterNo.trim());
      if (vals.name.trim()) params.set("name", vals.name.trim());
      if (vals.father.trim()) params.set("father", vals.father.trim());
      if (vals.mother.trim()) params.set("mother", vals.mother.trim());
      if (vals.address.trim()) params.set("address", vals.address.trim());
      if (vals.dob.trim()) params.set("dob", vals.dob.trim());
      if (vals.ward) params.set("ward", vals.ward);
      if (vals.gender) params.set("gender", vals.gender);
      if (vals.areaNo) params.set("areaNo", vals.areaNo);
      params.set("mode", vals.mode);
      params.set("page", String(targetPage));

      if (
        !vals.q.trim() &&
        !vals.voterNo.trim() &&
        !vals.name.trim() &&
        !vals.father.trim() &&
        !vals.mother.trim() &&
        !vals.address.trim() &&
        !vals.dob.trim() &&
        !vals.ward &&
        !vals.gender &&
        !vals.areaNo
      ) {
        setError("ভোটার আইডি, নাম, পিতা, মাতা, জন্মতারিখ, ঠিকানা অথবা ওয়ার্ড লিখুন।");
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
          elapsedMs?: number;
          parsedSummary?: ParsedSummary;
        };
        if (!res.ok || !json.ok) {
          setError(json.message || "অনুসন্ধানে ত্রুটি হয়েছে।");
          setRows([]);
          setTotal(0);
          setParsedSummary(null);
          setElapsedMs(null);
          return;
        }
        setRows(json.rows ?? []);
        setTotal(json.total ?? 0);
        setPage(json.page ?? targetPage);
        setPageSize(json.pageSize ?? 25);
        setElapsedMs(typeof json.elapsedMs === "number" ? json.elapsedMs : null);
        setParsedSummary(json.parsedSummary ?? null);
      } catch {
        setError("সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।");
        setRows([]);
        setTotal(0);
        setParsedSummary(null);
        setElapsedMs(null);
      } finally {
        setLoading(false);
      }
    },
    [q, voterNo, name, father, mother, address, dob, ward, gender, areaNo, mode]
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
      initialParams?.address ||
      initialParams?.dob
    ) {
      void Promise.resolve().then(() => runSearch(1, { mode: "smart" }));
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
    setDob("");
    setWard("");
    setGender("");
    setAreaNo("");
    setRows([]);
    setTotal(0);
    setPage(1);
    setElapsedMs(null);
    setParsedSummary(null);
    setError(null);
    setHasSearched(false);
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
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
    if (dob.trim()) params.set("dob", dob.trim());
    if (ward) params.set("ward", ward);
    if (gender) params.set("gender", gender);
    if (areaNo) params.set("areaNo", areaNo);
    params.set("mode", mode);
    params.set("autoprint", "1");
    return `/admin/voter-print?${params.toString()}`;
  }, [q, voterNo, name, father, mother, address, dob, ward, gender, areaNo, mode]);

  const hasAnyInput = Boolean(
    hasSearched ||
      q ||
      voterNo ||
      name ||
      father ||
      mother ||
      address ||
      dob ||
      ward ||
      gender ||
      areaNo
  );

  return (
    <div className="space-y-4">
      {/* Modern Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-[linear-gradient(125deg,#023224_0%,#05553C_52%,#033E2C_100%)] p-5 text-white shadow-md shadow-emerald-950/15 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-400/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-14 left-1/3 h-40 w-40 rounded-full bg-amber-300/10 blur-2xl"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/12 text-amber-300 ring-1 ring-white/20 backdrop-blur-xs">
              <SearchCheck className="h-6 w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">
                  {isEn ? "Voter List Verification" : "ভোটার তালিকা যাচাই"}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/20 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-200 ring-1 ring-amber-300/30">
                  <Sparkles className="h-3 w-3" />
                  <span>{isEn ? "Smart Search" : "স্মার্ট সার্চ"}</span>
                </span>
              </div>
              <p className="mt-0.5 text-xs text-emerald-100/90 sm:text-[13px]">
                {isEn
                  ? "Bakalia Thana • Wards 17, 18, 19 & 35 • Matches partial words & Bengali spelling variants automatically"
                  : "বাকলিয়া থানা • ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫ • যেকোনো একটা শব্দ বা বানান-সাদৃশ্য মিললেই ফলাফল দেখাবে"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <div className="rounded-2xl bg-white/10 px-3.5 py-2 ring-1 ring-white/15 backdrop-blur-xs">
              <div className="text-[10px] font-semibold text-emerald-200">
                {isEn ? "Total Voters" : "মোট ভোটার"}
              </div>
              <div className="text-base font-black tabular-nums">
                {fmt(stats.grandTotal || 153365)}
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 px-3.5 py-2 ring-1 ring-white/15 backdrop-blur-xs">
              <div className="text-[10px] font-semibold text-emerald-200">
                {isEn ? "Male / Female" : "পুরুষ / নারী"}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs font-extrabold tabular-nums">
                <span className="text-sky-200">{fmt(stats.male)}</span>
                <span className="opacity-40">/</span>
                <span className="text-rose-200">{fmt(stats.female)}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {!isConfigured && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 sm:text-sm">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-extrabold">
              {isEn
                ? "Supabase Connection Not Configured"
                : "Supabase সংযোগ কনফিগার করা হয়নি"}
            </p>
            <p className="mt-1">
              {isEn ? "Add " : ""}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
                SUPABASE_URL
              </code>{" "}
              {isEn ? "and " : "এবং "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
                SUPABASE_SERVICE_ROLE_KEY
              </code>{" "}
              {isEn
                ? "in `.env.local` and Vercel Environment Variables."
                : "`.env.local` ও Vercel Environment Variables-এ যোগ করুন।"}
            </p>
          </div>
        </div>
      )}

      {/* Interactive Ward Filter Cards with Share Bars */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {([17, 18, 19, 35] as const).map((w) => {
          const active = ward === String(w);
          const info = stats.wardTotals[w] ?? { voters: 0, areas: 0 };
          const pct = Math.max(8, Math.round((info.voters / stats.maxWard) * 100));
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
              className={`group relative overflow-hidden rounded-2xl border p-3 text-left transition ${
                active
                  ? "border-[#004D38] bg-[#004D38] text-white shadow-md shadow-emerald-950/15 ring-2 ring-emerald-400/40"
                  : "border-[#DBE7E1] bg-white text-[#0D1B16] shadow-2xs hover:border-[#006A4E] hover:shadow-xs"
              }`}
            >
              <div className="flex items-start justify-between gap-1">
                <div
                  className={`text-[11px] font-bold ${
                    active ? "text-emerald-200" : "text-[#006A4E]"
                  }`}
                >
                  {WARD_META[w].label}
                </div>
                {active && (
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-300 text-[#033628]">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-1">
                <span className="inline-flex items-center gap-1 text-base font-black tabular-nums sm:text-lg">
                  <Users className="h-3.5 w-3.5 opacity-70" />
                  {toBengaliDigits(info.voters)}
                </span>
                <span
                  className={`text-[10px] font-semibold ${
                    active ? "text-emerald-200/80" : "text-slate-400"
                  }`}
                >
                  {toBengaliDigits(info.areas)} এলাকা
                </span>
              </div>
              <div
                className={`mt-2 h-1.5 w-full overflow-hidden rounded-full ${
                  active ? "bg-white/15" : "bg-emerald-50"
                }`}
              >
                <div
                  className={`h-full rounded-full transition-all ${
                    active ? "bg-amber-300" : "bg-[#006A4E]"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Unified Smart Search Studio */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(1);
        }}
        className="space-y-3 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-5"
      >
        {/* Top Mode Toggle + Shortcut Hint */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="ম্যাচ মোড"
            className="grid w-full grid-cols-2 gap-1 rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] p-1 sm:inline-flex sm:w-auto"
          >
            <button
              type="button"
              onClick={() => {
                setMode("smart");
                if (hasSearched && mode !== "smart") {
                  void runSearch(1, { mode: "smart" });
                }
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-extrabold whitespace-nowrap transition sm:gap-1.5 sm:px-3 sm:text-xs ${
                mode === "smart"
                  ? "bg-[#004D38] text-white shadow-2xs"
                  : "text-slate-600 hover:text-[#004D38]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isEn ? "Smart Match (Any)" : "স্মার্ট মিল (যেকোনোটি)"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("strict");
                if (hasSearched && mode !== "strict") {
                  void runSearch(1, { mode: "strict" });
                }
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-extrabold whitespace-nowrap transition sm:gap-1.5 sm:px-3 sm:text-xs ${
                mode === "strict"
                  ? "bg-[#004D38] text-white shadow-2xs"
                  : "text-slate-600 hover:text-[#004D38]"
              }`}
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>{isEn ? "Exact Match (All)" : "সব মিল (নির্ভুল)"}</span>
            </button>
          </div>

          <span className="hidden text-[11px] font-medium text-slate-500 sm:inline">
            {isEn ? (
              <>
                Tip: Press{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">
                  /
                </code>{" "}
                to quick-search •{" "}
                <strong className="text-[#004D38]">মোঃ / মো: / ঈ / ী / ণ</strong>{" "}
                auto-normalized
              </>
            ) : (
              <>
                টিপ: <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">/</code> চেপে দ্রুত সার্চ •{" "}
                <strong className="text-[#004D38]">মোঃ / মো: / ঈ / ী / ণ</strong> স্বয়ংক্রিয়ভাবে মিলে যায়
              </>
            )}
          </span>
        </div>

        {/* Main Omni Search Row */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#006A4E]" />
            <input
              ref={omniInputRef}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={
                isEn
                  ? "Search by name, father, mother, DOB, voter no, or address..."
                  : "নাম, পিতা, মাতা, জন্মতারিখ, ভোটার নং বা ঠিকানা একসাথে লিখুন..."
              }
              className="w-full rounded-2xl border-2 border-[#DBE7E1] bg-[#F8FBFA] py-3 pl-11 pr-4 text-sm font-medium text-[#0D1B16] transition placeholder:text-slate-400 focus:border-[#006A4E] focus:bg-white focus:outline-hidden focus:ring-4 focus:ring-emerald-500/10"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading || !isConfigured}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#006A4E] px-5 py-3 text-sm font-extrabold text-white shadow-sm shadow-emerald-900/15 transition hover:bg-[#004D38] active:scale-[0.98] disabled:opacity-60 sm:flex-none"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              <span>{isEn ? "Search" : "খুঁজুন"}</span>
            </button>
            {hasAnyInput && (
              <button
                type="button"
                onClick={handleClear}
                aria-label={isEn ? "Reset" : "রিসেট"}
                title={isEn ? "Reset all filters" : "সব রিসেট করুন"}
                className="inline-flex items-center justify-center gap-1 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-bold text-[#C81E2B] transition hover:bg-red-100"
              >
                <X className="h-4 w-4" />
                <span className="sm:hidden">{isEn ? "Reset" : "রিসেট"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Helpful Inline Format Example Strip */}
        {!hasSearched && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
            <span className="font-bold text-slate-600">উদাহরণ:</span>
            <button
              type="button"
              onClick={() => {
                const ex = "মোঃ আরিফ মাঈনুদ্দীন father মোঃ আকবর আলী";
                setQ(ex);
                if (isConfigured) void runSearch(1, { q: ex, mode: "smart" });
              }}
              className="rounded-full border border-[#DBE7E1] bg-[#F7FAF8] px-2.5 py-0.5 font-medium text-[#004D38] transition hover:border-[#006A4E] hover:bg-emerald-50"
            >
              নাম + father পিতার নাম
            </button>
          </div>
        )}

        {/* Always-Visible Structured Multi-Field Search Panel (Mobile + Desktop) */}
        <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#E4EEE9] bg-[#F8FBFA] p-3 sm:p-4 lg:grid-cols-4">
          <label className="col-span-2 space-y-1 lg:col-span-1">
            <span className="block text-[10px] font-bold text-slate-500">
              ভোটারের নাম
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="পূর্ণ বা আংশিক নাম"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs font-medium focus:border-[#006A4E] focus:outline-hidden"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[10px] font-bold text-slate-500">
              পিতা / স্বামীর নাম
            </span>
            <input
              type="text"
              value={father}
              onChange={(e) => setFather(e.target.value)}
              placeholder="পিতা বা স্বামীর নাম"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs font-medium focus:border-[#006A4E] focus:outline-hidden"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[10px] font-bold text-slate-500">
              মাতার নাম
            </span>
            <input
              type="text"
              value={mother}
              onChange={(e) => setMother(e.target.value)}
              placeholder="মাতার নাম"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs font-medium focus:border-[#006A4E] focus:outline-hidden"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[10px] font-bold text-slate-500">
              ভোটার নম্বর (বাংলা/ইংরেজি)
            </span>
            <input
              type="text"
              value={voterNo}
              onChange={(e) => setVoterNo(e.target.value)}
              placeholder="১৫১৬৪৪... বা 151644..."
              className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs font-medium focus:border-[#006A4E] focus:outline-hidden"
            />
          </label>
          <div className="space-y-1">
            <label
              htmlFor="voter-dob-input"
              className="block text-[10px] font-bold text-slate-500"
            >
              জন্মতারিখ (DOB)
            </label>
            <div className="relative">
              <input
                id="voter-dob-input"
                type="text"
                inputMode="numeric"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                placeholder="১৫/০৬/১৯৮৭ বা ১৯৮৭"
                className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2 pl-3 pr-8 text-xs font-medium focus:border-[#006A4E] focus:outline-hidden"
              />
              <span
                title="ক্যালেন্ডার থেকে জন্মতারিখ বাছাই"
                className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-emerald-50 hover:text-[#006A4E]"
              >
                <Calendar className="h-3.5 w-3.5" />
                <input
                  type="date"
                  aria-label="ক্যালেন্ডার থেকে জন্মতারিখ বাছাই"
                  min="1900-01-01"
                  max="2015-12-31"
                  value={
                    /^\d{2}\/\d{2}\/\d{4}$/.test(dob.trim())
                      ? `${dob.trim().slice(6, 10)}-${dob.trim().slice(3, 5)}-${dob.trim().slice(0, 2)}`
                      : ""
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
                      setDob(
                        `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}`
                      );
                    }
                  }}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </span>
            </div>
          </div>
          <label className="col-span-2 space-y-1 lg:col-span-1">
            <span className="block text-[10px] font-bold text-slate-500">
              ঠিকানা / এলাকার শব্দ
            </span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="রাস্তা, বাড়ি, মহল্লা বা এলাকা"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs font-medium focus:border-[#006A4E] focus:outline-hidden"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[10px] font-bold text-slate-500">লিঙ্গ</span>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs font-medium focus:border-[#006A4E] focus:outline-hidden"
            >
              <option value="">সব লিঙ্গ</option>
              <option value="male">পুরুষ</option>
              <option value="female">নারী</option>
              <option value="hijra">হিজড়া</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-[10px] font-bold text-slate-500">
              ভোটার এলাকা
            </span>
            <select
              value={areaNo}
              onChange={(e) => setAreaNo(e.target.value)}
              className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs font-medium focus:border-[#006A4E] focus:outline-hidden"
            >
              <option value="">
                সব এলাকা ({toBengaliDigits(filteredAreas.length)})
              </option>
              {filteredAreas.map((a) => (
                <option key={a.area_no} value={a.area_no}>
                  W{toBengaliDigits(a.ward)} • {a.area_name} (
                  {toBengaliDigits(a.total_voters)})
                </option>
              ))}
            </select>
          </label>
          <div className="col-span-2 pt-0.5 sm:hidden">
            <button
              type="submit"
              disabled={loading || !isConfigured}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#004D38] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#003A2A] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Search className="h-3.5 w-3.5" />
              )}
              <span>ফিল্ড অনুযায়ী খুঁজুন</span>
            </button>
          </div>
        </div>

        {/* Active Parsed Terms Transparency Bar */}
        {parsedSummary &&
          (parsedSummary.voterNo ||
            parsedSummary.dobLabel ||
            parsedSummary.nameTokens.length > 0 ||
            parsedSummary.fatherTokens.length > 0 ||
            parsedSummary.motherTokens.length > 0 ||
            parsedSummary.addressTokens.length > 0 ||
            parsedSummary.qTokens.length > 0 ||
            parsedSummary.ignoredHonorifics.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 text-[11px]">
              <span className="font-bold text-slate-500">যা খোঁজা হচ্ছে:</span>
              {parsedSummary.voterNo && (
                <span className="rounded-full bg-[#004D38]/10 px-2 py-0.5 font-mono font-bold text-[#004D38]">
                  আইডি: {parsedSummary.voterNo}
                </span>
              )}
              {parsedSummary.dobLabel && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 font-mono font-bold text-amber-900 ring-1 ring-amber-200">
                  জন্মতারিখ: {parsedSummary.dobLabel}
                </span>
              )}
              {parsedSummary.nameTokens.length > 0 && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-[#004D38] ring-1 ring-emerald-200">
                  নাম: {parsedSummary.nameTokens.join(", ")}
                </span>
              )}
              {parsedSummary.fatherTokens.length > 0 && (
                <span className="rounded-full bg-sky-50 px-2 py-0.5 font-semibold text-sky-800 ring-1 ring-sky-200">
                  পিতা: {parsedSummary.fatherTokens.join(", ")}
                </span>
              )}
              {parsedSummary.motherTokens.length > 0 && (
                <span className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-800 ring-1 ring-rose-200">
                  মাতা: {parsedSummary.motherTokens.join(", ")}
                </span>
              )}
              {parsedSummary.addressTokens.length > 0 && (
                <span className="rounded-full bg-violet-50 px-2 py-0.5 font-semibold text-violet-800 ring-1 ring-violet-200">
                  ঠিকানা: {parsedSummary.addressTokens.join(", ")}
                </span>
              )}
              {parsedSummary.qTokens.length > 0 && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                  শব্দ: {parsedSummary.qTokens.join(", ")}
                </span>
              )}
              {parsedSummary.ignoredHonorifics.length > 0 && (
                <span
                  title="ভোটার তালিকায় ভিন্ন ভিন্ন বানানে থাকায় এই উপসর্গগুলো বাদ দিয়ে স্মার্ট ম্যাচ করা হয়েছে"
                  className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800 ring-1 ring-amber-200"
                >
                  নমনীয় উপসর্গ: {parsedSummary.ignoredHonorifics.join(", ")}
                </span>
              )}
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

      {/* Smooth Skeleton Loading State */}
      {loading && (
        <div className="space-y-2.5 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-5">
          <div className="h-5 w-48 animate-pulse rounded-lg bg-slate-100" />
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-18 w-full animate-pulse rounded-2xl bg-slate-100/80"
            />
          ))}
        </div>
      )}

      {/* Results Panel */}
      {hasSearched && !loading && (
        <div className="rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-5">
          {/* Summary & Tier Breakdown Header */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#003B2A] sm:text-sm">
                <UserCheck className="h-4 w-4 text-[#006A4E]" />
                <span>
                  মোট ফলাফল:{" "}
                  <strong className="text-[#006A4E]">{toBengaliDigits(total)}</strong> জন
                </span>
              </div>

              {elapsedMs !== null && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 tabular-nums">
                  {toBengaliDigits(elapsedMs)} মি.সে.
                </span>
              )}

              {pageTierStats.exact > 0 && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                  সম্পূর্ণ: {toBengaliDigits(pageTierStats.exact)}
                </span>
              )}
              {pageTierStats.strong > 0 && (
                <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800 ring-1 ring-teal-200">
                  ভালো মিল: {toBengaliDigits(pageTierStats.strong)}
                </span>
              )}
              {pageTierStats.partial > 0 && (
                <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-800 ring-1 ring-sky-200">
                  আংশিক: {toBengaliDigits(pageTierStats.partial)}
                </span>
              )}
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

          {/* Fuzzy Notice Banner */}
          {pageTierStats.fuzzy > 0 && (
            <div className="mb-3 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                হুবহু বানানে মেলেনি — বানান সাদৃশ্য অনুযায়ী কাছাকাছি ভোটারদের তালিকা দেখানো হচ্ছে।
              </span>
            </div>
          )}

          {rows.length === 0 ? (
            <div className="space-y-3 py-10 text-center">
              <p className="text-xs font-semibold text-slate-600 sm:text-sm">
                কোনো ভোটার তথ্য মেলেনি।
              </p>
              {mode === "strict" ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode("smart");
                    void runSearch(1, { mode: "smart" });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-[#006A4E] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#004D38]"
                >
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <span>যেকোনো মিলসহ স্মার্ট সার্চ করুন</span>
                </button>
              ) : (
                <p className="text-[11px] text-slate-500">
                  আরও কম শব্দ, শুধু নাম বা শুধু ভোটার নম্বরের অংশ দিয়ে চেষ্টা করুন।
                </p>
              )}
            </div>
          ) : (
            <>
              {/* Desktop High-Clarity Table */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500">
                      <th className="py-2.5 pr-3">মিল ও ভোটার তথ্য</th>
                      <th className="px-2 py-2.5">পিতা / স্বামী ও মাতা</th>
                      <th className="px-2 py-2.5">জন্মতারিখ / পেশা</th>
                      <th className="px-2 py-2.5">ওয়ার্ড ও এলাকা</th>
                      <th className="py-2.5 pl-2">ঠিকানা ও অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => {
                      const g = GENDER_LABELS[r.gender] ?? GENDER_LABELS.male;
                      const fieldChips = (r.matched_fields ?? []).filter(
                        (f) => f in FIELD_BADGE_LABELS
                      );
                      return (
                        <tr
                          key={r.id}
                          className={`align-top transition hover:bg-[#F3F8F5] ${
                            r.match_tier === "exact" ? "bg-emerald-50/40" : ""
                          }`}
                        >
                          <td className="py-3 pr-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <MatchTierBadge
                                tier={r.match_tier}
                                matchedCount={r.matched_count}
                                totalTerms={r.total_terms}
                              />
                              {fieldChips.slice(0, 4).map((f) => (
                                <span
                                  key={f}
                                  className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600"
                                >
                                  {FIELD_BADGE_LABELS[f]} ✓
                                </span>
                              ))}
                            </div>
                            <div className="mt-1.5 text-[13px] font-extrabold text-[#0D1B16]">
                              <HighlightedText
                                text={r.name_bn}
                                tokens={r.matched_tokens}
                              />
                            </div>
                            <div className="mt-1 flex items-center gap-1.5">
                              <span className="rounded bg-[#004D38]/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#004D38]">
                                <HighlightedText
                                  text={r.voter_no}
                                  tokens={r.matched_tokens}
                                />
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopy(r.voter_no, `id-${r.id}`)}
                                title="ভোটার নং কপি"
                                className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-[#004D38]"
                              >
                                {copiedKey === `id-${r.id}` ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <span
                                className={`rounded-full border px-1.5 py-0.5 text-[10px] font-bold ${g.cls}`}
                              >
                                {g.bn}
                              </span>
                            </div>
                          </td>
                          <td className="px-2 py-3 text-[11px] text-slate-700">
                            <div>
                              <span className="text-slate-400">পিতা: </span>
                              <HighlightedText
                                text={r.father_bn}
                                tokens={r.matched_tokens}
                              />
                            </div>
                            <div className="mt-1">
                              <span className="text-slate-400">মাতা: </span>
                              <HighlightedText
                                text={r.mother_bn}
                                tokens={r.matched_tokens}
                              />
                            </div>
                          </td>
                          <td className="px-2 py-3 text-[11px] text-slate-700">
                            <div className="font-mono font-semibold">
                              <HighlightedText
                                text={r.dob}
                                tokens={r.matched_tokens}
                              />
                            </div>
                            <div className="mt-1 text-slate-500">
                              {r.occupation_bn || "—"}
                            </div>
                          </td>
                          <td className="px-2 py-3 text-[11px]">
                            <div className="font-bold text-[#006A4E]">
                              ওয়ার্ড {toBengaliDigits(r.ward)} • ক্রমিক{" "}
                              {toBengaliDigits(r.serial_no)}
                            </div>
                            <div className="mt-1 text-slate-600">
                              <HighlightedText
                                text={r.area_name}
                                tokens={r.matched_tokens}
                              />
                            </div>
                          </td>
                          <td className="max-w-[270px] py-3 pl-2 text-[11px] leading-relaxed text-slate-600">
                            <div>
                              <HighlightedText
                                text={r.address_bn}
                                tokens={r.matched_tokens}
                              />
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopy(
                                    formatVoterSummaryText(r),
                                    `full-${r.id}`
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#DBE7E1] bg-white px-2 py-1 text-[10px] font-bold text-slate-700 transition hover:border-[#006A4E] hover:text-[#004D38]"
                              >
                                {copiedKey === `full-${r.id}` ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-600" />
                                    <span>কপি হয়েছে</span>
                                  </>
                                ) : (
                                  <>
                                    <ClipboardList className="h-3 w-3" />
                                    <span>তথ্য কপি</span>
                                  </>
                                )}
                              </button>
                              <Link
                                href={`/admin/voter-print?id=${r.id}&autoprint=1`}
                                target="_blank"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#DBE7E1] bg-white px-2 py-1 text-[10px] font-bold text-[#004D38] transition hover:border-[#006A4E] hover:bg-emerald-50"
                              >
                                <Printer className="h-3 w-3" />
                                <span>স্লিপ / PDF</span>
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Modern Stacked Cards */}
              <div className="space-y-2.5 lg:hidden">
                {rows.map((r) => {
                  const g = GENDER_LABELS[r.gender] ?? GENDER_LABELS.male;
                  const fieldChips = (r.matched_fields ?? []).filter(
                    (f) => f in FIELD_BADGE_LABELS
                  );
                  return (
                    <div
                      key={r.id}
                      className={`rounded-2xl border p-3.5 text-xs shadow-2xs ${
                        r.match_tier === "exact"
                          ? "border-emerald-300 bg-emerald-50/45"
                          : "border-[#DBE7E1] bg-[#FAFDFB]"
                      }`}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center gap-1">
                        <MatchTierBadge
                          tier={r.match_tier}
                          matchedCount={r.matched_count}
                          totalTerms={r.total_terms}
                        />
                        {fieldChips.slice(0, 3).map((f) => (
                          <span
                            key={f}
                            className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200"
                          >
                            {FIELD_BADGE_LABELS[f]} ✓
                          </span>
                        ))}
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[13px] font-extrabold text-[#0D1B16]">
                            <HighlightedText
                              text={r.name_bn}
                              tokens={r.matched_tokens}
                            />
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-[#004D38]/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#004D38]">
                              <HighlightedText
                                text={r.voter_no}
                                tokens={r.matched_tokens}
                              />
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopy(r.voter_no, `id-${r.id}`)}
                              className="inline-flex items-center gap-0.5 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#004D38] ring-1 ring-slate-200"
                            >
                              {copiedKey === `id-${r.id}` ? (
                                <Check className="h-2.5 w-2.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-2.5 w-2.5" />
                              )}
                              <span>কপি</span>
                            </button>
                            <span
                              className={`rounded-full border px-1.5 py-0.5 text-[10px] font-bold ${g.cls}`}
                            >
                              {g.bn}
                            </span>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-[#004D38]">
                          W{toBengaliDigits(r.ward)}
                        </span>
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px] text-slate-700">
                        <div>
                          <span className="text-slate-400">পিতা: </span>
                          <HighlightedText
                            text={r.father_bn}
                            tokens={r.matched_tokens}
                          />
                        </div>
                        <div>
                          <span className="text-slate-400">মাতা: </span>
                          <HighlightedText
                            text={r.mother_bn}
                            tokens={r.matched_tokens}
                          />
                        </div>
                        <div>
                          <span className="text-slate-400">জন্ম: </span>
                          <span className="font-mono">
                            <HighlightedText
                              text={r.dob}
                              tokens={r.matched_tokens}
                            />
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400">পেশা: </span>
                          {r.occupation_bn || "—"}
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-start gap-1.5 border-t border-slate-200/70 pt-2 text-[11px] text-slate-600">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E63946]" />
                        <span className="min-w-0 flex-1">
                          <strong className="text-slate-800">
                            <HighlightedText
                              text={r.area_name}
                              tokens={r.matched_tokens}
                            />
                          </strong>{" "}
                          —{" "}
                          <HighlightedText
                            text={r.address_bn}
                            tokens={r.matched_tokens}
                          />
                        </span>
                      </div>

                      <div className="mt-2.5 flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(formatVoterSummaryText(r), `full-${r.id}`)
                          }
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[#DBE7E1] bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700"
                        >
                          {copiedKey === `full-${r.id}` ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" />
                              <span>কপি হয়েছে</span>
                            </>
                          ) : (
                            <>
                              <ClipboardList className="h-3 w-3" />
                              <span>তথ্য কপি</span>
                            </>
                          )}
                        </button>
                        <Link
                          href={`/admin/voter-print?id=${r.id}&autoprint=1`}
                          target="_blank"
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#004D38] px-2.5 py-1.5 text-[11px] font-extrabold text-white"
                        >
                          <Printer className="h-3 w-3 text-amber-300" />
                          <span>স্লিপ / PDF</span>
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
                    className="inline-flex items-center gap-1 rounded-xl border border-[#DBE7E1] px-3 py-1.5 font-bold text-[#004D38] transition hover:bg-emerald-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>আগের পাতা</span>
                  </button>
                  <span className="font-bold text-slate-600">
                    পৃষ্ঠা {toBengaliDigits(page)} / {toBengaliDigits(totalPages)}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages || loading}
                    onClick={() => void runSearch(page + 1)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#DBE7E1] px-3 py-1.5 font-bold text-[#004D38] transition hover:bg-emerald-50 disabled:opacity-40"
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
