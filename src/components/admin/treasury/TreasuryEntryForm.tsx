"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Award,
  Calendar,
  ChevronDown,
  ChevronUp,
  HeartHandshake,
  Loader2,
  Lock,
  Search,
  Sparkles,
  UserCheck,
  Wallet,
} from "lucide-react";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import {
  formatBdt,
  formatMonthKeyBn,
  TREASURY_EXPENSE_CATEGORIES,
  TREASURY_INCOME_CATEGORIES,
  TREASURY_WARDS,
} from "@/lib/treasury/constants";
import { toBengaliDigits } from "@/lib/utils/bengali";
import type {
  TreasuryAccount,
  TreasuryRosterPerson,
  TreasuryTransactionType,
} from "@/types/database";

export type IncomeSourceMode = "roster" | "external_donor" | "other";

export interface SmartEntrySubmitPayload {
  type: TreasuryTransactionType;
  amount: number;
  category: string;
  title: string;
  notes?: string;
  account_id: string;
  target_account_id?: string | null;
  party_name?: string;
  party_mobile?: string;
  party_role?: "leader" | "member" | "donor" | "vendor" | null;
  linked_person_type?: "leader" | "member" | null;
  linked_person_id?: string | null;
  collector_name?: string;
  ward?: string;
  billing_month?: string | null;
  program_tag?: string;
  payment_ref?: string;
  attachment_url?: string | null;
  transaction_date?: string;
}

const QUICK_AMOUNTS = [200, 500, 1000, 2000, 5000] as const;

