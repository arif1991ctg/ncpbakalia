import React, { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/data/admin-auth";
import {
  getVoterSupabaseClient,
  getVoterSupabaseConfig,
  normalizeGenderFilter,
  normalizeVoterNoInput,
  normalizeWardFilter,
  sanitizeSearchText,
  type VoterRecordRow,
} from "@/lib/supabase/voters";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { VoterPrintToolbar } from "@/components/admin/VoterPrintToolbar";

export const metadata: Metadata = {
  title: "ভোটার তালিকা প্রিন্ট / PDF",
  robots: { index: false, follow: false },
};

const MAX_PRINT_ROWS = 500;

const WARD_NAMES: Record<number, string> = {
  17: "১৭নং পশ্চিম বাকলিয়া",
  18: "১৮নং পূর্ব বাকলিয়া",
  19: "১৯নং দক্ষিণ বাকলিয়া",
  35: "৩৫নং বক্সিরহাট",
};

const GENDER_BN: Record<string, string> = {
  male: "পুরুষ",
  female: "নারী",
  hijra: "হিজড়া",
};

async function PrintableVoterContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const session = await requireAdmin(["super_admin"]);
  const rawSp = await searchParamsPromise;
  const getStr = (k: string) => {
    const v = rawSp[k];
    return typeof v === "string" ? v : "";
  };

  if (!getVoterSupabaseConfig().isConfigured) {
    return (
      <div className="mx-auto max-w-lg p-10 text-center text-sm font-bold text-red-800">
        Supabase ভোটার ডাটাবেস সংযুক্ত হয়নি।
      </div>
    );
  }

  const supabase = getVoterSupabaseClient();
  if (!supabase) {
    return (
      <div className="mx-auto max-w-lg p-10 text-center text-sm font-bold text-red-800">
        ডাটাবেস সংযোগ উপলব্ধ নয়।
      </div>
    );
  }

  const singleIdRaw = getStr("id").replace(/\D/g, "");
  const autoPrint = getStr("autoprint") === "1";
  const printStamp = formatBengaliDate(new Date().toISOString(), { includeTime: true });

  // Single Voter Verification Slip Mode
  if (singleIdRaw) {
    const { data } = await supabase
      .from("voters")
      .select(
        "id,ward,area_no,area_name,gender,serial_no,voter_no,name_bn,father_bn,mother_bn,occupation_bn,dob,address_bn"
      )
      .eq("id", Number(singleIdRaw))
      .maybeSingle();

    const voter = data as VoterRecordRow | null;
    if (!voter) {
      return (
        <div className="mx-auto max-w-lg p-10 text-center text-sm font-bold text-red-800">
          ভোটার রেকর্ড খুঁজে পাওয়া যায়নি।
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-slate-100 pb-10 print:min-h-0 print:bg-white print:pb-0">
        <VoterPrintToolbar
          title={`ভোটার স্লিপ — ${voter.name_bn}`}
          countLabel={`ভোটার নং: ${voter.voter_no}`}
          autoPrint={autoPrint}
        />

        <article className="mx-auto my-6 max-w-[190mm] border border-slate-300 bg-white p-6 shadow-md sm:p-10 print:my-0 print:max-w-none print:border-0 print:p-4 print:shadow-none">
          <header className="flex items-center justify-between gap-4 border-b-2 border-[#006A4E] pb-4">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/ncp-logo.png"
                alt="এনসিপি লোগো"
                className="h-14 w-14 shrink-0 object-contain"
              />
              <div>
                <h1 className="text-lg font-extrabold text-[#004D38] sm:text-xl">
                  জাতীয় নাগরিক পার্টি (এনসিপি)
                </h1>
                <p className="text-xs font-bold text-[#E63946] sm:text-sm">
                  বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর, বাংলাদেশ
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                  অভ্যন্তরীণ ভোটার তথ্য যাচাই স্লিপ (কেবল সুপার এডমিন ব্যবহারের জন্য)
                </p>
              </div>
            </div>
            <div className="text-right text-[11px] text-slate-500">
              <div className="font-bold text-[#004D38]">
                {WARD_NAMES[voter.ward] ?? `ওয়ার্ড ${toBengaliDigits(voter.ward)}`}
              </div>
              <div>প্রিন্ট: {printStamp}</div>
            </div>
          </header>

          <div className="mt-6 overflow-hidden rounded-xl border border-slate-300">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <th className="w-40 bg-[#F4F8F6] px-4 py-3 text-left font-bold text-[#004D38]">
                    ভোটারের নাম
                  </th>
                  <td className="px-4 py-3 text-base font-extrabold text-[#0D1B16]">
                    {voter.name_bn}
                  </td>
                </tr>
                <tr>
                  <th className="bg-[#F4F8F6] px-4 py-3 text-left font-bold text-[#004D38]">
                    ভোটার নম্বর
                  </th>
                  <td className="px-4 py-3 font-mono text-base font-black text-[#004D38]">
                    {voter.voter_no}
                  </td>
                </tr>
                <tr>
                  <th className="bg-[#F4F8F6] px-4 py-3 text-left font-bold text-[#004D38]">
                    পিতা / স্বামীর নাম
                  </th>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {voter.father_bn || "—"}
                  </td>
                </tr>
                <tr>
                  <th className="bg-[#F4F8F6] px-4 py-3 text-left font-bold text-[#004D38]">
                    মাতার নাম
                  </th>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {voter.mother_bn || "—"}
                  </td>
                </tr>
                <tr>
                  <th className="bg-[#F4F8F6] px-4 py-3 text-left font-bold text-[#004D38]">
                    লিঙ্গ ও পেশা
                  </th>
                  <td className="px-4 py-3 text-slate-800">
                    {GENDER_BN[voter.gender] ?? voter.gender} • {voter.occupation_bn || "—"}
                  </td>
                </tr>
                <tr>
                  <th className="bg-[#F4F8F6] px-4 py-3 text-left font-bold text-[#004D38]">
                    জন্মতারিখ
                  </th>
                  <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                    {voter.dob || "—"}
                  </td>
                </tr>
                <tr>
                  <th className="bg-[#F4F8F6] px-4 py-3 text-left font-bold text-[#004D38]">
                    ওয়ার্ড ও ক্রমিক নং
                  </th>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {WARD_NAMES[voter.ward] ?? `ওয়ার্ড ${toBengaliDigits(voter.ward)}`} • ক্রমিক:{" "}
                    {toBengaliDigits(voter.serial_no)} • এলাকা নং: {toBengaliDigits(voter.area_no)}
                  </td>
                </tr>
                <tr>
                  <th className="bg-[#F4F8F6] px-4 py-3 text-left font-bold text-[#004D38]">
                    ভোটার এলাকা
                  </th>
                  <td className="px-4 py-3 font-bold text-slate-800">
                    {voter.area_name}
                  </td>
                </tr>
                <tr>
                  <th className="bg-[#F4F8F6] px-4 py-3 text-left font-bold text-[#004D38]">
                    পূর্ণ ঠিকানা
                  </th>
                  <td className="px-4 py-3 leading-relaxed text-slate-800">
                    {voter.address_bn || "—"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <footer className="mt-10 flex items-end justify-between border-t border-slate-200 pt-4 text-[11px] text-slate-500">
            <div>
              সূত্র: বাংলাদেশ নির্বাচন কমিশন ভোটার তালিকা (প্রকাশ: ২৪/১১/২০২৫)
            </div>
            <div className="text-right">
              <div className="mb-1 border-b border-slate-400 px-6 pb-4" />
              <div className="font-bold text-slate-700">যাচাইকারী: {session.profile.full_name}</div>
            </div>
          </footer>
        </article>
      </div>
    );
  }

  // Filtered List Print / PDF Mode (up to 500 rows)
  const qRaw = sanitizeSearchText(getStr("q"));
  const voterNo = normalizeVoterNoInput(getStr("voterNo"));
  const name = sanitizeSearchText(getStr("name"));
  const father = sanitizeSearchText(getStr("father"));
  const mother = sanitizeSearchText(getStr("mother"));
  const address = sanitizeSearchText(getStr("address"));
  const areaNo = getStr("areaNo").replace(/\D/g, "").slice(0, 12);
  const ward = normalizeWardFilter(getStr("ward"));
  const gender = normalizeGenderFilter(getStr("gender"));

  let query = supabase
    .from("voters")
    .select(
      "id,ward,area_no,area_name,gender,serial_no,voter_no,name_bn,father_bn,mother_bn,occupation_bn,dob,address_bn",
      { count: "exact" }
    );

  if (ward !== null) query = query.eq("ward", ward);
  if (gender) query = query.eq("gender", gender);
  if (areaNo) query = query.eq("area_no", areaNo);
  if (voterNo) {
    query =
      voterNo.length >= 10
        ? query.eq("voter_no", voterNo)
        : query.ilike("voter_no", `%${voterNo}%`);
  }
  if (name) {
    for (const token of name.split(" ").filter(Boolean).slice(0, 4)) {
      query = query.ilike("name_bn", `%${token}%`);
    }
  }
  if (father) {
    for (const token of father.split(" ").filter(Boolean).slice(0, 4)) {
      query = query.ilike("father_bn", `%${token}%`);
    }
  }
  if (mother) {
    for (const token of mother.split(" ").filter(Boolean).slice(0, 4)) {
      query = query.ilike("mother_bn", `%${token}%`);
    }
  }
  if (address) {
    for (const token of address.split(" ").filter(Boolean).slice(0, 5)) {
      query = query.ilike("address_bn", `%${token}%`);
    }
  }
  if (qRaw) {
    const qDigitsOnly = qRaw.replace(/\D/g, "");
    if (/^\d{4,20}$/.test(qRaw)) {
      query =
        qRaw.length >= 10
          ? query.eq("voter_no", qRaw)
          : query.ilike("voter_no", `%${qRaw}%`);
    } else if (qDigitsOnly.length >= 10 && qRaw.length <= 24) {
      query = query.eq("voter_no", qDigitsOnly);
    } else {
      for (const token of qRaw.split(" ").filter(Boolean).slice(0, 5)) {
        query = query.ilike("search_text", `%${token}%`);
      }
    }
  }

  const { data, count } = await query
    .order("ward", { ascending: true })
    .order("area_no", { ascending: true })
    .order("serial_no", { ascending: true })
    .range(0, MAX_PRINT_ROWS - 1);

  const rows = (data ?? []) as VoterRecordRow[];
  const totalCount = count ?? rows.length;

  const filterSummary = [
    ward !== null ? (WARD_NAMES[ward] ?? `ওয়ার্ড ${toBengaliDigits(ward)}`) : "সব ওয়ার্ড (১৭, ১৮, ১৯, ৩৫)",
    gender ? GENDER_BN[gender] : null,
    areaNo ? `এলাকা: ${areaNo}` : null,
    qRaw ? `সার্চ: ${qRaw}` : null,
    voterNo ? `ভোটার নং: ${voterNo}` : null,
    name ? `নাম: ${name}` : null,
    father ? `পিতা: ${father}` : null,
    mother ? `মাতা: ${mother}` : null,
    address ? `ঠিকানা: ${address}` : null,
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <div className="min-h-screen bg-slate-100 pb-10 print:min-h-0 print:bg-white print:pb-0">
      <VoterPrintToolbar
        title="ভোটার তালিকা প্রতিবেদন (PDF / প্রিন্ট)"
        countLabel={`প্রদর্শিত: ${toBengaliDigits(rows.length)} / মোট: ${toBengaliDigits(totalCount)} জন`}
        autoPrint={autoPrint}
      />

      <article className="mx-auto my-5 max-w-[290mm] border border-slate-300 bg-white p-5 shadow-md sm:p-7 print:my-0 print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#006A4E] pb-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/ncp-logo.png"
              alt="এনসিপি লোগো"
              className="h-12 w-12 shrink-0 object-contain"
            />
            <div>
              <h1 className="text-base font-extrabold text-[#004D38] sm:text-lg">
                জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি
              </h1>
              <p className="text-[11px] font-bold text-[#E63946]">
                অভ্যন্তরীণ ভোটার তালিকা যাচাই প্রতিবেদন (কেবল সুপার এডমিন ব্যবহারের জন্য)
              </p>
            </div>
          </div>
          <div className="text-right text-[10px] text-slate-600 sm:text-[11px]">
            <div className="font-bold text-[#004D38]">
              মোট ম্যাচ: {toBengaliDigits(totalCount)} জন
              {totalCount > rows.length ? ` (প্রথম ${toBengaliDigits(rows.length)} জন প্রিন্টে)` : ""}
            </div>
            <div>প্রিন্টের সময়: {printStamp}</div>
          </div>
        </header>

        <div className="mt-2.5 rounded-lg bg-[#F4F8F6] px-3 py-1.5 text-[11px] font-semibold text-[#003B2A]">
          ফিল্টার: {filterSummary}
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[10.5px] leading-snug">
            <thead className="bg-[#004D38] text-white">
              <tr>
                <th className="border border-[#004D38] px-1.5 py-1.5 text-center">#</th>
                <th className="border border-[#004D38] px-2 py-1.5">নাম ও ভোটার নং</th>
                <th className="border border-[#004D38] px-2 py-1.5">পিতা / স্বামী</th>
                <th className="border border-[#004D38] px-2 py-1.5">মাতা</th>
                <th className="border border-[#004D38] px-1.5 py-1.5">জন্ম ও পেশা</th>
                <th className="border border-[#004D38] px-2 py-1.5">ওয়ার্ড ও এলাকা</th>
                <th className="border border-[#004D38] px-2 py-1.5">ঠিকানা</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="border border-slate-300 px-3 py-8 text-center text-xs text-slate-500"
                  >
                    কোনো ভোটার রেকর্ড পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr
                    key={r.id}
                    className="break-inside-avoid even:bg-slate-50/70"
                  >
                    <td className="border border-slate-300 px-1.5 py-1.5 text-center font-semibold tabular-nums">
                      {toBengaliDigits(i + 1)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      <div className="font-extrabold text-[#0D1B16]">{r.name_bn}</div>
                      <div className="font-mono text-[10px] font-bold text-[#004D38]">
                        {r.voter_no} ({GENDER_BN[r.gender] ?? r.gender})
                      </div>
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      {r.father_bn || "—"}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      {r.mother_bn || "—"}
                    </td>
                    <td className="border border-slate-300 px-1.5 py-1.5">
                      <div className="font-mono">{r.dob || "—"}</div>
                      <div className="text-[10px] text-slate-600">
                        {r.occupation_bn || "—"}
                      </div>
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      <div className="font-bold">
                        W{toBengaliDigits(r.ward)} • ক্রমিক {toBengaliDigits(r.serial_no)}
                      </div>
                      <div className="text-[10px] text-slate-600">{r.area_name}</div>
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-[10px]">
                      {r.address_bn || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 text-[10px] text-slate-500">
          <span>
            সূত্র: নির্বাচন কমিশন ভোটার তালিকা (২৪/১১/২০২৫) • প্রিন্টকারী: {session.profile.full_name}
          </span>
          <span>
            নোট: এই তালিকাটি কেবল অভ্যন্তরীণ সাংগঠনিক যাচাইয়ের জন্য সংরক্ষিত।
          </span>
        </footer>
      </article>
    </div>
  );
}

export default function AdminVoterPrintPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-bold text-[#004D38]">
          প্রিন্ট ভিউ তৈরি হচ্ছে...
        </div>
      }
    >
      <PrintableVoterContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
