"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowUpDown,
  Calendar,
  Check,
  Printer,
  RotateCcw,
  Search,
  Share2,
} from "lucide-react";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";
import { toBengaliDigits } from "@/lib/utils/bengali";
import {
  aggregateDemographics,
  BAKALIA_DEMOGRAPHIC_WARDS,
  DEMOGRAPHIC_WARD_META,
  formatIsoDateBnEn,
  type AgeBucketKey,
  type GenderFilter,
  type VoterDemographicsPayload,
} from "@/lib/voters/demographics";

function fmtNum(n: number, lang: "bn" | "en"): string {
  return lang === "en"
    ? n.toLocaleString("en-US")
    : toBengaliDigits(n.toLocaleString("en-IN"));
}

function fmtShortK(n: number, lang: "bn" | "en"): string {
  const k = (n / 1000).toFixed(n >= 10000 ? 0 : 1);
  return lang === "en" ? `${k}k` : `${toBengaliDigits(k)}k`;
}

function fmtPct(part: number, total: number, lang: "bn" | "en"): string {
  if (total <= 0) return lang === "en" ? "0%" : "০%";
  const val = ((part / total) * 100).toFixed(1);
  return lang === "en" ? `${val}%` : `${toBengaliDigits(val)}%`;
}

type AreaSortKey = "total" | "female_pct" | "male_pct";