export function TreasuryEntryForm({
  accounts,
  roster,
  recentMonths,
  lockedMonths,
  defaultMonthlyDues,
  entryType,
  incomeSource,
  accountId,
  targetAccountId,
  category,
  amountInput,
  title,
  partyName,
  partyMobile,
  collectorName,
  linkedPersonType,
  linkedPersonId,
  ward,
  billingMonth,
  txDate,
  paymentRef,
  programTag,
  notes,
  attachmentUrl,
  isPending,
  onChangeField,
  onSwitchType,
  onSwitchIncomeSource,
  onSelectPerson,
  onClearPerson,
  onSubmit,
  onCancel,
}: {
  accounts: TreasuryAccount[];
  roster: TreasuryRosterPerson[];
  recentMonths: string[];
  lockedMonths: Set<string>;
  defaultMonthlyDues: number;
  entryType: TreasuryTransactionType;
  incomeSource: IncomeSourceMode;
  accountId: string;
  targetAccountId: string;
  category: string;
  amountInput: string;
  title: string;
  partyName: string;
  partyMobile: string;
  collectorName: string;
  linkedPersonType: "leader" | "member" | null;
  linkedPersonId: string | null;
  ward: string;
  billingMonth: string;
  txDate: string;
  paymentRef: string;
  programTag: string;
  notes: string;
  attachmentUrl: string;
  isPending: boolean;
  onChangeField: (field: string, value: string) => void;
  onSwitchType: (next: TreasuryTransactionType) => void;
  onSwitchIncomeSource: (mode: IncomeSourceMode) => void;
  onSelectPerson: (p: TreasuryRosterPerson) => void;
  onClearPerson: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}) {
  const [rosterSearch, setRosterSearch] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.is_active),
    [accounts]
  );

  const filteredRoster = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return roster.slice(0, 10);
    return roster
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.designationOrUnit.toLowerCase().includes(q) ||
          (p.mobile ?? "").includes(q)
      )
      .slice(0, 10);
  }, [roster, rosterSearch]);

  const monthLocked = lockedMonths.has((txDate || "").slice(0, 7));

  const submitLabel =
    entryType === "income"
      ? "আয় সংরক্ষণ ও রসিদ তৈরি"
      : entryType === "expense"
        ? "ব্যয় সংরক্ষণ ও ভাউচার তৈরি"
        : "ট্রান্সফার সম্পন্ন করুন";

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-6"
    >
      {/* 1. Compact Type Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#F3F8F5] p-1.5">
        {(
          [
            {
              type: "income",
              label: "আয় জমা",
              icon: ArrowDownLeft,
              activeCls: "bg-gradient-to-r from-[#006A4E] to-[#059669] text-white shadow-sm",
            },
            {
              type: "expense",
              label: "ব্যয় / খরচ",
              icon: ArrowUpRight,
              activeCls: "bg-gradient-to-r from-[#C81E2B] to-[#E11D48] text-white shadow-sm",
            },
            {
              type: "transfer",
              label: "ট্রান্সফার",
              icon: ArrowLeftRight,
              activeCls: "bg-gradient-to-r from-sky-700 to-cyan-600 text-white shadow-sm",
            },
          ] as const
        ).map((opt) => {
          const Icon = opt.icon;
          const active = entryType === opt.type;
          return (
            <button
              key={opt.type}
              type="button"
              onClick={() => onSwitchType(opt.type)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                active ? opt.activeCls : "text-slate-600 hover:text-[#004D38]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {monthLocked && (
        <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-900">
          <Lock className="h-4 w-4 shrink-0 text-red-600" />
          <span>এই মাসের হিসাব অডিট লক করা আছে। খোলা মাসের তারিখ দিন।</span>
        </div>
      )}

      {/* 2. Income Source Mode Selector (Super Clear Answer to Member vs External Donor) */}
      {entryType === "income" && (
        <div className="space-y-2.5 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 to-sky-50/40 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#004D38]">
              টাকা কোথা থেকে এসেছে?
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "roster", label: "সদস্য / নেতা", icon: UserCheck },
                  {
                    id: "external_donor",
                    label: "বাইরের দাতা / অনুদান",
                    icon: HeartHandshake,
                  },
                  { id: "other", label: "অন্যান্য উৎস", icon: Sparkles },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = incomeSource === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSwitchIncomeSource(m.id)}
                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                      active
                        ? m.id === "external_donor"
                          ? "border-sky-600 bg-sky-600 text-white shadow-2xs"
                          : "border-[#004D38] bg-[#004D38] text-white shadow-2xs"
                        : "border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {incomeSource === "roster" && roster.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    placeholder="সদস্যের নাম বা মোবাইল লিখুন..."
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2 pl-8 pr-3 text-xs focus:border-[#006A4E] focus:outline-hidden"
                  />
                </div>
                {linkedPersonId && (
                  <button
                    type="button"
                    onClick={onClearPerson}
                    className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100"
                  >
                    নির্বাচন সরান ✕
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {filteredRoster.map((person) => {
                  const selected =
                    linkedPersonId === person.id &&
                    linkedPersonType === person.kind;
                  return (
                    <button
                      key={`${person.kind}:${person.id}`}
                      type="button"
                      onClick={() => onSelectPerson(person)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                        selected
                          ? "border-[#004D38] bg-[#004D38] text-white"
                          : "border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E]"
                      }`}
                    >
                      {person.kind === "leader" && (
                        <Award className="h-3 w-3 text-amber-500" />
                      )}
                      <span>{person.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {incomeSource === "external_donor" && (
            <div className="grid gap-2.5 pt-1 sm:grid-cols-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <label className="text-[11px] font-extrabold text-sky-950">
                    দাতার নাম *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeField("partyName", "নাম প্রকাশে অনিচ্ছুক শুভাকাঙ্ক্ষী");
                      if (!title) {
                        onChangeField("title", "শুভাকাঙ্ক্ষী অনুদান");
                      }
                    }}
                    className="rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800 hover:bg-sky-200"
                  >
                    নাম গোপন রাখুন
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={partyName}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChangeField("partyName", val);
                    if (!title || title.startsWith("অনুদান —")) {
                      onChangeField(
                        "title",
                        val.trim() ? `অনুদান — ${val.trim()}` : "দলীয় অনুদান"
                      );
                    }
                  }}
                  placeholder="দাতার বা প্রতিষ্ঠানের নাম"
                  className="w-full rounded-xl border border-sky-200 bg-white px-3 py-2 text-xs font-semibold focus:border-sky-600 focus:outline-hidden"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-extrabold text-sky-950">
                  দাতার মোবাইল (ঐচ্ছিক)
                </label>
                <input
                  type="tel"
                  value={partyMobile}
                  onChange={(e) => onChangeField("partyMobile", e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-xl border border-sky-200 bg-white px-3 py-2 font-mono text-xs focus:border-sky-600 focus:outline-hidden"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-extrabold text-sky-950">
                  সংগ্রহকারী / মাধ্যম (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={collectorName}
                  onChange={(e) => onChangeField("collectorName", e.target.value)}
                  placeholder="যিনি অনুদান এনে দিয়েছেন"
                  className="w-full rounded-xl border border-sky-200 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-hidden"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Amount + 1-Tap Wallet Pills */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-5">
          <label
            htmlFor="treasury-amount-fast"
            className="block text-xs font-extrabold text-[#0D1B16]"
          >
            টাকার পরিমাণ *
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-lg font-black text-[#006A4E]">
              ৳
            </span>
            <input
              id="treasury-amount-fast"
              type="number"
              required
              min={1}
              max={50000000}
              step={1}
              value={amountInput}
              onChange={(e) => onChangeField("amountInput", e.target.value)}
              placeholder={String(defaultMonthlyDues || 500)}
              className="w-full rounded-2xl border-2 border-[#DBE7E1] bg-[#F8FBFA] py-2.5 pl-9 pr-3 font-mono text-xl font-black text-[#0D1B16] focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => onChangeField("amountInput", String(amt))}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-extrabold transition ${
                  amountInput === String(amt)
                    ? "border-[#004D38] bg-[#004D38] text-white"
                    : "border-[#DBE7E1] bg-[#F4F8F6] text-[#004D38] hover:border-[#006A4E]"
                }`}
              >
                ৳{toBengaliDigits(amt)}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 lg:col-span-7">
          <div className="flex items-center justify-between text-xs font-extrabold text-[#0D1B16]">
            <span>
              {entryType === "income"
                ? "কোন ওয়ালেটে জমা হবে *"
                : entryType === "expense"
                  ? "কোন ওয়ালেট থেকে খরচ *"
                  : "কোন ওয়ালেট থেকে যাবে *"}
            </span>
            <Wallet className="h-3.5 w-3.5 text-[#006A4E]" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {activeAccounts.map((acc) => {
              const selected = accountId === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onChangeField("accountId", acc.id)}
                  className={`rounded-2xl border p-2.5 text-left transition ${
                    selected
                      ? "border-[#006A4E] bg-[#006A4E] text-white shadow-sm"
                      : "border-[#DBE7E1] bg-[#FAFDFB] text-[#0D1B16] hover:border-[#006A4E]/60"
                  }`}
                >
                  <div className="truncate text-xs font-extrabold">{acc.name}</div>
                  <div
                    className={`mt-0.5 font-mono text-[11px] font-bold ${
                      selected ? "text-amber-200" : "text-[#006A4E]"
                    }`}
                  >
                    {formatBdt(acc.current_balance)}
                  </div>
                </button>
              );
            })}
          </div>

          {entryType === "transfer" && (
            <div className="space-y-1.5 pt-1">
              <div className="text-xs font-extrabold text-sky-900">
                গন্তব্য ওয়ালেট (যাবে) *
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {activeAccounts
                  .filter((a) => a.id !== accountId)
                  .map((acc) => {
                    const selected = targetAccountId === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => onChangeField("targetAccountId", acc.id)}
                        className={`rounded-2xl border p-2.5 text-left transition ${
                          selected
                            ? "border-sky-700 bg-sky-700 text-white shadow-sm"
                            : "border-sky-200 bg-sky-50/40 text-sky-950 hover:border-sky-400"
                        }`}
                      >
                        <div className="truncate text-xs font-extrabold">
                          {acc.name}
                        </div>
                        <div
                          className={`mt-0.5 font-mono text-[11px] font-bold ${
                            selected ? "text-sky-100" : "text-sky-700"
                          }`}
                        >
                          {formatBdt(acc.current_balance)}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. 1-Tap Category Chips + Short Title */}
      {entryType !== "transfer" && (
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-[#0D1B16]">খাত বাছুন *</div>
          <div className="flex flex-wrap gap-1.5">
            {(entryType === "income"
              ? TREASURY_INCOME_CATEGORIES
              : TREASURY_EXPENSE_CATEGORIES
            ).map((c) => {
              const active = category === c.value;
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => {
                    onChangeField("category", c.value);
                    if (!title.trim()) {
                      onChangeField(
                        "title",
                        c.value === "monthly_dues"
                          ? `${formatMonthKeyBn(billingMonth)} চাঁদা`
                          : c.labelBn
                      );
                    }
                  }}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? entryType === "income"
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-rose-600 bg-rose-600 text-white"
                      : "border-[#DBE7E1] bg-[#F8FBFA] text-slate-700 hover:border-[#006A4E]"
                  }`}
                >
                  {c.labelBn}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-12">
        <div
          className={
            entryType === "income" && category === "monthly_dues"
              ? "sm:col-span-8"
              : "sm:col-span-12"
          }
        >
          <label className="mb-1 block text-xs font-extrabold text-[#0D1B16]">
            সংক্ষিপ্ত বিবরণ *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => onChangeField("title", e.target.value)}
            placeholder={
              entryType === "income"
                ? "যেমন: ডিসেম্বর চাঁদা / শুভাকাঙ্ক্ষী অনুদান"
                : entryType === "expense"
                  ? "যেমন: পথসভার ব্যানার ও মাইক ভাড়া"
                  : "যেমন: বিকাশ থেকে ক্যাশ-আউট"
            }
            className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 text-sm font-semibold focus:border-[#006A4E] focus:outline-hidden"
          />
        </div>

        {entryType === "income" && category === "monthly_dues" && (
          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-extrabold text-[#0D1B16]">
              কোন মাসের চাঁদা *
            </label>
            <select
              value={billingMonth}
              onChange={(e) => {
                onChangeField("billingMonth", e.target.value);
                if (!title || title.includes("চাঁদা")) {
                  onChangeField(
                    "title",
                    `${formatMonthKeyBn(e.target.value)} চাঁদা`
                  );
                }
              }}
              className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2.5 text-sm font-bold text-[#004D38] focus:border-[#006A4E] focus:outline-hidden"
            >
              {recentMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthKeyBn(m)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* 5. Progressive Disclosure for Optional Details */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-xs font-extrabold text-[#004D38]"
        >
          <span>
            + অতিরিক্ত তথ্য (তারিখ, ওয়ার্ড, TrxID,{" "}
            {entryType === "expense" ? "প্রাপক ও মেমো ছবি" : "মোবাইল ও মেমো"})
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] text-slate-600 shadow-2xs">
            <span>{txDate}</span>
            {showAdvanced ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </span>
        </button>

        {showAdvanced && (
          <div className="mt-3 grid gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">
                তারিখ
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => onChangeField("txDate", e.target.value)}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2 pl-8 pr-3 text-xs font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">
                ওয়ার্ড / ইউনিট
              </label>
              <select
                value={ward}
                onChange={(e) => onChangeField("ward", e.target.value)}
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs font-semibold"
              >
                {TREASURY_WARDS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.labelBn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">
                TrxID / ভাউচার নং
              </label>
              <input
                type="text"
                value={paymentRef}
                onChange={(e) => onChangeField("paymentRef", e.target.value)}
                placeholder="BKA92X... বা ভাউচার নং"
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>

            {entryType === "expense" && (
              <>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">
                    দোকান / প্রাপকের নাম
                  </label>
                  <input
                    type="text"
                    value={partyName}
                    onChange={(e) => onChangeField("partyName", e.target.value)}
                    placeholder="যেমন: মদিনা প্রিন্টিং"
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">
                    প্রাপকের মোবাইল
                  </label>
                  <input
                    type="tel"
                    value={partyMobile}
                    onChange={(e) => onChangeField("partyMobile", e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">
                    কর্মসূচি ট্যাগ
                  </label>
                  <input
                    type="text"
                    value={programTag}
                    onChange={(e) => onChangeField("programTag", e.target.value)}
                    placeholder="যেমন: ওয়ার্ড ১৯ গণসংযোগ"
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </>
            )}

            {entryType === "income" && incomeSource !== "external_donor" && (
              <>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">
                    প্রদানকারীর নাম
                  </label>
                  <input
                    type="text"
                    value={partyName}
                    onChange={(e) => onChangeField("partyName", e.target.value)}
                    placeholder="সদস্য বা দাতার নাম"
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">
                    মোবাইল (WhatsApp রসিদ)
                  </label>
                  <input
                    type="tel"
                    value={partyMobile}
                    onChange={(e) => onChangeField("partyMobile", e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-700">
                অতিরিক্ত নোট
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => onChangeField("notes", e.target.value)}
                placeholder="প্রয়োজনীয় মন্তব্য লিখুন..."
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs"
              />
            </div>

            <div>
              <ImageUploadField
                label="মেমো / রসিদের ছবি"
                folder="treasury"
                value={attachmentUrl}
                onChange={(url) => onChangeField("attachmentUrl", url)}
                placeholder="ছবি আপলোড করুন"
              />
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 sm:text-sm"
        >
          ফিরে যান
        </button>
        <button
          type="submit"
          disabled={isPending || monthLocked}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#022C22] to-[#006A4E] px-6 py-2.5 text-xs font-black text-white shadow-sm transition hover:brightness-110 active:scale-95 disabled:opacity-60 sm:text-sm"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{submitLabel}</span>
        </button>
      </div>
    </form>
  );
}
