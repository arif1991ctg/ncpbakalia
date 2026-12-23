import React, { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { requirePermission } from "@/lib/data/admin-auth";
import { getTreasuryReportData } from "@/lib/data/treasury-queries";
import {
  formatBdt,
  getTreasuryAccountTypeMeta,
  getTreasuryCategoryLabelBn,
  getTreasuryWardLabelBn,
  TREASURY_STATUS_META,
  TREASURY_TYPE_META,
} from "@/lib/treasury/constants";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { VoterPrintToolbar } from "@/components/admin/VoterPrintToolbar";

export const metadata: Metadata = {
  title: "আর্থিক আয়-ব্যয় অডিট প্রতিবেদন",
  robots: { index: false, follow: false },
};

async function PrintableTreasuryReportContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [session, sp] = await Promise.all([
    requirePermission("treasury"),
    searchParamsPromise,
  ]);
  const getStr = (k: string) => {
    const v = sp[k];
    return typeof v === "string" ? v : undefined;
  };
  const autoPrint = getStr("autoprint") === "1";

  const report = await getTreasuryReportData({
    from: getStr("from"),
    to: getStr("to"),
    month: getStr("month"),
    type: getStr("type"),
    accountId: getStr("accountId"),
    ward: getStr("ward"),
    category: getStr("category"),
  });

  const totalWalletBalance = report.accounts.reduce(
    (sum, a) => sum + Number(a.current_balance ?? 0),
    0
  );

  return (
    <div className="min-h-screen bg-slate-100 pb-10 print:min-h-0 print:bg-white print:pb-0">
      <VoterPrintToolbar
        title="আর্থিক আয়-ব্যয় অডিট বিবরণী (PDF)"
        countLabel={`${formatBengaliDate(report.fromDate)} — ${formatBengaliDate(report.toDate)} • ${toBengaliDigits(report.rows.length)}টি লেনদেন`}
        autoPrint={autoPrint}
      />

      <article className="mx-auto my-5 max-w-[210mm] border border-slate-300 bg-white p-6 shadow-md sm:p-8 print:my-0 print:max-w-none print:border-0 print:p-2 print:shadow-none">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#006A4E] pb-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/ncp-logo.png"
              alt="এনসিপি লোগো"
              className="h-14 w-14 shrink-0 object-contain"
            />
            <div>
              <h1 className="text-lg font-extrabold text-[#004D38]">
                জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি
              </h1>
              <p className="text-xs font-bold text-[#E63946]">
                কোষাধ্যক্ষ দপ্তর • অডিট ও আয়-ব্যয় বিবরণী (Treasury Statement)
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                সময়কাল: {formatBengaliDate(report.fromDate)} থেকে{" "}
                {formatBengaliDate(report.toDate)}
              </p>
            </div>
          </div>

          <div className="text-right text-[11px] text-slate-600">
            <div className="font-bold text-[#004D38]">
              প্রস্তুতকারী: {session.profile.full_name}
            </div>
            <div>
              প্রিন্ট: {formatBengaliDate(new Date().toISOString(), { includeTime: true })}
            </div>
          </div>
        </header>

        {/* Financial Period Summary Grid */}
        <section className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-[10px] font-bold text-slate-500">প্রারম্ভিক জের</div>
            <div className="mt-0.5 text-base font-black text-slate-800 tabular-nums">
              {formatBdt(report.openingBalance)}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
            <div className="text-[10px] font-bold text-emerald-800">মোট আয় (+)</div>
            <div className="mt-0.5 text-base font-black text-emerald-800 tabular-nums">
              {formatBdt(report.periodIncome)}
            </div>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
            <div className="text-[10px] font-bold text-rose-800">মোট ব্যয় (−)</div>
            <div className="mt-0.5 text-base font-black text-rose-800 tabular-nums">
              {formatBdt(report.periodExpense)}
            </div>
          </div>
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
            <div className="text-[10px] font-bold text-amber-900">সমাপনী জের</div>
            <div className="mt-0.5 text-base font-black text-[#004D38] tabular-nums">
              {formatBdt(report.closingBalance)}
            </div>
          </div>
        </section>

        {/* Live Wallet Reconciliation Snapshot */}
        <section className="mt-4">
          <h2 className="mb-2 border-l-4 border-[#006A4E] pl-2 text-xs font-extrabold text-[#004D38]">
            ওয়ালেট-ভিত্তিক বর্তমান স্থিতি (মোট: {formatBdt(totalWalletBalance)})
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {report.accounts.map((acc) => {
              const tMeta = getTreasuryAccountTypeMeta(acc.account_type);
              return (
                <div
                  key={acc.id}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <div className="text-[10px] font-bold text-slate-500">
                    {tMeta.shortBn} • {acc.name}
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-black text-[#0D1B16] tabular-nums">
                    {formatBdt(acc.current_balance)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Itemized Statement Table */}
        <section className="mt-5">
          <h2 className="mb-2 border-l-4 border-[#006A4E] pl-2 text-xs font-extrabold text-[#004D38]">
            বিস্তারিত লেনদেন বিবরণী ({toBengaliDigits(report.rows.length)}টি)
          </h2>
          <div className="overflow-hidden rounded-xl border border-slate-300">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead className="bg-[#004D38] text-white">
                <tr>
                  <th className="px-2.5 py-2">তারিখ ও রসিদ</th>
                  <th className="px-2.5 py-2">খাত ও বিবরণ</th>
                  <th className="px-2.5 py-2">দাতা/প্রাপক ও ওয়ার্ড</th>
                  <th className="px-2.5 py-2">ওয়ালেট</th>
                  <th className="px-2.5 py-2 text-right">পরিমাণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-slate-500"
                    >
                      এই সময়কাল ও ফিল্টারে কোনো লেনদেন পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  report.rows.map((tx) => {
                    const typeMeta = TREASURY_TYPE_META[tx.type];
                    const isVoided = tx.status === "voided" || tx.status === "rejected";
                    const isPending = tx.status === "pending_approval";
                    return (
                      <tr
                        key={tx.id}
                        className={
                          isVoided
                            ? "bg-red-50/40 text-slate-400 line-through"
                            : isPending
                              ? "bg-amber-50/50"
                              : ""
                        }
                      >
                        <td className="px-2.5 py-2 align-top">
                          <div className="font-semibold text-slate-800">
                            {formatBengaliDate(tx.transaction_date)}
                          </div>
                          <div className="font-mono text-[10px] font-bold text-[#004D38]">
                            {tx.receipt_no}
                          </div>
                          {tx.is_reversed && (
                            <div className="mt-0.5 text-[9px] font-bold text-amber-800">
                              রিভার্সড ↔ {tx.reversed_by_receipt_no}
                            </div>
                          )}
                          {tx.is_reversal && (
                            <div className="mt-0.5 text-[9px] font-bold text-indigo-700">
                              রিভার্সাল ← {tx.reversal_of_receipt_no}
                            </div>
                          )}
                          {tx.status !== "posted" && (
                            <div className="mt-0.5 text-[9px] font-bold text-red-700 no-underline">
                              {TREASURY_STATUS_META[tx.status].labelBn}
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-top">
                          <div className="font-bold text-[#0D1B16]">
                            [{typeMeta.labelBn}] {getTreasuryCategoryLabelBn(tx.category)}
                          </div>
                          <div className="text-slate-600">{tx.title}</div>
                        </td>
                        <td className="px-2.5 py-2 align-top">
                          <div className="font-semibold text-slate-700">
                            {tx.party_name || "—"}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {getTreasuryWardLabelBn(tx.ward)}
                          </div>
                        </td>
                        <td className="px-2.5 py-2 align-top">
                          <div>{tx.account_name}</div>
                          {tx.target_account_name && (
                            <div className="text-[10px] text-sky-700">
                              → {tx.target_account_name}
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-2 text-right align-top font-mono text-xs font-extrabold tabular-nums">
                          {typeMeta.sign}
                          {formatBdt(tx.amount)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="mt-12 grid grid-cols-3 gap-6 border-t border-slate-200 pt-10 text-center text-xs font-bold text-slate-700">
          <div>
            <div className="mb-1 border-b border-slate-400 pb-6" />
            <div>কোষাধ্যক্ষ</div>
            <div className="text-[10px] font-normal text-slate-500">
              এনসিপি বাকলিয়া থানা কমিটি
            </div>
          </div>
          <div>
            <div className="mb-1 border-b border-slate-400 pb-6" />
            <div>সদস্য সচিব</div>
            <div className="text-[10px] font-normal text-slate-500">
              এনসিপি বাকলিয়া থানা কমিটি
            </div>
          </div>
          <div>
            <div className="mb-1 border-b border-slate-400 pb-6" />
            <div>আহ্বায়ক / সুপার এডমিন</div>
            <div className="text-[10px] font-normal text-slate-500">
              নিরীক্ষা ও অনুমোদন
            </div>
          </div>
        </footer>
      </article>
    </div>
  );
}

export default function PrintableTreasuryReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-10 text-center text-sm font-semibold text-slate-600">
          অডিট প্রতিবেদন তৈরি হচ্ছে...
        </div>
      }
    >
      <PrintableTreasuryReportContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
