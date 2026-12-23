"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  Paperclip,
  PieChart,
  Printer,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";
import {
  formatBdt,
  formatMonthKeyBn,
  getTreasuryCategoryLabelBn,
  TREASURY_STATUS_META,
  TREASURY_TYPE_META,
} from "@/lib/treasury/constants";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import type { TreasuryTransaction } from "@/types/database";

export interface TreasuryAnalyticsData {
  totalBalance: number;
  activeBalance: number;
  monthIncome: number;
  monthExpense: number;
  totalIncome: number;
  totalExpense: number;
  pendingTxs: TreasuryTransaction[];
  cashflowBars: Array<{
    monthKey: string;
    label: string;
    income: number;
    expense: number;
  }>;
  maxCashflowVal: number;
  topIncomeCats: Array<{ category: string; label: string; amount: number }>;
  maxIncCat: number;
  topExpenseCats: Array<{ category: string; label: string; amount: number }>;
  maxExpCat: number;
  wardBreakdown: Array<{ ward: string; label: string; amount: number }>;
  maxWardAmt: number;
}

const INCOME_BAR_COLORS = [
  "bg-emerald-500",
  "bg-teal-500",
  "bg-sky-500",
  "bg-amber-500",
  "bg-indigo-500",
];

const EXPENSE_BAR_COLORS = [
  "bg-rose-500",
  "bg-orange-500",
  "bg-pink-500",
  "bg-violet-500",
  "bg-amber-600",
  "bg-red-600",
];

const WARD_PILL_COLORS = [
  "bg-emerald-500",
  "bg-sky-500",
  "bg-amber-500",
  "bg-violet-500",
  "bg-teal-500",
];

