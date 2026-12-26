import React from "react";
import Link from "next/link";
import { ArrowRight, BarChart3 } from "lucide-react";
import { getPublicVoterDemographics } from "@/lib/data/voter-demographics";
import { formatIsoDateBnEn } from "@/lib/voters/demographics";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { T } from "@/components/i18n/LanguageProvider";

function fmtBn(n: number): string {
  return toBengaliDigits(n.toLocaleString("en-IN"));
}

export async function HomeVoterStatsStrip() {
  const data = await getPublicVoterDemographics();
  if (!data || data.official_total <= 0) return null;

  const malePct =
    Math.round((data.official_male / data.official_total) * 1000) / 10;
  const femalePct =
    Math.round((data.official_female / data.official_total) * 1000) / 10;

  return (
    <section className="border-b border-[#E1ECE7] bg-[#F6FAF8] py-4">
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
        <Link
          href="/voters"
          prefetch={false}
          className="group flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#CBE0D6] bg-white px-4 py-3 shadow-2xs transition hover:border-[#006A4E]"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-sm font-black text-[#003B2A]">
              <BarChart3 className="h-4 w-4 text-[#006A4E]" />
              <T bn="ভোটার পরিসংখ্যান" en="Voter Stats" />
            </span>
            <span className="rounded-full bg-[#F2F7F4] px-2 py-0.5 text-xs font-extrabold text-[#004D38] tabular-nums">
              <T
                bn={fmtBn(data.official_total)}
                en={data.official_total.toLocaleString("en-US")}
              />
            </span>
            <span className="text-xs font-bold text-sky-700 tabular-nums">
              <T
                bn={`পুরুষ ${toBengaliDigits(malePct.toFixed(1))}%`}
                en={`M ${malePct.toFixed(1)}%`}
              />
            </span>
            <span className="text-xs font-bold text-rose-600 tabular-nums">
              <T
                bn={`নারী ${toBengaliDigits(femalePct.toFixed(1))}%`}
                en={`F ${femalePct.toFixed(1)}%`}
              />
            </span>
            <span className="hidden text-[11px] font-semibold text-slate-400 sm:inline">
              <T
                bn={formatIsoDateBnEn(data.published_date, "bn")}
                en={formatIsoDateBnEn(data.published_date, "en")}
              />
            </span>
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#006A4E]">
            <T bn="দেখুন" en="View" />
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </span>
        </Link>
      </div>
    </section>
  );
}