export function VoterDemographicsClient({
  data,
  initialWard = null,
  initialAreaNo = "",
}: {
  data: VoterDemographicsPayload;
  initialWard?: number | null;
  initialAreaNo?: string;
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";

  const [selectedWard, setSelectedWard] = useState<number | null>(initialWard);
  const [selectedAreaNo, setSelectedAreaNo] = useState<string>(initialAreaNo);
  const [genderFilter, setGenderFilter] = useState<GenderFilter>("all");
  const [hoveredAge, setHoveredAge] = useState<AgeBucketKey | null>(null);
  const [areaQuery, setAreaQuery] = useState("");
  const [areaSort, setAreaSort] = useState<AreaSortKey>("total");
  const [copied, setCopied] = useState(false);

  const syncUrl = (ward: number | null, areaNo: string) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (ward) url.searchParams.set("ward", String(ward));
    else url.searchParams.delete("ward");
    if (areaNo) url.searchParams.set("area", areaNo);
    else url.searchParams.delete("area");
    window.history.replaceState(null, "", url.pathname + url.search);
  };

  const selectWard = (w: number | null) => {
    setSelectedWard(w);
    setSelectedAreaNo("");
    syncUrl(w, "");
  };

  const selectArea = (areaNo: string, scrollTop = false) => {
    if (!areaNo) {
      setSelectedAreaNo("");
      syncUrl(selectedWard, "");
      return;
    }
    const found = data.areas.find((a) => a.area_no === areaNo);
    const nextWard = found ? found.ward : selectedWard;
    setSelectedWard(nextWard);
    setSelectedAreaNo(areaNo);
    syncUrl(nextWard, areaNo);
    if (scrollTop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const resetAll = () => {
    setSelectedWard(null);
    setSelectedAreaNo("");
    setGenderFilter("all");
    setHoveredAge(null);
    setAreaQuery("");
    syncUrl(null, "");
  };

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handlePrint = () => {
    if (typeof window === "undefined") return;
    const prev = document.title;
    let timer: number | null = null;
    const restore = () => {
      document.title = prev;
      window.removeEventListener("afterprint", restore);
      if (timer !== null) window.clearTimeout(timer);
    };
    document.title = selectedWard
      ? `Bakalia-Ward-${selectedWard}-Voters`
      : "Bakalia-Voters";
    window.addEventListener("afterprint", restore);
    timer = window.setTimeout(restore, 15000);
    window.print();
  };

  const agg = useMemo(
    () =>
      aggregateDemographics(data, {
        ward: selectedWard,
        areaNo: selectedAreaNo || null,
        gender: genderFilter,
      }),
    [data, selectedWard, selectedAreaNo, genderFilter]
  );

  const dropdownAreas = useMemo(
    () =>
      selectedWard
        ? data.areas.filter((a) => a.ward === selectedWard)
        : data.areas,
    [data.areas, selectedWard]
  );

  const tableAreas = useMemo(() => {
    const q = areaQuery.trim().toLowerCase();
    const filtered = q
      ? dropdownAreas.filter(
          (a) =>
            a.area_name.toLowerCase().includes(q) ||
            a.area_no.includes(q) ||
            (a.post_office ?? "").toLowerCase().includes(q)
        )
      : dropdownAreas;
    return [...filtered].sort((a, b) => {
      if (areaSort === "female_pct") {
        return (
          b.official_female / Math.max(1, b.official_total) -
          a.official_female / Math.max(1, a.official_total)
        );
      }
      if (areaSort === "male_pct") {
        return (
          b.official_male / Math.max(1, b.official_total) -
          a.official_male / Math.max(1, a.official_total)
        );
      }
      return b.official_total - a.official_total;
    });
  }, [dropdownAreas, areaQuery, areaSort]);

  const maxWardBar = Math.max(
    1,
    ...agg.wardSummaries.map((w) => Math.max(w.male, w.female))
  );
  const maxPyramidHalf = Math.max(
    1,
    ...agg.ageRows.map((r) => Math.max(r.male, r.female))
  );
  const maxSingleAge = Math.max(1, ...agg.ageRows.map((r) => r.displayCount));
  const maxOcc = Math.max(1, ...agg.occupations.map((o) => o.displayCount));

  // Donut SVG geometry
  const rDonut = 48;
  const circ = 2 * Math.PI * rDonut;
  const gTotal = Math.max(
    1,
    agg.officialMale + agg.officialFemale + agg.officialHijra
  );
  const maleArc = (agg.officialMale / gTotal) * circ;
  const femaleArc = (agg.officialFemale / gTotal) * circ;
  const hijraArc = (agg.officialHijra / gTotal) * circ;
  const fMajority = agg.officialFemale > agg.officialMale;

  const ageBasis = Math.max(
    1,
    agg.ageRows.reduce((s, r) => s + r.total, 0)
  );
  const ageDispSum = Math.max(
    1,
    agg.ageRows.reduce((s, r) => s + r.displayCount, 0)
  );
  const macroYouth =
    (agg.ageRows[0]?.displayCount ?? 0) + (agg.ageRows[1]?.displayCount ?? 0);
  const macroMid =
    (agg.ageRows[2]?.displayCount ?? 0) + (agg.ageRows[3]?.displayCount ?? 0);
  const macroSenior =
    (agg.ageRows[4]?.displayCount ?? 0) + (agg.ageRows[5]?.displayCount ?? 0);

  const focusedAge = hoveredAge
    ? agg.ageRows.find((r) => r.key === hoveredAge) ?? null
    : agg.largestAgeGroup
    ? agg.ageRows.find((r) => r.key === agg.largestAgeGroup?.key) ?? null
    : null;

  const updatedLabel = formatIsoDateBnEn(data.published_date, lang);
  const selectedAreaObj = selectedAreaNo
    ? data.areas.find((a) => a.area_no === selectedAreaNo) ?? null
    : null;
  const scopeTag = selectedAreaObj
    ? selectedAreaObj.area_name
    : selectedWard
    ? isEn
      ? DEMOGRAPHIC_WARD_META[selectedWard].shortEn
      : DEMOGRAPHIC_WARD_META[selectedWard].nameBn
    : isEn
    ? "Bakalia (17, 18, 19, 35)"
    : "সমগ্র বাকলিয়া";

  const hasFilter = Boolean(
    selectedWard || selectedAreaNo || genderFilter !== "all"
  );

  return (
    <div className="space-y-4">
      {/* Compact Command Hero: Title + Date + Filters + 4 KPIs Above the Fold */}
      <section className="overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#022C20_0%,#044B36_55%,#033728_100%)] p-4 text-white shadow-lg shadow-emerald-950/15 sm:p-5 print:border print:border-slate-300 print:bg-white print:text-[#0D1B16] print:shadow-none">
        {/* Top Row: Title + Date + Share/PDF */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-black tracking-tight sm:text-xl">
              {isEn ? "Voter Statistics" : "ভোটার পরিসংখ্যান"}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-100 ring-1 ring-white/15 print:bg-emerald-50 print:text-[#004D38]">
              <Calendar className="h-3 w-3 text-amber-300 print:text-[#006A4E]" />
              <span>
                {isEn ? `Updated ${updatedLabel}` : `হালনাগাদ: ${updatedLabel}`}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 print:hidden">
            {hasFilter && (
              <button
                type="button"
                onClick={resetAll}
                title={isEn ? "Reset" : "রিসেট"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-emerald-100 transition hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex h-8 items-center gap-1 rounded-xl bg-white/10 px-2.5 text-[11px] font-bold text-white ring-1 ring-white/15 transition hover:bg-white/20"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              <span>{copied ? (isEn ? "Copied" : "কপি") : isEn ? "Share" : "শেয়ার"}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex h-8 items-center gap-1 rounded-xl bg-amber-300 px-3 text-[11px] font-black text-[#032D21] transition hover:bg-amber-200"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>PDF</span>
            </button>
          </div>
        </div>

        {/* Filter Row: Ward Chips + Area Select + Gender Segmented */}
        <div className="mt-3.5 flex flex-col gap-2 lg:flex-row lg:items-center print:hidden">
          <div className="grid grid-cols-5 gap-1 rounded-2xl bg-black/20 p-1 lg:flex lg:shrink-0">
            <button
              type="button"
              onClick={() => selectWard(null)}
              className={`rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition sm:px-3 ${
                selectedWard === null
                  ? "bg-white text-[#033628] shadow-xs"
                  : "text-emerald-100/85 hover:bg-white/10 hover:text-white"
              }`}
            >
              {isEn ? "All" : "সব"}
            </button>
            {BAKALIA_DEMOGRAPHIC_WARDS.map((w) => {
              const active = selectedWard === w;
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => selectWard(active ? null : w)}
                  className={`rounded-xl px-2 py-1.5 text-[11px] font-extrabold transition sm:px-3 ${
                    active
                      ? "bg-white text-[#033628] shadow-xs"
                      : "text-emerald-100/85 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="sm:hidden">
                    {isEn ? w : toBengaliDigits(w)}
                  </span>
                  <span className="hidden sm:inline">
                    {isEn
                      ? DEMOGRAPHIC_WARD_META[w].shortEn
                      : DEMOGRAPHIC_WARD_META[w].shortBn}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-1 flex-col gap-2 min-[430px]:flex-row min-[430px]:items-center">
            <select
              aria-label={isEn ? "Area" : "এলাকা"}
              value={selectedAreaNo}
              onChange={(e) => selectArea(e.target.value)}
              style={{ colorScheme: "dark" }}
              className="min-w-0 flex-1 rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white focus:bg-[#054A35] focus:outline-hidden"
            >
              <option value="" className="bg-[#033728] text-white">
                {isEn
                  ? `All areas (${dropdownAreas.length})`
                  : `সব এলাকা (${toBengaliDigits(dropdownAreas.length)})`}
              </option>
              {dropdownAreas.map((a) => (
                <option
                  key={a.area_no}
                  value={a.area_no}
                  className="bg-[#033728] text-white"
                >
                  {a.area_name} ({fmtNum(a.official_total, lang)})
                </option>
              ))}
            </select>

            <div
              role="group"
              aria-label={isEn ? "Gender" : "লিঙ্গ"}
              className="grid shrink-0 grid-cols-3 gap-0.5 rounded-2xl bg-black/20 p-1"
            >
              {(
                [
                  { id: "all", bn: "সব", en: "All" },
                  { id: "male", bn: "পুরুষ", en: "M" },
                  { id: "female", bn: "নারী", en: "F" },
                ] as const
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGenderFilter(g.id)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-extrabold transition ${
                    genderFilter === g.id
                      ? g.id === "male"
                        ? "bg-sky-400 text-slate-950"
                        : g.id === "female"
                        ? "bg-rose-400 text-slate-950"
                        : "bg-amber-300 text-[#032D21]"
                      : "text-emerald-100/80 hover:text-white"
                  }`}
                >
                  {isEn ? g.en : g.bn}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4 Glassy KPI Tiles */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <div className="rounded-2xl bg-white/10 px-3.5 py-3 ring-1 ring-white/12 backdrop-blur-xs print:border print:border-slate-200 print:bg-slate-50">
            <div className="flex items-center justify-between text-[10.5px] font-bold text-emerald-200 print:text-slate-600">
              <span>{isEn ? "Total" : "মোট"}</span>
              <span className="truncate opacity-80">{scopeTag}</span>
            </div>
            <div className="mt-1 text-2xl font-black tracking-tight tabular-nums sm:text-[28px]">
              {fmtNum(agg.officialTotal, lang)}
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 px-3.5 py-3 ring-1 ring-sky-300/20 backdrop-blur-xs print:border print:border-sky-200 print:bg-sky-50">
            <div className="flex items-center justify-between text-[10.5px] font-bold text-sky-200 print:text-sky-700">
              <span>{isEn ? "Male" : "পুরুষ"}</span>
              <span className="rounded-full bg-sky-400/20 px-1.5 py-0.5 text-[10px] tabular-nums">
                {fmtPct(agg.officialMale, agg.officialTotal, lang)}
              </span>
            </div>
            <div className="mt-1 text-2xl font-black tracking-tight text-sky-100 tabular-nums sm:text-[28px] print:text-sky-900">
              {fmtNum(agg.officialMale, lang)}
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 px-3.5 py-3 ring-1 ring-rose-300/20 backdrop-blur-xs print:border print:border-rose-200 print:bg-rose-50">
            <div className="flex items-center justify-between text-[10.5px] font-bold text-rose-200 print:text-rose-700">
              <span>{isEn ? "Female" : "নারী"}</span>
              <span className="rounded-full bg-rose-400/20 px-1.5 py-0.5 text-[10px] tabular-nums">
                {fmtPct(agg.officialFemale, agg.officialTotal, lang)}
              </span>
            </div>
            <div className="mt-1 text-2xl font-black tracking-tight text-rose-100 tabular-nums sm:text-[28px] print:text-rose-900">
              {fmtNum(agg.officialFemale, lang)}
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 px-3.5 py-3 ring-1 ring-amber-300/20 backdrop-blur-xs print:border print:border-amber-200 print:bg-amber-50">
            <div className="flex items-center justify-between text-[10.5px] font-bold text-amber-200 print:text-amber-800">
              <span>{isEn ? "18–34 yrs" : "১৮–৩৪ বছর"}</span>
              <span className="rounded-full bg-amber-300/20 px-1.5 py-0.5 text-[10px] tabular-nums">
                {fmtPct(agg.youthTotal, ageBasis, lang)}
              </span>
            </div>
            <div className="mt-1 text-2xl font-black tracking-tight text-amber-100 tabular-nums sm:text-[28px] print:text-amber-900">
              {fmtNum(agg.youthTotal, lang)}
            </div>
          </div>
        </div>
      </section>

      {/* Bento Row 1: Ward Bars + Gender Donut */}
      <section className="grid gap-4 lg:grid-cols-12">
        {/* Ward Grouped Bar Chart */}
        <div className="rounded-3xl border border-[#DCE8E2] bg-white p-4 shadow-xs sm:p-5 lg:col-span-8">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-black text-[#0D1B16] sm:text-[15px]">
              {isEn ? "Wards" : "ওয়ার্ড তুলনা"}
            </h2>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 text-sky-700">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" />
                {isEn ? "Male" : "পুরুষ"}
              </span>
              <span className="inline-flex items-center gap-1 text-rose-600">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                {isEn ? "Female" : "নারী"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 sm:gap-4">
            {agg.wardSummaries.map((ws) => {
              const active = selectedWard === ws.ward;
              const mH = Math.max(10, Math.round((ws.male / maxWardBar) * 138));
              const fH = Math.max(10, Math.round((ws.female / maxWardBar) * 138));
              const diff = ws.female - ws.male;
              const absDiff = Math.abs(diff);
              return (
                <button
                  key={ws.ward}
                  type="button"
                  onClick={() => selectWard(active ? null : ws.ward)}
                  className={`group flex min-w-0 flex-col items-center rounded-2xl border px-1 py-2 transition sm:p-3 ${
                    active
                      ? "border-[#004D38] bg-emerald-50/75 ring-2 ring-[#006A4E]/20"
                      : "border-transparent bg-[#F7FAF8] hover:border-[#D2E2DA] hover:bg-emerald-50/35"
                  }`}
                >
                  <div className="mb-1.5 whitespace-nowrap text-[10px] font-black text-[#003B2A] tabular-nums sm:text-xs">
                    <span className="sm:hidden">{fmtShortK(ws.officialTotal, lang)}</span>
                    <span className="hidden sm:inline">{fmtNum(ws.officialTotal, lang)}</span>
                  </div>
                  <div className="flex h-[156px] w-full items-end justify-center gap-1 sm:gap-2">
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="hidden text-[9px] font-bold text-sky-700 tabular-nums sm:block">
                        {fmtShortK(ws.male, lang)}
                      </span>
                      <div
                        className="w-3.5 rounded-t-lg bg-gradient-to-t from-sky-600 to-sky-400 transition-all duration-500 sm:w-8"
                        style={{ height: `${mH}px` }}
                      />
                    </div>
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="hidden text-[9px] font-bold text-rose-600 tabular-nums sm:block">
                        {fmtShortK(ws.female, lang)}
                      </span>
                      <div
                        className="w-3.5 rounded-t-lg bg-gradient-to-t from-rose-600 to-rose-400 transition-all duration-500 sm:w-8"
                        style={{ height: `${fH}px` }}
                      />
                    </div>
                  </div>
                  <div className="mt-2 w-full border-t border-slate-200/70 pt-1.5 text-center">
                    <div className="truncate text-[10.5px] font-black text-[#0D1B16] sm:text-[11px]">
                      {isEn ? ws.shortEn : ws.shortBn}
                    </div>
                    <div
                      className={`mt-0.5 whitespace-nowrap text-[9px] font-bold tabular-nums sm:text-[10.5px] ${
                        diff >= 0 ? "text-rose-600" : "text-sky-700"
                      }`}
                    >
                      <span className="sm:hidden">
                        {diff >= 0 ? (isEn ? "F +" : "না +") : (isEn ? "M +" : "পু +")}
                        {absDiff >= 1000 ? fmtShortK(absDiff, lang) : fmtNum(absDiff, lang)}
                      </span>
                      <span className="hidden sm:inline">
                        {diff >= 0
                          ? `${isEn ? "F" : "নারী"} +${fmtNum(diff, lang)}`
                          : `${isEn ? "M" : "পুরুষ"} +${fmtNum(-diff, lang)}`}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Donut Chart */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#DCE8E2] bg-white p-4 shadow-xs sm:p-5 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-black text-[#0D1B16] sm:text-[15px]">
              {isEn ? "Gender" : "লিঙ্গ অনুপাত"}
            </h2>
            <span className="truncate rounded-full bg-[#F2F7F4] px-2 py-0.5 text-[10px] font-bold text-[#004D38]">
              {scopeTag}
            </span>
          </div>

          <div className="my-2 flex items-center justify-center">
            <div className="relative h-36 w-36">
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                <circle
                  cx="60"
                  cy="60"
                  r={rDonut}
                  fill="none"
                  stroke="#EEF4F1"
                  strokeWidth="14"
                />
                <circle
                  cx="60"
                  cy="60"
                  r={rDonut}
                  fill="none"
                  stroke="#0EA5E9"
                  strokeWidth="14"
                  strokeDasharray={`${maleArc} ${circ}`}
                  strokeDashoffset="0"
                  className="transition-all duration-700"
                />
                <circle
                  cx="60"
                  cy="60"
                  r={rDonut}
                  fill="none"
                  stroke="#F43F5E"
                  strokeWidth="14"
                  strokeDasharray={`${femaleArc} ${circ}`}
                  strokeDashoffset={`${-maleArc}`}
                  className="transition-all duration-700"
                />
                {hijraArc > 0.5 && (
                  <circle
                    cx="60"
                    cy="60"
                    r={rDonut}
                    fill="none"
                    stroke="#9333EA"
                    strokeWidth="14"
                    strokeDasharray={`${hijraArc} ${circ}`}
                    strokeDashoffset={`${-(maleArc + femaleArc)}`}
                  />
                )}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] font-bold text-slate-400">
                  {fMajority ? (isEn ? "Female" : "নারী") : isEn ? "Male" : "পুরুষ"}
                </span>
                <span
                  className={`text-xl font-black tabular-nums ${
                    fMajority ? "text-rose-600" : "text-sky-600"
                  }`}
                >
                  {fmtPct(
                    fMajority ? agg.officialFemale : agg.officialMale,
                    agg.officialMale + agg.officialFemale,
                    lang
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-xs">
            <div className="rounded-xl bg-sky-50 px-2.5 py-2 text-center">
              <div className="text-[10px] font-bold text-sky-700">
                {isEn ? "Male" : "পুরুষ"}
              </div>
              <div className="font-black text-sky-900 tabular-nums">
                {fmtPct(agg.officialMale, agg.officialTotal, lang)}
              </div>
            </div>
            <div className="rounded-xl bg-rose-50 px-2.5 py-2 text-center">
              <div className="text-[10px] font-bold text-rose-700">
                {isEn ? "Female" : "নারী"}
              </div>
              <div className="font-black text-rose-900 tabular-nums">
                {fmtPct(agg.officialFemale, agg.officialTotal, lang)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Row 2: Population Pyramid (Age) + Top Occupations */}
      <section className="grid gap-4 lg:grid-cols-12">
        {/* Population Pyramid / Age Breakdown */}
        <div className="rounded-3xl border border-[#DCE8E2] bg-white p-4 shadow-xs sm:p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black text-[#0D1B16] sm:text-[15px]">
              {isEn ? "Age Distribution" : "বয়স বিন্যাস"}
            </h2>
            {focusedAge && (
              <div className="inline-flex items-center gap-2 rounded-full bg-[#F2F7F4] px-2.5 py-1 text-[10.5px] font-bold tabular-nums">
                <span className="text-[#003B2A]">
                  {isEn ? focusedAge.labelEn : focusedAge.labelBn}:
                </span>
                {genderFilter === "all" ? (
                  <>
                    <span className="text-sky-700">
                      {fmtNum(focusedAge.male, lang)}
                    </span>
                    <span className="text-slate-300">|</span>
                    <span className="text-rose-600">
                      {fmtNum(focusedAge.female, lang)}
                    </span>
                  </>
                ) : (
                  <span
                    className={
                      genderFilter === "male" ? "text-sky-700" : "text-rose-600"
                    }
                  >
                    {fmtNum(focusedAge.displayCount, lang)}
                  </span>
                )}
                <span className="text-[#004D38]">
                  ({fmtPct(focusedAge.displayCount, ageDispSum, lang)})
                </span>
              </div>
            )}
          </div>

          {genderFilter === "all" ? (
            /* True Bi-Directional Population Pyramid (100% fluid width down to 320px) */
            <div className="space-y-2">
              <div className="grid grid-cols-[minmax(0,1fr)_48px_minmax(0,1fr)] items-center gap-1.5 px-1 text-[10px] font-extrabold sm:grid-cols-[minmax(0,1fr)_58px_minmax(0,1fr)] sm:gap-2.5">
                <span className="text-right text-sky-600">
                  {isEn ? "MALE" : "পুরুষ"}
                </span>
                <span className="text-center text-slate-400">
                  {isEn ? "AGE" : "বয়স"}
                </span>
                <span className="text-left text-rose-500">
                  {isEn ? "FEMALE" : "নারী"}
                </span>
              </div>
              {agg.ageRows.map((row) => {
                const active = hoveredAge === row.key;
                const mPct = Math.max(4, (row.male / maxPyramidHalf) * 100);
                const fPct = Math.max(4, (row.female / maxPyramidHalf) * 100);
                return (
                  <button
                    key={row.key}
                    type="button"
                    onMouseEnter={() => setHoveredAge(row.key)}
                    onClick={() =>
                      setHoveredAge((p) => (p === row.key ? null : row.key))
                    }
                    className={`grid w-full grid-cols-[minmax(0,1fr)_48px_minmax(0,1fr)] items-center gap-1.5 rounded-xl px-1 py-1.5 transition sm:grid-cols-[minmax(0,1fr)_58px_minmax(0,1fr)] sm:gap-2.5 sm:px-1.5 ${
                      active ? "bg-emerald-50/80" : "hover:bg-[#F7FAF8]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center justify-end gap-1 sm:gap-1.5">
                      <span className="shrink-0 text-[9.5px] font-bold text-slate-600 tabular-nums sm:text-[10.5px]">
                        {fmtShortK(row.male, lang)}
                      </span>
                      <div className="flex h-3.5 min-w-0 flex-1 max-w-[190px] justify-end overflow-hidden rounded-l-full bg-sky-50 sm:h-4">
                        <div
                          className="h-full rounded-l-full bg-gradient-to-l from-sky-600 to-sky-400 transition-all duration-500"
                          style={{ width: `${mPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="text-center text-[10.5px] font-black text-[#0D1B16] tabular-nums sm:text-[11px]">
                      {isEn ? row.labelEn : row.labelBn}
                    </div>

                    <div className="flex min-w-0 items-center justify-start gap-1 sm:gap-1.5">
                      <div className="flex h-3.5 min-w-0 flex-1 max-w-[190px] justify-start overflow-hidden rounded-r-full bg-rose-50 sm:h-4">
                        <div
                          className="h-full rounded-r-full bg-gradient-to-r from-rose-500 to-rose-400 transition-all duration-500"
                          style={{ width: `${fPct}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-[9.5px] font-bold text-slate-600 tabular-nums sm:text-[10.5px]">
                        {fmtShortK(row.female, lang)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              {agg.ageRows.map((row) => {
                const wPct = Math.max(3, (row.displayCount / maxSingleAge) * 100);
                return (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => setHoveredAge(row.key)}
                    className="block w-full rounded-xl px-1.5 py-1 text-left hover:bg-[#F7FAF8]"
                  >
                    <div className="mb-1 flex items-center justify-between text-xs tabular-nums">
                      <span className="font-extrabold text-[#0D1B16]">
                        {isEn ? row.labelEn : row.labelBn}
                      </span>
                      <span className="font-bold text-slate-700">
                        {fmtNum(row.displayCount, lang)}{" "}
                        <span className="text-[10px] text-slate-400">
                          {fmtPct(row.displayCount, ageDispSum, lang)}
                        </span>
                      </span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          genderFilter === "male"
                            ? "bg-gradient-to-r from-sky-600 to-sky-400"
                            : "bg-gradient-to-r from-rose-600 to-rose-400"
                        }`}
                        style={{ width: `${wPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Compact 3-Segment Generation Ratio */}
          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
            <div className="flex h-2 w-full overflow-hidden rounded-full">
              <div
                className="bg-emerald-500 transition-all duration-500"
                style={{ width: `${(macroYouth / ageDispSum) * 100}%` }}
              />
              <div
                className="bg-[#044B36] transition-all duration-500"
                style={{ width: `${(macroMid / ageDispSum) * 100}%` }}
              />
              <div
                className="bg-amber-400 transition-all duration-500"
                style={{ width: `${(macroSenior / ageDispSum) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-[10.5px] font-bold tabular-nums">
              <span className="text-emerald-700">
                {isEn ? "18–34" : "১৮–৩৪"} • {fmtPct(macroYouth, ageDispSum, lang)}
              </span>
              <span className="text-[#044B36]">
                {isEn ? "35–54" : "৩৫–৫৪"} • {fmtPct(macroMid, ageDispSum, lang)}
              </span>
              <span className="text-amber-700">
                {isEn ? "55+" : "৫৫+"} • {fmtPct(macroSenior, ageDispSum, lang)}
              </span>
            </div>
          </div>
        </div>

        {/* Top Occupations */}
        <div className="rounded-3xl border border-[#DCE8E2] bg-white p-4 shadow-xs sm:p-5 lg:col-span-5">
          <h2 className="mb-3 text-sm font-black text-[#0D1B16] sm:text-[15px]">
            {isEn ? "Occupations" : "শীর্ষ পেশা"}
          </h2>

          <div className="space-y-2.5">
            {agg.occupations.slice(0, 7).map((occ, idx) => {
              const wPct = Math.max(4, (occ.displayCount / maxOcc) * 100);
              return (
                <div key={occ.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-bold text-[#0D1B16]">
                      {isEn ? occ.labelEn : occ.labelBn}
                    </span>
                    <span className="shrink-0 text-[11px] font-black text-[#003B2A] tabular-nums">
                      {fmtNum(occ.displayCount, lang)}{" "}
                      <span className="text-[10px] font-semibold text-slate-400">
                        {fmtPct(
                          occ.displayCount,
                          Math.max(1, agg.parsedTotal),
                          lang
                        )}
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        genderFilter === "female"
                          ? "bg-rose-500"
                          : genderFilter === "male"
                          ? "bg-sky-500"
                          : idx === 0
                          ? "bg-[#044B36]"
                          : idx < 3
                          ? "bg-[#006A4E]"
                          : "bg-emerald-400"
                      }`}
                      style={{ width: `${wPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Compact Area Explorer */}
      <section className="rounded-3xl border border-[#DCE8E2] bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-black text-[#0D1B16] sm:text-[15px]">
            {isEn
              ? `Areas (${tableAreas.length})`
              : `এলাকা (${toBengaliDigits(tableAreas.length)})`}
          </h2>
          <div className="flex items-center gap-2 print:hidden">
            <div className="relative w-36 sm:w-48">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={areaQuery}
                onChange={(e) => setAreaQuery(e.target.value)}
                placeholder={isEn ? "Search..." : "খুঁজুন..."}
                className="w-full rounded-xl border border-[#DCE8E2] bg-[#F8FBFA] py-1.5 pl-8 pr-2.5 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                setAreaSort((p) =>
                  p === "total"
                    ? "female_pct"
                    : p === "female_pct"
                    ? "male_pct"
                    : "total"
                )
              }
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#DCE8E2] bg-[#F8FBFA] px-2.5 py-1.5 text-[11px] font-bold text-[#004D38]"
            >
              <ArrowUpDown className="h-3 w-3" />
              <span>
                {areaSort === "total"
                  ? isEn
                    ? "Total"
                    : "মোট"
                  : areaSort === "female_pct"
                  ? isEn
                    ? "F%"
                    : "নারী%"
                  : isEn
                  ? "M%"
                  : "পুরুষ%"}
              </span>
            </button>
          </div>
        </div>

        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {tableAreas.map((a) => {
            const active = selectedAreaNo === a.area_no;
            const mPct = (a.official_male / Math.max(1, a.official_total)) * 100;
            return (
              <button
                key={a.area_no}
                type="button"
                onClick={() => selectArea(active ? "" : a.area_no, true)}
                className={`rounded-2xl border px-3 py-2.5 text-left text-xs transition ${
                  active
                    ? "border-[#004D38] bg-emerald-50 ring-1 ring-[#006A4E]/25"
                    : "border-[#E8F0EC] bg-[#FAFDFB] hover:border-[#006A4E]/45 hover:bg-emerald-50/35"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold text-[#0D1B16]">
                    {a.area_name}
                  </span>
                  <span className="shrink-0 rounded-md bg-[#004D38]/10 px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#004D38]">
                    W{isEn ? a.ward : toBengaliDigits(a.ward)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[10.5px] font-semibold tabular-nums">
                  <span className="font-black text-[#0D1B16]">
                    {fmtNum(a.official_total, lang)}
                  </span>
                  <span className="text-sky-700">
                    {isEn ? "M" : "পু"} {fmtNum(a.official_male, lang)}
                  </span>
                  <span className="text-rose-600">
                    {isEn ? "F" : "না"} {fmtNum(a.official_female, lang)}
                  </span>
                </div>
                <div className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-rose-400">
                  <div
                    className="h-full bg-sky-500"
                    style={{ width: `${mPct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Single-line crisp source caption */}
      <p className="px-1 text-center text-[11px] font-medium text-slate-500">
        {isEn
          ? `Source: EC Voter List • Updated: ${updatedLabel} • Hijra: ${data.official_hijra} • Aggregate data only`
          : `সূত্র: নির্বাচন কমিশন • হালনাগাদ: ${updatedLabel} • হিজড়া: ${fmtNum(data.official_hijra, lang)} • ব্যক্তিগত তথ্য প্রকাশ করা হয় না`}
      </p>
    </div>
  );
}