export function TreasuryOverviewTab({
  analytics,
  transactions,
  duesMonth,
  duesPaidCount,
  duesTotalCount,
  duesCollectedAmount,
  canEdit,
  isPending,
  onReviewLegacyPending,
  onOpenTab,
}: {
  analytics: TreasuryAnalyticsData;
  transactions: TreasuryTransaction[];
  duesMonth: string;
  duesPaidCount: number;
  duesTotalCount: number;
  duesCollectedAmount: number;
  canEdit: boolean;
  isPending: boolean;
  onReviewLegacyPending: (txId: string, decision: "approve" | "reject") => void;
  onOpenTab: (tab: "dues" | "ledger") => void;
}) {
  const grossFlow = analytics.totalIncome + analytics.totalExpense;
  const incomePct =
    grossFlow > 0 ? Math.round((analytics.totalIncome / grossFlow) * 100) : 100;
  const netBalance = analytics.totalIncome - analytics.totalExpense;
  const duesPct =
    duesTotalCount > 0 ? Math.round((duesPaidCount / duesTotalCount) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Legacy Pending Queue (only if older unposted entries remain) */}
      {analytics.pendingTxs.length > 0 && (
        <div className="rounded-3xl border border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50/70 p-4 shadow-2xs">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-950 sm:text-sm">
              <ShieldAlert className="h-4.5 w-4.5 text-amber-600" />
              <span>
                অপেক্ষমাণ এন্ট্রি ({toBengaliDigits(analytics.pendingTxs.length)}টি)
              </span>
            </div>
            {!canEdit && (
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                কোষাধ্যক্ষ নিষ্পত্তি করবেন
              </span>
            )}
          </div>
          <div className="space-y-2">
            {analytics.pendingTxs.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-white px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-black text-[#004D38]">
                      {tx.receipt_no}
                    </span>
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 font-extrabold text-rose-800">
                      {formatBdt(tx.amount)}
                    </span>
                    <span className="font-bold text-[#0D1B16]">{tx.title}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {getTreasuryCategoryLabelBn(tx.category)} • {tx.account_name}
                    {tx.attachment_url && (
                      <a
                        href={tx.attachment_url}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-2 inline-flex items-center gap-0.5 font-bold text-sky-700 underline"
                      >
                        <Paperclip className="h-3 w-3" /> মেমো
                      </a>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/admin/treasury/receipt/${tx.id}`}
                    target="_blank"
                    className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-50"
                  >
                    রসিদ
                  </Link>
                  {canEdit && (
                    <>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => onReviewLegacyPending(tx.id, "approve")}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-extrabold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>পোস্ট করুন</span>
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => onReviewLegacyPending(tx.id, "reject")}
                        className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 font-extrabold text-white hover:bg-rose-700 disabled:opacity-60"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>বাতিল</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Colorful KPI Summary Tiles */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50/70 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800">
            <span>সর্বমোট আয়</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1 font-mono text-lg font-black text-emerald-900 tabular-nums sm:text-xl">
            {formatBdt(analytics.totalIncome)}
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50 to-orange-50/60 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-rose-800">
            <span>সর্বমোট ব্যয়</span>
            <ArrowUpRight className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-1 font-mono text-lg font-black text-rose-900 tabular-nums sm:text-xl">
            {formatBdt(analytics.totalExpense)}
          </div>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 to-indigo-50/60 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-sky-900">
            <span>নিট উদ্বৃত্ত</span>
            <TrendingUp className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-1 font-mono text-lg font-black text-sky-950 tabular-nums sm:text-xl">
            {formatBdt(netBalance)}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenTab("dues")}
          className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50/70 p-3.5 text-left shadow-2xs transition hover:border-amber-300"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-amber-900">
            <span>চাঁদা আদায়</span>
            <UserCheck className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-1">
            <span className="font-mono text-lg font-black text-amber-950 tabular-nums sm:text-xl">
              {toBengaliDigits(duesPct)}%
            </span>
            <span className="text-[11px] font-bold text-amber-800">
              {toBengaliDigits(duesPaidCount)}/{toBengaliDigits(duesTotalCount)} জন
            </span>
          </div>
        </button>
      </div>

      {/* Charts + Breakdown Grid */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left: 6-Month Cashflow + Income vs Expense Meter */}
        <div className="space-y-4 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5 lg:col-span-7">
          {/* Income vs Expense Ratio Meter */}
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
              <span className="text-emerald-700">
                আয় {toBengaliDigits(incomePct)}%
              </span>
              <span className="text-[11px] text-slate-500">আয়-ব্যয় অনুপাত</span>
              <span className="text-rose-700">
                ব্যয় {toBengaliDigits(100 - incomePct)}%
              </span>
            </div>
            <div className="flex h-3 overflow-hidden rounded-full bg-rose-200">
              <div
                className="bg-gradient-to-r from-emerald-500 to-teal-500 transition-all"
                style={{ width: `${incomePct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
                ৬ মাসের আয়-ব্যয় চিত্র
              </h2>
              <div className="flex items-center gap-3 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                  আয়
                </span>
                <span className="inline-flex items-center gap-1 text-rose-700">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                  ব্যয়
                </span>
              </div>
            </div>

            <div className="grid h-44 grid-cols-6 items-end gap-2 border-b border-slate-200 px-1 pb-2">
              {analytics.cashflowBars.map((bar) => {
                const incPct =
                  bar.income > 0
                    ? Math.max(
                        8,
                        Math.round((bar.income / analytics.maxCashflowVal) * 100)
                      )
                    : 0;
                const expPct =
                  bar.expense > 0
                    ? Math.max(
                        8,
                        Math.round((bar.expense / analytics.maxCashflowVal) * 100)
                      )
                    : 0;
                return (
                  <div
                    key={bar.monthKey}
                    className="group relative flex h-full flex-col items-center justify-end gap-1.5"
                  >
                    <div className="pointer-events-none absolute -top-2 z-10 hidden whitespace-nowrap rounded-lg bg-[#022C22] px-2 py-1 text-[10px] font-bold text-white shadow-md group-hover:block">
                      +{formatBdt(bar.income)} / −{formatBdt(bar.expense)}
                    </div>
                    <div className="flex h-32 w-full items-end justify-center gap-1">
                      <div
                        style={{ height: `${incPct}%` }}
                        className="w-3.5 rounded-t-lg bg-gradient-to-t from-emerald-600 to-teal-400 transition-all group-hover:brightness-110 sm:w-5"
                      />
                      <div
                        style={{ height: `${expPct}%` }}
                        className="w-3.5 rounded-t-lg bg-gradient-to-t from-rose-600 to-orange-400 transition-all group-hover:brightness-110 sm:w-5"
                      />
                    </div>
                    <span className="text-[10px] font-bold text-slate-600">
                      {bar.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ward Collection */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-[#004D38]">
              ইউনিট ও ওয়ার্ড অনুযায়ী আয়
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {analytics.wardBreakdown.map((w, idx) => (
                <div key={w.ward} className="space-y-1 text-[11px]">
                  <div className="flex justify-between font-semibold text-slate-700">
                    <span>{w.label}</span>
                    <span className="font-mono font-extrabold text-[#004D38]">
                      {formatBdt(w.amount)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${WARD_PILL_COLORS[idx % WARD_PILL_COLORS.length]}`}
                      style={{
                        width: `${
                          w.amount > 0
                            ? Math.max(
                                6,
                                Math.round(
                                  (w.amount / analytics.maxWardAmt) * 100
                                )
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Colorful Income & Expense Category Breakdown + Monthly Dues */}
        <div className="space-y-4 lg:col-span-5">
          {/* Income Breakdown */}
          <div className="rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <PieChart className="h-4 w-4 text-emerald-600" />
                <h2 className="text-sm font-extrabold text-[#0D1B16]">
                  আয়ের উৎসসমূহ
                </h2>
              </div>
              <span className="font-mono text-xs font-black text-emerald-700">
                {formatBdt(analytics.totalIncome)}
              </span>
            </div>
            {analytics.topIncomeCats.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">
                এখনো কোনো আয় নেই
              </p>
            ) : (
              <div className="space-y-2">
                {analytics.topIncomeCats.slice(0, 5).map((item, idx) => (
                  <div key={item.category} className="space-y-1 text-xs">
                    <div className="flex justify-between font-semibold text-slate-700">
                      <span>{item.label}</span>
                      <span className="font-mono font-bold text-[#0D1B16]">
                        {formatBdt(item.amount)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-emerald-50">
                      <div
                        className={`h-full rounded-full ${INCOME_BAR_COLORS[idx % INCOME_BAR_COLORS.length]}`}
                        style={{
                          width: `${Math.max(
                            6,
                            Math.round((item.amount / analytics.maxIncCat) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Expense Breakdown */}
          <div className="rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <PieChart className="h-4 w-4 text-rose-600" />
                <h2 className="text-sm font-extrabold text-[#0D1B16]">
                  ব্যয়ের খাতসমূহ
                </h2>
              </div>
              <span className="font-mono text-xs font-black text-rose-700">
                {formatBdt(analytics.totalExpense)}
              </span>
            </div>
            {analytics.topExpenseCats.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">
                এখনো কোনো ব্যয় নেই
              </p>
            ) : (
              <div className="space-y-2">
                {analytics.topExpenseCats.slice(0, 5).map((item, idx) => (
                  <div key={item.category} className="space-y-1 text-xs">
                    <div className="flex justify-between font-semibold text-slate-700">
                      <span>{item.label}</span>
                      <span className="font-mono font-bold text-[#0D1B16]">
                        {formatBdt(item.amount)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-rose-50">
                      <div
                        className={`h-full rounded-full ${EXPENSE_BAR_COLORS[idx % EXPENSE_BAR_COLORS.length]}`}
                        style={{
                          width: `${Math.max(
                            6,
                            Math.round((item.amount / analytics.maxExpCat) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Monthly Dues Mini Banner */}
          <div className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 to-emerald-50/40 p-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-amber-950">
                  {formatMonthKeyBn(duesMonth)} — চাঁদা সংগ্রহ
                </div>
                <div className="mt-0.5 text-[11px] font-semibold text-amber-900">
                  {toBengaliDigits(duesPaidCount)}/{toBengaliDigits(duesTotalCount)} জন •{" "}
                  <strong className="font-mono text-[#004D38]">
                    {formatBdt(duesCollectedAmount)}
                  </strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenTab("dues")}
                className="inline-flex items-center gap-1 rounded-xl bg-[#004D38] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#003A2A]"
              >
                <span>তালিকা</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-500 transition-all"
                style={{ width: `${duesPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
            সাম্প্রতিক লেনদেন
          </h2>
          <button
            type="button"
            onClick={() => onOpenTab("ledger")}
            className="text-xs font-extrabold text-[#006A4E] hover:underline"
          >
            সব দেখুন →
          </button>
        </div>

        {transactions.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            এখনো কোনো লেনদেন নেই।
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {transactions.slice(0, 6).map((tx) => {
              const tm = TREASURY_TYPE_META[tx.type];
              const sm = TREASURY_STATUS_META[tx.status];
              const isInactive =
                tx.status === "voided" || tx.status === "rejected";
              const TxIcon =
                tx.type === "income"
                  ? ArrowDownLeft
                  : tx.type === "expense"
                    ? ArrowUpRight
                    : ArrowLeftRight;
              const iconBg =
                tx.type === "income"
                  ? "bg-emerald-100 text-emerald-700"
                  : tx.type === "expense"
                    ? "bg-rose-100 text-rose-700"
                    : "bg-sky-100 text-sky-700";

              return (
                <div
                  key={tx.id}
                  className={`flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs ${
                    isInactive ? "opacity-50 line-through" : ""
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconBg}`}
                    >
                      <TxIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-extrabold text-[#0D1B16]">
                          {tx.title}
                        </span>
                        {tx.party_role === "donor" && (
                          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                            বাইরের দাতা
                          </span>
                        )}
                        {tx.is_reversed && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            রিভার্সড
                          </span>
                        )}
                        {tx.is_reversal && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                            সমন্বয়
                          </span>
                        )}
                        {tx.status !== "posted" && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${sm.cls}`}
                          >
                            {sm.labelBn}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-slate-500">
                        <span className="font-mono font-bold text-[#004D38]">
                          {tx.receipt_no}
                        </span>{" "}
                        • {formatBengaliDate(tx.transaction_date)} • {tx.account_name}
                        {tx.party_name ? ` • ${tx.party_name}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono text-sm font-black tabular-nums ${
                        tx.type === "income"
                          ? "text-emerald-700"
                          : tx.type === "expense"
                            ? "text-rose-700"
                            : "text-sky-700"
                      }`}
                    >
                      {tm.sign}
                      {formatBdt(tx.amount)}
                    </span>
                    <Link
                      href={`/admin/treasury/receipt/${tx.id}`}
                      target="_blank"
                      title="রসিদ দেখুন"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-[#006A4E] hover:text-[#004D38]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
