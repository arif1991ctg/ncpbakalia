import React from "react";
import Link from "next/link";
import { ArrowRight, BarChart3 } from "lucide-react";
import { getPublicVoterDemographics } from "@/lib/data/voter-demographics";
import {
  aggregateDemographics,
  formatIsoDateBnEn,
} from "@/lib/voters/demographics";
import { toBengaliDigits } from "@/lib/utils/bengali";

function fmtBn(n: number): string {
  return toBengaliDigits(n.toLocaleString("en-IN"));
}

export async function WardVoterStatsCard({
  wardNumber,
  wardNameBn,
}: {
  wardNumber: number;
  wardNameBn: string;
}) {
  const data = await getPublicVoterDemographics();
  if (!data) return null;

  const agg = aggregateDemographics(data, { ward: wardNumber, gender: "all" });
  if (agg.officialTotal <= 0) return null;

  const malePct = Math.round((agg.officialMale / agg.officialTotal) * 1000) / 10;
  const femalePct =
    Math.round((agg.officialFemale / agg.officialTotal) * 1000) / 10;
  const youthPct =
    agg.parsedTotal > 0
      ? Math.round((agg.youthTotal / agg.parsedTotal) * 1000) / 10
      : 0;

  return (
    <section className="rounded-3xl border border-[#DCE8E2] bg-white p-4 shadow-xs sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#006A4E]" />
          <h2 className="text-sm font-black text-[#0D1B16]">
            {wardNameBn} — ভোটার
          </h2>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#004D38]">
            {formatIsoDateBnEn(data.published_date, "bn")}
          </span>
        </div>
        <Link
          href={`/voters?ward=${wardNumber}`}
          prefetch={false}
          className="inline-flex items-center gap-1 rounded-xl bg-[#004D38] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#006A4E]"
        >
          <span>গ্রাফ</span>
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-2xl bg-[#F4F8F6] px-3 py-2.5">
          <div className="text-[10px] font-bold text-slate-500">মোট</div>
          <div className="text-lg font-black text-[#003B2A] tabular-nums">
            {fmtBn(agg.officialTotal)}
          </div>
        </div>
        <div className="rounded-2xl bg-sky-50 px-3 py-2.5">
          <div className="text-[10px] font-bold text-sky-700">
            পুরুষ {toBengaliDigits(malePct.toFixed(1))}%
          </div>
          <div className="text-lg font-black text-sky-900 tabular-nums">
            {fmtBn(agg.officialMale)}
          </div>
        </div>
        <div className="rounded-2xl bg-rose-50 px-3 py-2.5">
          <div className="text-[10px] font-bold text-rose-700">
            নারী {toBengaliDigits(femalePct.toFixed(1))}%
          </div>
          <div className="text-lg font-black text-rose-900 tabular-nums">
            {fmtBn(agg.officialFemale)}
          </div>
        </div>
        <div className="rounded-2xl bg-amber-50 px-3 py-2.5">
          <div className="text-[10px] font-bold text-amber-800">
            ১৮–৩৪ {toBengaliDigits(youthPct.toFixed(1))}%
          </div>
          <div className="text-lg font-black text-amber-900 tabular-nums">
            {fmtBn(agg.youthTotal)}
          </div>
        </div>
      </div>
    </section>
  );
}
