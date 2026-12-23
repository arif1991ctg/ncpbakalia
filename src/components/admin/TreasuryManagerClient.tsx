"use client";

import React, { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Award,
  Banknote,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  History,
  Landmark,
  Loader2,
  Lock,
  MessageCircle,
  Paperclip,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Unlock,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import {
  recordTreasuryTransactionAction,
  reviewTreasuryTransactionAction,
  reverseTreasuryTransactionAction,
  toggleTreasuryMonthLockAction,
  updateTreasurySettingsAction,
  upsertTreasuryAccountAction,
} from "@/app/actions/treasury";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import type { AdminTreasuryBundle } from "@/lib/data/treasury-queries";
import {
  applyPostedTransactionToTotals,
  formatBdt,
  formatMonthKeyBn,
  getCurrentDhakaDateIso,
  getCurrentMonthKey,
  getRecentMonthKeys,
  getTreasuryAccountTypeMeta,
  getTreasuryCategoryLabelBn,
  getTreasuryWardLabelBn,
  TREASURY_ACCOUNT_TYPES,
  TREASURY_EXPENSE_CATEGORIES,
  TREASURY_INCOME_CATEGORIES,
  TREASURY_STATUS_META,
  TREASURY_TYPE_META,
  TREASURY_WARDS,
} from "@/lib/treasury/constants";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import type {
  TreasuryAccount,
  TreasuryAccountType,
  TreasuryRosterPerson,
  TreasuryTransaction,
  TreasuryTransactionType,
} from "@/types/database";

type TreasuryTab =
  | "overview"
  | "entry"
  | "dues"
  | "ledger"
  | "accounts"
  | "audit";

const VALID_TABS = new Set<TreasuryTab>([
  "overview",
  "entry",
  "dues",
  "ledger",
  "accounts",
  "audit",
]);

function getAccountIcon(type: TreasuryAccountType) {
  if (type === "cash") return Banknote;
  if (type === "bkash" || type === "nagad") return Smartphone;
  if (type === "bank") return Building2;
  return Wallet;
}

function downloadTreasuryCsv(rows: TreasuryTransaction[]) {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const headers = [
    "রসিদ নং",
    "তারিখ",
    "ধরন",
    "অবস্থা",
    "খাত",
    "বিবরণ",
    "পরিমাণ (BDT)",
    "ওয়ালেট",
    "গন্তব্য ওয়ালেট",
    "দাতা/প্রাপক",
    "মোবাইল",
    "ওয়ার্ড/ইউনিট",
    "রেফারেন্স/TrxID",
    "এন্ট্রিকারী",
  ];
  const lines = [
    headers.map(esc).join(","),
    ...rows.map((r) =>
      [
        r.receipt_no,
        r.transaction_date,
        TREASURY_TYPE_META[r.type]?.labelBn ?? r.type,
        TREASURY_STATUS_META[r.status]?.labelBn ?? r.status,
        getTreasuryCategoryLabelBn(r.category),
        r.title,
        r.amount,
        r.account_name,
        r.target_account_name ?? "",
        r.party_name ?? "",
        r.party_mobile ?? "",
        getTreasuryWardLabelBn(r.ward),
        r.payment_ref ?? "",
        r.created_by_name,
      ]
        .map(esc)
        .join(",")
    ),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ncp-bakalia-treasury-${getCurrentDhakaDateIso()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildDuesWhatsAppUrl(mobile: string | null, message: string): string | null {
  const digits = String(mobile ?? "").replace(/\D/g, "");
  if (!digits) return null;
  const normalized = digits.startsWith("880")
    ? digits
    : digits.startsWith("0")
      ? `88${digits}`
      : `880${digits}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function TreasuryManagerClient({
  bundle,
  isSuperAdmin,
  currentUserName,
  initialTab,
  initialEntryMode,
}: {
  bundle: AdminTreasuryBundle;
  isSuperAdmin: boolean;
  currentUserName: string;
  initialTab?: string;
  initialEntryMode?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const resolvedInitTab: TreasuryTab =
    initialTab && VALID_TABS.has(initialTab as TreasuryTab)
      ? (initialTab as TreasuryTab)
      : "overview";
  const resolvedInitMode: TreasuryTransactionType =
    initialEntryMode === "expense" || initialEntryMode === "transfer"
      ? initialEntryMode
      : "income";

  const [activeTab, setActiveTab] = useState<TreasuryTab>(resolvedInitTab);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    msg: string;
    receiptId?: string;
    receiptNo?: string;
  } | null>(null);

  // Entry Form State
  const [entryType, setEntryType] =
    useState<TreasuryTransactionType>(resolvedInitMode);
  const [amountInput, setAmountInput] = useState("");
  const [category, setCategory] = useState(
    resolvedInitMode === "expense"
      ? "program_event"
      : resolvedInitMode === "transfer"
        ? "wallet_transfer"
        : "monthly_dues"
  );
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [accountId, setAccountId] = useState(
    bundle.accounts.find((a) => a.is_active)?.id ?? ""
  );
  const [targetAccountId, setTargetAccountId] = useState(
    bundle.accounts.find((a, idx) => idx > 0 && a.is_active)?.id ?? ""
  );
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [linkedPersonType, setLinkedPersonType] = useState<
    "leader" | "member" | null
  >(null);
  const [linkedPersonId, setLinkedPersonId] = useState<string | null>(null);
  const [ward, setWard] = useState("thana");
  const [billingMonth, setBillingMonth] = useState(getCurrentMonthKey());
  const [programTag, setProgramTag] = useState("");
  const [paymentRef, setPaymentRef] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [txDate, setTxDate] = useState(getCurrentDhakaDateIso());
  const [rosterSearch, setRosterSearch] = useState("");

  // Dues Matrix State
  const [duesMonth, setDuesMonth] = useState(getCurrentMonthKey());
  const [duesWard, setDuesWard] = useState("all");
  const [duesKind, setDuesKind] = useState<"all" | "leader" | "member">("all");
  const [duesStatusFilter, setDuesStatusFilter] = useState<
    "all" | "paid" | "unpaid"
  >("all");
  const [duesSearch, setDuesSearch] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Ledger Filter & Void Modal State
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerType, setLedgerType] = useState("all");
  const [ledgerStatus, setLedgerStatus] = useState("all");
  const [ledgerAccount, setLedgerAccount] = useState("all");
  const [ledgerWard, setLedgerWard] = useState("all");
  const [ledgerFrom, setLedgerFrom] = useState(
    `${getCurrentMonthKey()}-01`
  );
  const [ledgerTo, setLedgerTo] = useState(getCurrentDhakaDateIso());
  const [voidTarget, setVoidTarget] = useState<TreasuryTransaction | null>(
    null
  );
  const [voidReason, setVoidReason] = useState("");

  // Account & Policy Settings State
  const [editAccount, setEditAccount] = useState<{
    id?: string;
    name: string;
    account_type: TreasuryAccountType;
    holder_label: string;
    account_number_masked: string;
    opening_balance: string;
    is_active: boolean;
  } | null>(null);
  const [thresholdInput, setThresholdInput] = useState(
    String(bundle.settings.expense_approval_threshold)
  );
  const [voucherAboveInput, setVoucherAboveInput] = useState(
    String(bundle.settings.require_voucher_above)
  );
  const [defaultDuesInput, setDefaultDuesInput] = useState(
    String(bundle.settings.default_monthly_dues)
  );

  const recentMonths = useMemo(() => getRecentMonthKeys(12), []);
  const currentMonthKey = useMemo(() => getCurrentMonthKey(), []);
  const lockedSet = useMemo(
    () => new Set(bundle.settings.locked_months),
    [bundle.settings.locked_months]
  );

  const switchEntryType = (next: TreasuryTransactionType) => {
    setEntryType(next);
    setFeedback(null);
    if (next === "income") {
      setCategory("monthly_dues");
    } else if (next === "expense") {
      setCategory("program_event");
    } else {
      setCategory("wallet_transfer");
      if (!targetAccountId || targetAccountId === accountId) {
        const alt = bundle.accounts.find((a) => a.is_active && a.id !== accountId);
        if (alt) setTargetAccountId(alt.id);
      }
    }
  };

  const openEntryTab = (
    mode: TreasuryTransactionType,
    prefillAcctId?: string
  ) => {
    switchEntryType(mode);
    if (prefillAcctId) setAccountId(prefillAcctId);
    setActiveTab("entry");
  };

  // Core Financial KPIs & Chart Computations
  const analytics = useMemo(() => {
    const totalBalance = bundle.accounts.reduce(
      (s, a) => s + Number(a.current_balance ?? 0),
      0
    );
    const activeBalance = bundle.accounts
      .filter((a) => a.is_active)
      .reduce((s, a) => s + Number(a.current_balance ?? 0), 0);

    const netTotals = { income: 0, expense: 0 };
    const monthTotals = { income: 0, expense: 0 };
    const expenseByCat = new Map<string, number>();
    const incomeByWard = new Map<string, number>();
    const monthFlow = new Map<string, { income: number; expense: number }>();

    const last6 = getRecentMonthKeys(6).reverse();
    for (const mk of last6) {
      monthFlow.set(mk, { income: 0, expense: 0 });
    }

    const pendingTxs: TreasuryTransaction[] = [];

    for (const tx of bundle.transactions) {
      if (tx.status === "pending_approval") {
        pendingTxs.push(tx);
        continue;
      }
      if (tx.status !== "posted") continue;
      const amt = Number(tx.amount ?? 0);

      applyPostedTransactionToTotals(tx, netTotals);
      if (tx.month_key === currentMonthKey) {
        applyPostedTransactionToTotals(tx, monthTotals);
      }

      const mf = monthFlow.get(tx.month_key);
      if (mf) applyPostedTransactionToTotals(tx, mf);

      // Reversed originals and reversal adjustments net to 0 on category/ward breakdown
      if (tx.is_reversed || tx.is_reversal) continue;

      if (tx.type === "income") {
        const w = tx.ward || "thana";
        incomeByWard.set(w, (incomeByWard.get(w) ?? 0) + amt);
      } else if (tx.type === "expense") {
        expenseByCat.set(
          tx.category,
          (expenseByCat.get(tx.category) ?? 0) + amt
        );
      }
    }

    const monthIncome = monthTotals.income;
    const monthExpense = monthTotals.expense;
    const totalIncome = netTotals.income;
    const totalExpense = netTotals.expense;

    const cashflowBars = last6.map((mk) => ({
      monthKey: mk,
      label: formatMonthKeyBn(mk).split(" ")[0] ?? mk,
      ...(monthFlow.get(mk) ?? { income: 0, expense: 0 }),
    }));
    const maxCashflowVal = Math.max(
      1,
      ...cashflowBars.flatMap((b) => [b.income, b.expense])
    );

    const topExpenseCats = Array.from(expenseByCat.entries())
      .map(([cat, amount]) => ({
        category: cat,
        label: getTreasuryCategoryLabelBn(cat),
        amount,
      }))
      .sort((a, b) => b.amount - a.amount);
    const maxExpCat = Math.max(1, topExpenseCats[0]?.amount ?? 1);

    const wardBreakdown = TREASURY_WARDS.map((w) => ({
      ward: w.value,
      label: w.labelBn,
      amount: incomeByWard.get(w.value) ?? 0,
    }));
    const maxWardAmt = Math.max(1, ...wardBreakdown.map((w) => w.amount));

    return {
      totalBalance,
      activeBalance,
      monthIncome,
      monthExpense,
      totalIncome,
      totalExpense,
      pendingTxs,
      cashflowBars,
      maxCashflowVal,
      topExpenseCats,
      maxExpCat,
      wardBreakdown,
      maxWardAmt,
    };
  }, [bundle.accounts, bundle.transactions, currentMonthKey]);

  // Dues Matrix Mapping
  const duesStats = useMemo(() => {
    const paidMap = new Map<string, TreasuryTransaction>();
    for (const tx of bundle.transactions) {
      if (
        tx.status === "posted" &&
        !tx.is_reversed &&
        !tx.is_reversal &&
        tx.type === "income" &&
        tx.category === "monthly_dues" &&
        tx.billing_month === duesMonth &&
        tx.linked_person_id &&
        tx.linked_person_type
      ) {
        paidMap.set(`${tx.linked_person_type}:${tx.linked_person_id}`, tx);
      }
    }

    const items = bundle.roster.map((person) => {
      const paidTx = paidMap.get(`${person.kind}:${person.id}`) ?? null;
      return { person, paidTx };
    });

    const filtered = items.filter(({ person, paidTx }) => {
      if (duesWard !== "all" && person.ward !== duesWard) return false;
      if (duesKind !== "all" && person.kind !== duesKind) return false;
      if (duesStatusFilter === "paid" && !paidTx) return false;
      if (duesStatusFilter === "unpaid" && paidTx) return false;
      if (duesSearch.trim()) {
        const q = duesSearch.trim().toLowerCase();
        const hit =
          person.name.toLowerCase().includes(q) ||
          person.designationOrUnit.toLowerCase().includes(q) ||
          (person.mobile ?? "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    const totalRoster = items.length;
    const paidCount = items.filter((i) => i.paidTx !== null).length;
    const collectedForMonth = items.reduce(
      (s, i) => s + (i.paidTx ? i.paidTx.amount : 0),
      0
    );

    return { totalRoster, paidCount, collectedForMonth, filtered };
  }, [
    bundle.roster,
    bundle.transactions,
    duesMonth,
    duesWard,
    duesKind,
    duesStatusFilter,
    duesSearch,
  ]);

  const filteredRosterPicker = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return bundle.roster.slice(0, 12);
    return bundle.roster
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.designationOrUnit.toLowerCase().includes(q) ||
          (p.mobile ?? "").includes(q)
      )
      .slice(0, 12);
  }, [bundle.roster, rosterSearch]);

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return bundle.transactions.filter((tx) => {
      if (ledgerType !== "all" && tx.type !== ledgerType) return false;
      if (ledgerStatus !== "all" && tx.status !== ledgerStatus) return false;
      if (
        ledgerAccount !== "all" &&
        tx.account_id !== ledgerAccount &&
        tx.target_account_id !== ledgerAccount
      ) {
        return false;
      }
      if (ledgerWard !== "all" && tx.ward !== ledgerWard) return false;
      if (ledgerFrom && (tx.transaction_date || "") < ledgerFrom) return false;
      if (ledgerTo && (tx.transaction_date || "") > ledgerTo) return false;
      if (q) {
        const text = `${tx.receipt_no} ${tx.title} ${tx.party_name ?? ""} ${
          tx.party_mobile ?? ""
        } ${tx.payment_ref ?? ""} ${getTreasuryCategoryLabelBn(tx.category)}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [
    bundle.transactions,
    ledgerSearch,
    ledgerType,
    ledgerStatus,
    ledgerAccount,
    ledgerWard,
    ledgerFrom,
    ledgerTo,
  ]);

  const printReportHref = useMemo(() => {
    const params = new URLSearchParams();
    if (ledgerFrom) params.set("from", ledgerFrom);
    if (ledgerTo) params.set("to", ledgerTo);
    if (ledgerType !== "all") params.set("type", ledgerType);
    if (ledgerAccount !== "all") params.set("accountId", ledgerAccount);
    if (ledgerWard !== "all") params.set("ward", ledgerWard);
    params.set("autoprint", "1");
    return `/admin/treasury/report?${params.toString()}`;
  }, [ledgerFrom, ledgerTo, ledgerType, ledgerAccount, ledgerWard]);

  const selectRosterPerson = (person: TreasuryRosterPerson) => {
    setLinkedPersonType(person.kind);
    setLinkedPersonId(person.id);
    setPartyName(person.name);
    setPartyMobile(person.mobile ?? "");
    setWard(person.ward || "thana");
    if (entryType === "income" && category === "monthly_dues") {
      if (!amountInput) {
        setAmountInput(String(bundle.settings.default_monthly_dues || 200));
      }
      setTitle(`${formatMonthKeyBn(billingMonth)} মাসের সদস্য চাঁদা`);
    }
  };

  const handleCollectDues = (person: TreasuryRosterPerson) => {
    setEntryType("income");
    setCategory("monthly_dues");
    setBillingMonth(duesMonth);
    setLinkedPersonType(person.kind);
    setLinkedPersonId(person.id);
    setPartyName(person.name);
    setPartyMobile(person.mobile ?? "");
    setWard(person.ward || "thana");
    setAmountInput(String(bundle.settings.default_monthly_dues || 200));
    setTitle(`${formatMonthKeyBn(duesMonth)} মাসের সদস্য চাঁদা`);
    setTxDate(getCurrentDhakaDateIso());
    setFeedback(null);
    setActiveTab("entry");
  };

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const numericAmount = Number(amountInput);
    startTransition(async () => {
      const res = await recordTreasuryTransactionAction({
        type: entryType,
        amount: numericAmount,
        category: entryType === "transfer" ? "wallet_transfer" : category,
        title:
          entryType === "transfer" && !title.trim()
            ? "অভ্যন্তরীণ ওয়ালেট স্থানান্তর"
            : title,
        notes,
        account_id: accountId,
        target_account_id: entryType === "transfer" ? targetAccountId : null,
        party_name: entryType === "transfer" ? "" : partyName,
        party_mobile: entryType === "transfer" ? "" : partyMobile,
        party_role: linkedPersonType
          ? linkedPersonType
          : entryType === "expense"
            ? "vendor"
            : "donor",
        linked_person_type: linkedPersonType,
        linked_person_id: linkedPersonId,
        ward,
        billing_month:
          entryType === "income" && category === "monthly_dues"
            ? billingMonth
            : null,
        program_tag: programTag,
        payment_ref: paymentRef,
        attachment_url: attachmentUrl || null,
        transaction_date: txDate,
      });

      setFeedback({
        ok: res.success,
        msg: res.message,
        receiptId: res.id,
        receiptNo: res.receiptNo,
      });
      if (res.success) {
        setAmountInput("");
        setTitle("");
        setNotes("");
        setPartyName("");
        setPartyMobile("");
        setLinkedPersonId(null);
        setLinkedPersonType(null);
        setPaymentRef("");
        setAttachmentUrl("");
        setProgramTag("");
        router.refresh();
      }
    });
  };

  const handleReviewTx = (txId: string, decision: "approve" | "reject") => {
    setFeedback(null);
    startTransition(async () => {
      const res = await reviewTreasuryTransactionAction(txId, decision);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) router.refresh();
    });
  };

  const handleVoidSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;
    startTransition(async () => {
      const res = await reverseTreasuryTransactionAction(
        voidTarget.id,
        voidReason
      );
      setFeedback({
        ok: res.success,
        msg: res.message,
        receiptId: res.id,
        receiptNo: res.receiptNo,
      });
      if (res.success) {
        setVoidTarget(null);
        setVoidReason("");
        router.refresh();
      }
    });
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAccount) return;
    startTransition(async () => {
      const res = await upsertTreasuryAccountAction({
        id: editAccount.id,
        name: editAccount.name,
        account_type: editAccount.account_type,
        holder_label: editAccount.holder_label,
        account_number_masked: editAccount.account_number_masked,
        opening_balance: Number(editAccount.opening_balance || 0),
        is_active: editAccount.is_active,
      });
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        setEditAccount(null);
        router.refresh();
      }
    });
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateTreasurySettingsAction({
        expense_approval_threshold: Number(thresholdInput || 0),
        require_voucher_above: Number(voucherAboveInput || 0),
        default_monthly_dues: Number(defaultDuesInput || 0),
      });
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) router.refresh();
    });
  };

  const handleToggleLock = (monthKey: string, lock: boolean) => {
    startTransition(async () => {
      const res = await toggleTreasuryMonthLockAction(monthKey, lock);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) router.refresh();
    });
  };

  if (!bundle.isConfigured) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-center text-sm font-bold text-amber-950">
        Firebase সংযুক্ত নয় — কোষাধ্যক্ষ ড্যাশবোর্ড চালু করতে `.env.local` যাচাই করুন।
      </div>
    );
  }

  const parsedNumAmount = Number(amountInput || 0);
  const willQueueApproval =
    entryType === "expense" &&
    !isSuperAdmin &&
    bundle.settings.expense_approval_threshold > 0 &&
    parsedNumAmount > bundle.settings.expense_approval_threshold;
  const selectedMonthLocked = lockedSet.has((txDate || "").slice(0, 7));

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Signature Treasury Reserve Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-[linear-gradient(130deg,#022C22_0%,#054E3B_55%,#043627_100%)] p-5 text-white shadow-lg shadow-emerald-950/15 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 h-52 w-52 rounded-full bg-amber-400/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-emerald-400/10 blur-2xl"
        />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-300/15 px-3 py-1 text-[11px] font-extrabold text-amber-200">
                <Landmark className="h-3.5 w-3.5" />
                <span>কোষাধ্যক্ষ কমান্ড সেন্টার</span>
              </span>
              {bundle.settings.expense_approval_threshold > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-emerald-100">
                  <ShieldCheck className="h-3 w-3 text-amber-300" />
                  <span>
                    {formatBdt(bundle.settings.expense_approval_threshold)}+ ব্যয়ে সুপার এডমিন অনুমোদন
                  </span>
                </span>
              )}
              {lockedSet.has(currentMonthKey) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-500/25 px-2.5 py-1 text-[10px] font-bold text-red-100">
                  <Lock className="h-3 w-3" />
                  <span>চলতি মাস অডিট লক</span>
                </span>
              )}
            </div>

            <div>
              <h1 className="text-xl font-black tracking-tight sm:text-2xl">
                সাংগঠনিক তহবিল ও হিসাব ব্যবস্থাপনা
              </h1>
              <p className="mt-0.5 text-xs text-emerald-100/85 sm:text-sm">
                এনসিপি বাকলিয়া থানা কমিটি • দায়িত্বপ্রাপ্ত:{" "}
                <strong className="text-amber-200">{currentUserName}</strong>
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => openEntryTab("income")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-[#022C22] shadow-sm transition hover:bg-amber-300 active:scale-95"
              >
                <ArrowDownLeft className="h-4 w-4" />
                <span>আয় / চাঁদা জমা</span>
              </button>
              <button
                type="button"
                onClick={() => openEntryTab("expense")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/12 px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-white/20 active:scale-95"
              >
                <ArrowUpRight className="h-4 w-4 text-rose-300" />
                <span>ব্যয় / ভাউচার</span>
              </button>
              <button
                type="button"
                onClick={() => openEntryTab("transfer")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/8 px-3 py-2 text-xs font-bold text-emerald-100 transition hover:bg-white/15"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-sky-300" />
                <span>ওয়ালেট ট্রান্সফার</span>
              </button>
              <Link
                href={printReportHref}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/8 px-3 py-2 text-xs font-bold text-emerald-100 transition hover:bg-white/15"
              >
                <Printer className="h-3.5 w-3.5 text-amber-300" />
                <span>অডিট PDF</span>
              </Link>
            </div>
          </div>

          {/* Right Live Balance Readout */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:w-[410px] lg:shrink-0">
            <div className="col-span-2 rounded-2xl border border-amber-300/25 bg-white/10 p-3.5 backdrop-blur-xs sm:col-span-1 lg:col-span-3">
              <div className="flex items-center justify-between text-[11px] font-bold text-amber-200">
                <span>বর্তমান মোট তহবিল (সব ওয়ালেট)</span>
                <Wallet className="h-4 w-4" />
              </div>
              <div className="mt-1 font-mono text-2xl font-black text-white tabular-nums sm:text-3xl">
                {formatBdt(analytics.totalBalance)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/8 p-3">
              <div className="text-[10px] font-bold text-emerald-200">
                চলতি মাসের আয় (+)
              </div>
              <div className="mt-0.5 font-mono text-base font-black text-emerald-300 tabular-nums sm:text-lg">
                {formatBdt(analytics.monthIncome)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/8 p-3 lg:col-span-2">
              <div className="text-[10px] font-bold text-rose-200">
                চলতি মাসের ব্যয় (−)
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-1">
                <span className="font-mono text-base font-black text-rose-300 tabular-nums sm:text-lg">
                  {formatBdt(analytics.monthExpense)}
                </span>
                <span className="text-[10px] font-semibold text-emerald-200/80">
                  মোট নিট:{" "}
                  {formatBdt(analytics.monthIncome - analytics.monthExpense)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Multi-Wallet Strip */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {bundle.accounts.map((acc) => {
          const Icon = getAccountIcon(acc.account_type);
          const tMeta = getTreasuryAccountTypeMeta(acc.account_type);
          return (
            <div
              key={acc.id}
              className={`rounded-2xl border bg-white p-3.5 shadow-2xs transition hover:border-[#006A4E]/50 ${
                acc.is_active
                  ? "border-[#DBE7E1]"
                  : "border-slate-200 opacity-60"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${tMeta.badgeCls}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-[#0D1B16]">
                      {acc.name}
                    </div>
                    <div className="truncate text-[10px] text-slate-500">
                      {acc.account_number_masked || acc.holder_label || tMeta.labelBn}
                    </div>
                  </div>
                </div>
                {!acc.is_active && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                    বন্ধ
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <span className="font-mono text-lg font-black text-[#004D38] tabular-nums">
                  {formatBdt(acc.current_balance)}
                </span>
                {acc.is_active && (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openEntryTab("income", acc.id)}
                      title="এই ওয়ালেটে জমা দিন"
                      className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-[#006A4E] transition hover:bg-emerald-100"
                    >
                      + আয়
                    </button>
                    <button
                      type="button"
                      onClick={() => openEntryTab("expense", acc.id)}
                      title="এই ওয়ালেট থেকে ব্যয়"
                      className="rounded-lg bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold text-rose-700 transition hover:bg-rose-100"
                    >
                      − ব্যয়
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Action Feedback Banner (with Instant Receipt Print + WhatsApp Share) */}
      {feedback && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-bold shadow-xs sm:text-sm ${
            feedback.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.ok ? (
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#006A4E]" />
            ) : (
              <AlertCircle className="h-4.5 w-4.5 shrink-0 text-[#E63946]" />
            )}
            <span>{feedback.msg}</span>
          </div>
          {feedback.ok && feedback.receiptId && (
            <div className="flex items-center gap-2">
              <Link
                href={`/admin/treasury/receipt/${feedback.receiptId}?autoprint=1`}
                target="_blank"
                className="inline-flex items-center gap-1 rounded-xl bg-[#004D38] px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#003A2A]"
              >
                <Printer className="h-3.5 w-3.5 text-amber-300" />
                <span>ডিজিটাল রসিদ PDF</span>
              </Link>
              <Link
                href={`/verify/${encodeURIComponent(feedback.receiptNo ?? "")}`}
                target="_blank"
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#004D38] hover:bg-emerald-100"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>যাচাই পেজ</span>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#DBE7E1] bg-white p-1.5 shadow-2xs">
        {(
          [
            { id: "overview", label: "তহবিল ও বিশ্লেষণ", icon: TrendingUp },
            { id: "entry", label: "আয় / ব্যয় এন্ট্রি", icon: Plus },
            {
              id: "dues",
              label: `মাসিক চাঁদা (${toBengaliDigits(duesStats.paidCount)}/${toBengaliDigits(
                duesStats.totalRoster
              )})`,
              icon: UserCheck,
            },
            {
              id: "ledger",
              label: `লেজার ও রসিদ (${toBengaliDigits(bundle.transactions.length)})`,
              icon: ClipboardList,
            },
            { id: "accounts", label: "ওয়ালেট ও নীতিমালা", icon: Settings },
            { id: "audit", label: "অডিট লগ", icon: History },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                active
                  ? "bg-[#004D38] text-white shadow-xs"
                  : "text-slate-600 hover:bg-[#F3F8F5] hover:text-[#004D38]"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? "text-amber-300" : ""}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW + ANALYTICS + PENDING CO-APPROVALS */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          {/* Pending Super Admin Co-Approval Alert */}
          {analytics.pendingTxs.length > 0 && (
            <div className="rounded-3xl border-2 border-amber-300 bg-amber-50/90 p-4 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-amber-950">
                  <ShieldCheck className="h-5 w-5 text-amber-700" />
                  <span>
                    সুপার এডমিন অনুমোদনের অপেক্ষায় (
                    {toBengaliDigits(analytics.pendingTxs.length)}টি বড় ব্যয় ভাউচার)
                  </span>
                </div>
                {!isSuperAdmin && (
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                    অনুমোদনের পর ওয়ালেট থেকে ব্যয় কাটা হবে
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {analytics.pendingTxs.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-white p-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-black text-[#004D38]">
                          {tx.receipt_no}
                        </span>
                        <span className="rounded bg-rose-50 px-2 py-0.5 font-extrabold text-rose-800">
                          {formatBdt(tx.amount)}
                        </span>
                        <span className="font-bold text-[#0D1B16]">{tx.title}</span>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        খাত: {getTreasuryCategoryLabelBn(tx.category)} • ওয়ালেট:{" "}
                        {tx.account_name} • দাখিলকারী: {tx.created_by_name}
                        {tx.attachment_url && (
                          <a
                            href={tx.attachment_url}
                            target="_blank"
                            rel="noreferrer"
                            className="ml-2 inline-flex items-center gap-0.5 font-bold text-blue-700 underline"
                          >
                            <Paperclip className="h-3 w-3" />
                            ভাউচার ছবি
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/admin/treasury/receipt/${tx.id}`}
                        target="_blank"
                        className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-50"
                      >
                        বিস্তারিত
                      </Link>
                      {isSuperAdmin && (
                        <>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleReviewTx(tx.id, "approve")}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#006A4E] px-3 py-1.5 font-extrabold text-white transition hover:bg-[#004D38] disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>অনুমোদন</span>
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleReviewTx(tx.id, "reject")}
                            className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 font-extrabold text-white transition hover:bg-red-700 disabled:opacity-60"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>প্রত্যাখ্যান</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Charts Grid */}
          <div className="grid gap-4 lg:grid-cols-12">
            {/* 6-Month Cashflow Dual Bar Chart */}
            <div className="rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
                    গত ৬ মাসের আয় বনাম ব্যয় প্রবাহ
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    সবুজ = মোট আয় (+) • লাল = মোট ব্যয় (−)
                  </p>
                </div>
                <span className="rounded-full bg-[#F4F8F6] px-2.5 py-1 text-[10px] font-bold text-[#004D38]">
                  সর্বমোট উদ্বৃত্ত:{" "}
                  {formatBdt(analytics.totalIncome - analytics.totalExpense)}
                </span>
              </div>

              <div className="grid h-48 grid-cols-6 items-end gap-2 border-b border-slate-200 px-1 pb-2">
                {analytics.cashflowBars.map((bar) => {
                  const incPct =
                    bar.income > 0
                      ? Math.max(
                          6,
                          Math.round((bar.income / analytics.maxCashflowVal) * 100)
                        )
                      : 0;
                  const expPct =
                    bar.expense > 0
                      ? Math.max(
                          6,
                          Math.round(
                            (bar.expense / analytics.maxCashflowVal) * 100
                          )
                        )
                      : 0;
                  return (
                    <div
                      key={bar.monthKey}
                      className="group flex h-full flex-col items-center justify-end gap-1.5"
                    >
                      <div className="flex h-36 w-full items-end justify-center gap-1">
                        <div
                          title={`আয় (${bar.label}): ${formatBdt(bar.income)}`}
                          style={{ height: `${incPct}%` }}
                          className="w-3.5 rounded-t-md bg-emerald-600 transition-all group-hover:bg-emerald-500 sm:w-5"
                        />
                        <div
                          title={`ব্যয় (${bar.label}): ${formatBdt(bar.expense)}`}
                          style={{ height: `${expPct}%` }}
                          className="w-3.5 rounded-t-md bg-[#E63946] transition-all group-hover:bg-red-500 sm:w-5"
                        />
                      </div>
                      <span className="text-[10px] font-bold text-slate-600">
                        {bar.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Ward-Wise Income Share */}
              <div className="mt-4 space-y-2">
                <div className="text-xs font-extrabold text-[#004D38]">
                  ইউনিট ও ওয়ার্ডভিত্তিক তহবিল সংগ্রহ
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {analytics.wardBreakdown.map((w) => (
                    <div key={w.ward} className="space-y-1 text-[11px]">
                      <div className="flex justify-between font-semibold text-slate-700">
                        <span>{w.label}</span>
                        <span className="font-mono font-extrabold text-[#004D38]">
                          {formatBdt(w.amount)}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#006A4E]"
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

            {/* Expense Breakdown + Monthly Dues Gauge */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-[#0D1B16]">
                    খাতভিত্তিক ব্যয়ের হিসাব
                  </h2>
                  <span className="font-mono text-xs font-black text-rose-700">
                    মোট: {formatBdt(analytics.totalExpense)}
                  </span>
                </div>
                {analytics.topExpenseCats.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    এখনো কোনো ব্যয় রেকর্ড হয়নি।
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {analytics.topExpenseCats.slice(0, 6).map((item) => (
                      <div key={item.category} className="space-y-1 text-xs">
                        <div className="flex justify-between font-semibold text-slate-700">
                          <span>{item.label}</span>
                          <span className="font-mono font-bold text-[#0D1B16]">
                            {formatBdt(item.amount)}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-rose-50">
                          <div
                            className="h-full rounded-full bg-[#E63946]"
                            style={{
                              width: `${Math.max(
                                5,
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

              {/* Monthly Dues Quick Card */}
              <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-amber-950">
                      {formatMonthKeyBn(duesMonth)}-এর মাসিক চাঁদা সংগ্রহ
                    </div>
                    <div className="mt-0.5 text-[11px] text-amber-800">
                      {toBengaliDigits(duesStats.paidCount)} /{" "}
                      {toBengaliDigits(duesStats.totalRoster)} জন পরিশোধ করেছেন
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("dues")}
                    className="rounded-xl bg-[#004D38] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#003A2A]"
                  >
                    তালিকা দেখুন
                  </button>
                </div>
                <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-[#006A4E]"
                    style={{
                      width: `${
                        duesStats.totalRoster > 0
                          ? Math.round(
                              (duesStats.paidCount / duesStats.totalRoster) * 100
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Recent Transactions Snapshot */}
          <div className="rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
                সাম্প্রতিক লেনদেনসমূহ
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab("ledger")}
                className="text-xs font-extrabold text-[#006A4E] hover:underline"
              >
                পূর্ণ লেজার দেখুন →
              </button>
            </div>
            {bundle.transactions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                এখনো কোনো লেনদেন যুক্ত হয়নি। উপরে &ldquo;আয় / চাঁদা জমা&rdquo; দিয়ে শুরু করুন।
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {bundle.transactions.slice(0, 6).map((tx) => {
                  const tm = TREASURY_TYPE_META[tx.type];
                  const sm = TREASURY_STATUS_META[tx.status];
                  const isLegacyVoid =
                    tx.status === "voided" || tx.status === "rejected";
                  return (
                    <div
                      key={tx.id}
                      className={`flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs ${
                        isLegacyVoid
                          ? "opacity-50 line-through"
                          : tx.is_reversal
                            ? "bg-amber-50/35"
                            : ""
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[#004D38]">
                            {tx.receipt_no}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${tm.cls}`}
                          >
                            {tm.labelBn}
                          </span>
                          {tx.is_reversed && (
                            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              রিভার্সড ↔ {tx.reversed_by_receipt_no}
                            </span>
                          )}
                          {tx.is_reversal && (
                            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                              রিভার্সাল এন্ট্রি
                            </span>
                          )}
                          {tx.status !== "posted" && (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${sm.cls}`}
                            >
                              {sm.labelBn}
                            </span>
                          )}
                          <span className="truncate font-extrabold text-[#0D1B16]">
                            {tx.title}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatBengaliDate(tx.transaction_date)} • {tx.account_name}
                          {tx.party_name ? ` • ${tx.party_name}` : ""}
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
      )}

      {/* TAB 2: SMART ENTRY FORM (INCOME / EXPENSE / WALLET TRANSFER) */}
      {activeTab === "entry" && (
        <form
          onSubmit={handleSubmitEntry}
          className="space-y-4 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-6"
        >
          {/* Type Switcher */}
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-1.5">
            {(
              [
                {
                  type: "income",
                  label: "আয় / চাঁদা জমা",
                  icon: ArrowDownLeft,
                  activeCls: "bg-[#006A4E] text-white shadow-xs",
                },
                {
                  type: "expense",
                  label: "ব্যয় / ভাউচার",
                  icon: ArrowUpRight,
                  activeCls: "bg-[#C81E2B] text-white shadow-xs",
                },
                {
                  type: "transfer",
                  label: "ওয়ালেট ট্রান্সফার",
                  icon: ArrowLeftRight,
                  activeCls: "bg-sky-700 text-white shadow-xs",
                },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = entryType === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => switchEntryType(opt.type)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                    active ? opt.activeCls : "text-slate-600 hover:text-[#004D38]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {selectedMonthLocked && (
            <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-900">
              <Lock className="h-4 w-4 shrink-0 text-red-600" />
              <span>
                নির্বাচিত তারিখ ({txDate})-এর মাসটি অডিট লক করা আছে। অনুগ্রহ করে চলতি বা খোলা মাসের তারিখ দিন।
              </span>
            </div>
          )}

          {willQueueApproval && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-950">
              <ShieldCheck className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                ব্যয়ের পরিমাণ {formatBdt(bundle.settings.expense_approval_threshold)}-এর বেশি হওয়ায় এটি সুপার এডমিনের অনুমোদনের পর ওয়ালেট থেকে সমন্বয় হবে।
              </span>
            </div>
          )}

          {/* Roster Quick-Pick (Only when Recording Income — especially Monthly Dues!) */}
          {entryType === "income" && bundle.roster.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/45 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#004D38]">
                  দ্রুত নেতা / অনুমোদিত সদস্য নির্বাচন করুন (ঐচ্ছিক)
                </span>
                {linkedPersonId && (
                  <button
                    type="button"
                    onClick={() => {
                      setLinkedPersonId(null);
                      setLinkedPersonType(null);
                      setPartyName("");
                      setPartyMobile("");
                    }}
                    className="text-[11px] font-bold text-red-700 hover:underline"
                  >
                    লিংক সরান ✕
                  </button>
                )}
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="নাম বা মোবাইল লিখে তালিকা থেকে বাছুন..."
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2 pl-8 pr-3 text-xs focus:border-[#006A4E] focus:outline-hidden"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {filteredRosterPicker.map((person) => {
                  const selected =
                    linkedPersonId === person.id &&
                    linkedPersonType === person.kind;
                  return (
                    <button
                      key={`${person.kind}:${person.id}`}
                      type="button"
                      onClick={() => selectRosterPerson(person)}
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
                      <span className="opacity-65">
                        ({person.ward === "thana" ? "থানা" : `W${toBengaliDigits(person.ward)}`})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Main Input Grid */}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {/* Amount + Quick Presets */}
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="treasury-amount"
                className="block text-xs font-bold text-[#0D1B16]"
              >
                টাকার পরিমাণ (BDT) *
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-base font-black text-[#006A4E]">
                  ৳
                </span>
                <input
                  id="treasury-amount"
                  type="number"
                  required
                  min={1}
                  max={50000000}
                  step={1}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="৫০০"
                  className="w-full rounded-xl border-2 border-[#DBE7E1] bg-[#F8FBFA] py-2.5 pl-8 pr-3 font-mono text-lg font-black text-[#0D1B16] focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {[100, 200, 500, 1000, 2000, 5000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountInput(String(preset))}
                    className="rounded-lg border border-[#DBE7E1] bg-[#F4F8F6] px-2 py-0.5 font-mono text-[11px] font-bold text-[#004D38] hover:border-[#006A4E] hover:bg-emerald-50"
                  >
                    ৳{toBengaliDigits(preset)}
                  </button>
                ))}
              </div>
            </div>

            {/* Category */}
            {entryType !== "transfer" && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#0D1B16]">
                  খাত (Category) *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2.5 text-sm font-semibold focus:border-[#006A4E] focus:outline-hidden"
                >
                  {(entryType === "income"
                    ? TREASURY_INCOME_CATEGORIES
                    : TREASURY_EXPENSE_CATEGORIES
                  ).map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.labelBn}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Billing Month (only for monthly_dues income) */}
            {entryType === "income" && category === "monthly_dues" && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#0D1B16]">
                  কোন মাসের চাঁদা *
                </label>
                <select
                  value={billingMonth}
                  onChange={(e) => {
                    setBillingMonth(e.target.value);
                    if (!title || title.includes("মাসের সদস্য চাঁদা")) {
                      setTitle(`${formatMonthKeyBn(e.target.value)} মাসের সদস্য চাঁদা`);
                    }
                  }}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2.5 text-sm font-semibold focus:border-[#006A4E] focus:outline-hidden"
                >
                  {recentMonths.map((m) => (
                    <option key={m} value={m}>
                      {formatMonthKeyBn(m)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Source Wallet */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0D1B16]">
                {entryType === "income"
                  ? "কোন ওয়ালেটে জমা হচ্ছে *"
                  : entryType === "expense"
                    ? "কোন ওয়ালেট থেকে খরচ হচ্ছে *"
                    : "উৎস ওয়ালেট (থেকে) *"}
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                required
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2.5 text-sm font-semibold focus:border-[#006A4E] focus:outline-hidden"
              >
                {bundle.accounts
                  .filter((a) => a.is_active)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatBdt(a.current_balance)})
                    </option>
                  ))}
              </select>
            </div>

            {/* Target Wallet (for Transfer) */}
            {entryType === "transfer" && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#0D1B16]">
                  গন্তব্য ওয়ালেট (যাবে) *
                </label>
                <select
                  value={targetAccountId}
                  onChange={(e) => setTargetAccountId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2.5 text-sm font-semibold focus:border-[#006A4E] focus:outline-hidden"
                >
                  {bundle.accounts
                    .filter((a) => a.is_active && a.id !== accountId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatBdt(a.current_balance)})
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Date */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0D1B16]">
                লেনদেনের তারিখ *
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2.5 pl-9 pr-3 text-sm font-semibold focus:border-[#006A4E] focus:outline-hidden"
                />
              </div>
            </div>

            {/* Title / Purpose */}
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-bold text-[#0D1B16]">
                বিবরণ / শিরোনাম *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  entryType === "income"
                    ? "যেমন: ডিসেম্বর ২০২৬ মাসিক চাঁদা / কর্মসূচি অনুদান"
                    : entryType === "expense"
                      ? "যেমন: ওয়ার্ড ১৯ পথসভার ব্যানার ও মাইক ভাড়া"
                      : "যেমন: বিকাশ থেকে নগদ ক্যাশ-আউট"
                }
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:outline-hidden"
              />
            </div>

            {/* Ward / Unit */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0D1B16]">
                ওয়ার্ড / ইউনিট
              </label>
              <select
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2.5 text-sm font-semibold focus:border-[#006A4E] focus:outline-hidden"
              >
                {TREASURY_WARDS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.labelBn}
                  </option>
                ))}
              </select>
            </div>

            {entryType !== "transfer" && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#0D1B16]">
                    {entryType === "income"
                      ? "দাতা / সদস্যের নাম"
                      : "প্রাপক / দোকানের নাম"}
                  </label>
                  <input
                    type="text"
                    value={partyName}
                    onChange={(e) => setPartyName(e.target.value)}
                    placeholder={
                      entryType === "income"
                        ? "প্রদানকারীর নাম"
                        : "ভেন্ডর বা ব্যক্তির নাম"
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:outline-hidden"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#0D1B16]">
                    মোবাইল নম্বর (WhatsApp রসিদের জন্য)
                  </label>
                  <input
                    type="tel"
                    value={partyMobile}
                    onChange={(e) => setPartyMobile(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 font-mono text-sm focus:border-[#006A4E] focus:outline-hidden"
                  />
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0D1B16]">
                TrxID / চেক / স্লিপ রেফারেন্স
              </label>
              <input
                type="text"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="যেমন: BKA92X44... বা ভাউচার নং"
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 font-mono text-sm focus:border-[#006A4E] focus:outline-hidden"
              />
            </div>

            {entryType === "expense" && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#0D1B16]">
                  কর্মসূচি / ইভেন্ট ট্যাগ (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={programTag}
                  onChange={(e) => setProgramTag(e.target.value)}
                  placeholder="যেমন: ওয়ার্ড ১৯ গণসংযোগ ২০২৬"
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:outline-hidden"
                />
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0D1B16]">
                অতিরিক্ত নোট (ঐচ্ছিক)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="বিস্তারিত বিবরণ বা শর্ত..."
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2 text-sm focus:border-[#006A4E] focus:outline-hidden"
              />
            </div>
            <div>
              <ImageUploadField
                label={
                  entryType === "expense" &&
                  bundle.settings.require_voucher_above > 0 &&
                  parsedNumAmount >= bundle.settings.require_voucher_above
                    ? "ক্যাশ মেমো / বিল রসিদের ছবি (প্রস্তাবিত)"
                    : "রসিদ / মেমো / স্ক্রিনশট আপলোড (ঐচ্ছিক)"
                }
                folder="treasury"
                value={attachmentUrl}
                onChange={setAttachmentUrl}
                placeholder="মেমো বা বিকাশ স্ক্রিনশটের ছবি আপলোড করুন"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 sm:text-sm"
            >
              ফিরে যান
            </button>
            <button
              type="submit"
              disabled={isPending || selectedMonthLocked}
              className="inline-flex items-center gap-2 rounded-xl bg-[#004D38] px-6 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-[#003A2A] active:scale-95 disabled:opacity-60 sm:text-sm"
            >
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {willQueueApproval
                  ? "অনুমোদনের জন্য দাখিল করুন"
                  : "সংরক্ষণ করুন ও রসিদ তৈরি করুন"}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: MONTHLY DUES MATRIX */}
      {activeTab === "dues" && (
        <div className="space-y-4">
          <div className="space-y-3 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
                  মাসিক চাঁদা আদায় ও বকেয়া তালিকা
                </h2>
                <p className="text-xs text-slate-500">
                  পরিশোধিত: <strong>{toBengaliDigits(duesStats.paidCount)}</strong> /{" "}
                  {toBengaliDigits(duesStats.totalRoster)} জন • এই মাসে চাঁদা আদায়:{" "}
                  <strong className="text-[#006A4E]">
                    {formatBdt(duesStats.collectedForMonth)}
                  </strong>
                </p>
              </div>
              <Link
                href={`/admin/treasury/report?month=${encodeURIComponent(
                  duesMonth
                )}&type=income&category=monthly_dues&autoprint=1`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004D38] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#003A2A]"
              >
                <Printer className="h-3.5 w-3.5 text-amber-300" />
                <span>মাসিক চাঁদা রিপোর্ট PDF</span>
              </Link>
            </div>

            {/* Filters */}
            <div className="grid gap-2.5 sm:grid-cols-12">
              <div className="relative sm:col-span-4">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={duesSearch}
                  onChange={(e) => setDuesSearch(e.target.value)}
                  placeholder="নেতা বা সদস্যের নাম / মোবাইল..."
                  className="w-full rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] py-2 pl-9 pr-3 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden sm:text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <select
                  value={duesMonth}
                  onChange={(e) => setDuesMonth(e.target.value)}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-2.5 py-2 text-xs font-bold text-[#004D38] sm:text-sm"
                >
                  {recentMonths.map((m) => (
                    <option key={m} value={m}>
                      {formatMonthKeyBn(m)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <select
                  value={duesWard}
                  onChange={(e) => setDuesWard(e.target.value)}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-2.5 py-2 text-xs font-semibold sm:text-sm"
                >
                  <option value="all">সব ইউনিট/ওয়ার্ড</option>
                  {TREASURY_WARDS.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.labelBn}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <select
                  value={duesKind}
                  onChange={(e) =>
                    setDuesKind(e.target.value as "all" | "leader" | "member")
                  }
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-2.5 py-2 text-xs font-semibold sm:text-sm"
                >
                  <option value="all">নেতা ও সদস্য সব</option>
                  <option value="leader">কমিটি নেতৃবৃন্দ</option>
                  <option value="member">অনুমোদিত সদস্য</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <select
                  value={duesStatusFilter}
                  onChange={(e) =>
                    setDuesStatusFilter(
                      e.target.value as "all" | "paid" | "unpaid"
                    )
                  }
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-2.5 py-2 text-xs font-semibold sm:text-sm"
                >
                  <option value="all">সব অবস্থা</option>
                  <option value="paid">পরিশোধিত ✓</option>
                  <option value="unpaid">বকেয়া আছে</option>
                </select>
              </div>
            </div>
          </div>

          {duesStats.filtered.length === 0 ? (
            <div className="rounded-3xl border border-[#DBE7E1] bg-white p-10 text-center text-xs text-slate-500">
              এই ফিল্টারে কোনো সক্রিয় নেতা বা অনুমোদিত সদস্য পাওয়া যায়নি।
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {duesStats.filtered.map(({ person, paidTx }) => {
                const monthLabel = formatMonthKeyBn(duesMonth);
                const msgText = paidTx
                  ? `আসসালামু আলাইকুম ${person.name}, এনসিপি বাকলিয়া থানা কমিটির ${monthLabel} মাসের চাঁদা বাবদ ${formatBdt(
                      paidTx.amount
                    )} সফলভাবে জমা হয়েছে (রসিদ নং: ${paidTx.receipt_no})। ধন্যবাদ।`
                  : `আসসালামু আলাইকুম ${person.name}, এনসিপি বাকলিয়া থানা কমিটির ${monthLabel} মাসের সাংগঠনিক চাঁদা (${formatBdt(
                      bundle.settings.default_monthly_dues
                    )}) প্রদানের জন্য বিনীত অনুরোধ জানাচ্ছি। — কোষাধ্যক্ষ দপ্তর`;
                const waUrl = buildDuesWhatsAppUrl(person.mobile, msgText);
                const waKey = `wa-${person.kind}-${person.id}`;

                return (
                  <div
                    key={`${person.kind}:${person.id}`}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-3.5 shadow-2xs ${
                      paidTx ? "border-emerald-200 bg-emerald-50/25" : "border-[#DBE7E1]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-extrabold text-[#0D1B16]">
                            {person.name}
                          </span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                              person.kind === "leader"
                                ? "bg-amber-100 text-amber-900"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {person.kind === "leader" ? "কমিটি" : "সদস্য"}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-600">
                          {person.designationOrUnit}
                        </div>
                        {person.mobile && (
                          <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                            {person.mobile}
                          </div>
                        )}
                      </div>

                      {paidTx ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#006A4E] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                          <Check className="h-3 w-3" />
                          <span>{formatBdt(paidTx.amount)}</span>
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                          বকেয়া
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                      {paidTx ? (
                        <Link
                          href={`/admin/treasury/receipt/${paidTx.id}`}
                          target="_blank"
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#004D38] hover:bg-emerald-50"
                        >
                          <Printer className="h-3 w-3" />
                          <span>রসিদ ({paidTx.receipt_no})</span>
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCollectDues(person)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#006A4E] px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#004D38]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>আদায় করুন</span>
                        </button>
                      )}

                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          title={
                            paidTx
                              ? "WhatsApp-এ রসিদ পাঠান"
                              : "WhatsApp-এ বিনীত তাগাদা পাঠান"
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>WA</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleCopyText(msgText, waKey)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                        >
                          {copiedKey === waKey ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>মেসেজ</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: FULL LEDGER, EXPORTS & RECEIPTS */}
      {activeTab === "ledger" && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs font-bold text-[#004D38]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#006A4E]" />
            <span>
              অপরিবর্তনীয় হিসাব নীতি: কোনো এন্ট্রি কখনোই ডিলিট করা হয় না। ভুল এন্ট্রি সংশোধনের জন্য পাশের &ldquo;রিভার্সাল&rdquo; বাটন দিয়ে বিপরীত সমন্বয় এন্ট্রি করুন।
            </span>
          </div>

          <div className="space-y-3 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
            <div className="grid gap-2.5 sm:grid-cols-12">
              <div className="relative sm:col-span-4">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  placeholder="রসিদ নং, বিবরণ, দাতা বা TrxID..."
                  className="w-full rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] py-2 pl-9 pr-3 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden sm:text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <select
                  value={ledgerType}
                  onChange={(e) => setLedgerType(e.target.value)}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-2.5 py-2 text-xs font-semibold sm:text-sm"
                >
                  <option value="all">সব ধরন</option>
                  <option value="income">আয় (+)</option>
                  <option value="expense">ব্যয় (−)</option>
                  <option value="transfer">ট্রান্সফার (⇄)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <select
                  value={ledgerStatus}
                  onChange={(e) => setLedgerStatus(e.target.value)}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-2.5 py-2 text-xs font-semibold sm:text-sm"
                >
                  <option value="all">সব অবস্থা</option>
                  <option value="posted">চূড়ান্ত</option>
                  <option value="pending_approval">অনুমোদন বাকি</option>
                  <option value="voided">বাতিল (Void)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <select
                  value={ledgerAccount}
                  onChange={(e) => setLedgerAccount(e.target.value)}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-2.5 py-2 text-xs font-semibold sm:text-sm"
                >
                  <option value="all">সব ওয়ালেট</option>
                  {bundle.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <select
                  value={ledgerWard}
                  onChange={(e) => setLedgerWard(e.target.value)}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-2.5 py-2 text-xs font-semibold sm:text-sm"
                >
                  <option value="all">সব ওয়ার্ড</option>
                  {TREASURY_WARDS.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.labelBn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Filter className="h-3.5 w-3.5 text-[#006A4E]" />
                <input
                  type="date"
                  value={ledgerFrom}
                  onChange={(e) => setLedgerFrom(e.target.value)}
                  className="rounded-lg border border-[#DBE7E1] px-2 py-1 text-xs font-semibold"
                />
                <span className="text-slate-400">থেকে</span>
                <input
                  type="date"
                  value={ledgerTo}
                  onChange={(e) => setLedgerTo(e.target.value)}
                  className="rounded-lg border border-[#DBE7E1] px-2 py-1 text-xs font-semibold"
                />
                {(ledgerFrom || ledgerTo) && (
                  <button
                    type="button"
                    onClick={() => {
                      setLedgerFrom("");
                      setLedgerTo("");
                    }}
                    className="text-[11px] font-bold text-[#006A4E] hover:underline"
                  >
                    সব তারিখ
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadTreasuryCsv(filteredLedger)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-white px-3 py-1.5 text-xs font-bold text-[#004D38] hover:border-[#006A4E] hover:bg-emerald-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <Download className="h-3 w-3" />
                  <span>Excel / CSV</span>
                </button>
                <Link
                  href={printReportHref}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#004D38] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#003A2A]"
                >
                  <Printer className="h-3.5 w-3.5 text-amber-300" />
                  <span>অডিট প্রতিবেদন PDF</span>
                </Link>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs sm:p-5">
            {filteredLedger.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">
                নির্বাচিত ফিল্টারে কোনো লেনদেন পাওয়া যায়নি।
              </p>
            ) : (
              <>
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500">
                        <th className="py-2.5 pr-3">রসিদ ও তারিখ</th>
                        <th className="px-2 py-2.5">খাত ও বিবরণ</th>
                        <th className="px-2 py-2.5">দাতা / প্রাপক</th>
                        <th className="px-2 py-2.5">ওয়ালেট</th>
                        <th className="px-2 py-2.5 text-right">পরিমাণ</th>
                        <th className="py-2.5 pl-2 text-right">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLedger.map((tx) => {
                        const tm = TREASURY_TYPE_META[tx.type];
                        const sm = TREASURY_STATUS_META[tx.status];
                        const isInactive =
                          tx.status === "voided" || tx.status === "rejected";
                        const monthLocked = lockedSet.has(tx.month_key);
                        const canReverse =
                          !isInactive &&
                          !tx.is_reversal &&
                          !tx.is_reversed &&
                          !monthLocked;
                        return (
                          <tr
                            key={tx.id}
                            className={`align-top ${
                              isInactive
                                ? "bg-red-50/35 opacity-60"
                                : tx.is_reversal
                                  ? "bg-amber-50/35"
                                  : tx.is_reversed
                                    ? "bg-slate-50/70"
                                    : "hover:bg-[#F7FAF8]"
                            }`}
                          >
                            <td className="py-3 pr-3">
                              <div className="font-mono font-extrabold text-[#004D38]">
                                {tx.receipt_no}
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-500">
                                {formatBengaliDate(tx.transaction_date)}
                              </div>
                            </td>
                            <td className="px-2 py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${tm.cls}`}
                                >
                                  {tm.labelBn}
                                </span>
                                <span className="font-bold text-slate-700">
                                  {getTreasuryCategoryLabelBn(tx.category)}
                                </span>
                                {tx.is_reversed && (
                                  <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                    রিভার্সড ↔ {tx.reversed_by_receipt_no}
                                  </span>
                                )}
                                {tx.is_reversal && (
                                  <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                                    রিভার্সাল (মূল: {tx.reversal_of_receipt_no})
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
                              <div
                                className={`mt-1 font-semibold text-[#0D1B16] ${
                                  isInactive ? "line-through" : ""
                                }`}
                              >
                                {tx.title}
                              </div>
                              {(tx.reversal_reason || tx.void_reason) && (
                                <div className="mt-0.5 text-[11px] font-semibold text-amber-900">
                                  রিভার্সাল কারণ: {tx.reversal_reason || tx.void_reason}
                                </div>
                              )}
                            </td>
                            <td className="px-2 py-3 text-[11px]">
                              <div className="font-semibold text-slate-800">
                                {tx.party_name || "—"}
                              </div>
                              <div className="text-slate-500">
                                {getTreasuryWardLabelBn(tx.ward)}
                              </div>
                            </td>
                            <td className="px-2 py-3 text-[11px]">
                              <div className="font-semibold text-slate-700">
                                {tx.account_name}
                                {tx.target_account_name
                                  ? ` → ${tx.target_account_name}`
                                  : ""}
                              </div>
                              {tx.payment_ref && (
                                <div className="font-mono text-[10px] text-slate-500">
                                  Ref: {tx.payment_ref}
                                </div>
                              )}
                              {tx.attachment_url && (
                                <a
                                  href={tx.attachment_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-0.5 inline-flex items-center gap-0.5 font-bold text-blue-700 hover:underline"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  <span>ভাউচার ছবি</span>
                                </a>
                              )}
                            </td>
                            <td
                              className={`px-2 py-3 text-right font-mono text-sm font-black tabular-nums ${
                                isInactive
                                  ? "text-slate-400 line-through"
                                  : tx.type === "income"
                                    ? "text-emerald-700"
                                    : tx.type === "expense"
                                      ? "text-rose-700"
                                      : "text-sky-700"
                              }`}
                            >
                              {tm.sign}
                              {formatBdt(tx.amount)}
                            </td>
                            <td className="py-3 pl-2 text-right">
                              <div className="inline-flex items-center gap-1">
                                <Link
                                  href={`/admin/treasury/receipt/${tx.id}`}
                                  target="_blank"
                                  title="রসিদ ও QR প্রিন্ট"
                                  className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-[#004D38] hover:border-[#006A4E] hover:bg-emerald-50"
                                >
                                  রসিদ
                                </Link>
                                {isSuperAdmin &&
                                  tx.status === "pending_approval" && (
                                    <button
                                      type="button"
                                      disabled={isPending}
                                      onClick={() =>
                                        handleReviewTx(tx.id, "approve")
                                      }
                                      className="rounded-lg bg-[#006A4E] px-2 py-1 text-[11px] font-extrabold text-white hover:bg-[#004D38]"
                                    >
                                      অনুমোদন
                                    </button>
                                  )}
                                {canReverse && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setVoidTarget(tx);
                                      setVoidReason("");
                                    }}
                                    title="এন্ট্রি ডিলিট না করে বিপরীত রিভার্সাল এন্ট্রি করুন"
                                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    <span>রিভার্সাল</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Ledger Cards */}
                <div className="space-y-2.5 lg:hidden">
                  {filteredLedger.map((tx) => {
                    const tm = TREASURY_TYPE_META[tx.type];
                    const sm = TREASURY_STATUS_META[tx.status];
                    const isInactive =
                      tx.status === "voided" || tx.status === "rejected";
                    const monthLocked = lockedSet.has(tx.month_key);
                    const canReverse =
                      !isInactive &&
                      !tx.is_reversal &&
                      !tx.is_reversed &&
                      !monthLocked;
                    return (
                      <div
                        key={tx.id}
                        className={`rounded-2xl border p-3.5 text-xs ${
                          isInactive
                            ? "border-red-200 bg-red-50/40 opacity-65"
                            : tx.is_reversal
                              ? "border-amber-200 bg-amber-50/40"
                              : "border-[#DBE7E1] bg-[#FAFDFB]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono font-black text-[#004D38]">
                              {tx.receipt_no} •{" "}
                              {formatBengaliDate(tx.transaction_date)}
                            </div>
                            <div
                              className={`mt-0.5 text-sm font-extrabold text-[#0D1B16] ${
                                isInactive ? "line-through" : ""
                              }`}
                            >
                              {tx.title}
                            </div>
                          </div>
                          <span
                            className={`font-mono text-base font-black tabular-nums ${
                              isInactive
                                ? "text-slate-400 line-through"
                                : tx.type === "income"
                                  ? "text-emerald-700"
                                  : tx.type === "expense"
                                    ? "text-rose-700"
                                    : "text-sky-700"
                            }`}
                          >
                            {tm.sign}
                            {formatBdt(tx.amount)}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className={`rounded-full border px-2 py-0.5 font-bold ${tm.cls}`}>
                            {getTreasuryCategoryLabelBn(tx.category)}
                          </span>
                          {tx.is_reversed && (
                            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-bold text-amber-900">
                              রিভার্সড ↔ {tx.reversed_by_receipt_no}
                            </span>
                          )}
                          {tx.is_reversal && (
                            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-bold text-indigo-800">
                              রিভার্সাল (মূল: {tx.reversal_of_receipt_no})
                            </span>
                          )}
                          {tx.status !== "posted" && (
                            <span className={`rounded-full border px-2 py-0.5 font-bold ${sm.cls}`}>
                              {sm.labelBn}
                            </span>
                          )}
                          <span className="text-slate-600">{tx.account_name}</span>
                          {tx.party_name && (
                            <span className="text-slate-600">• {tx.party_name}</span>
                          )}
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-200/70 pt-2">
                          <Link
                            href={`/admin/treasury/receipt/${tx.id}`}
                            target="_blank"
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[#DBE7E1] bg-white px-3 py-1.5 font-bold text-[#004D38]"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>রসিদ PDF</span>
                          </Link>
                          {tx.attachment_url && (
                            <a
                              href={tx.attachment_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 font-bold text-blue-800"
                            >
                              <Paperclip className="h-3.5 w-3.5" />
                              <span>মেমো</span>
                            </a>
                          )}
                          {canReverse && (
                            <button
                              type="button"
                              onClick={() => {
                                setVoidTarget(tx);
                                setVoidReason("");
                              }}
                              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 font-bold text-amber-900"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>রিভার্সাল</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: WALLETS, GOVERNANCE POLICY & MONTH LOCK */}
      {activeTab === "accounts" && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Wallets Management */}
          <div className="space-y-3 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
                  ওয়ালেট ও ব্যাংক হিসাব পরিচালনা
                </h2>
                <p className="text-xs text-slate-500">
                  লাইভ ব্যালেন্স শুধু আয়, ব্যয় ও ট্রান্সফারের মাধ্যমেই আপডেট হয়
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setEditAccount({
                    name: "",
                    account_type: "bkash",
                    holder_label: "",
                    account_number_masked: "",
                    opening_balance: "0",
                    is_active: true,
                  })
                }
                className="inline-flex items-center gap-1 rounded-xl bg-[#004D38] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#003A2A]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>নতুন ওয়ালেট</span>
              </button>
            </div>

            {editAccount && (
              <form
                onSubmit={handleSaveAccount}
                className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4"
              >
                <div className="text-xs font-extrabold text-[#004D38]">
                  {editAccount.id ? "ওয়ালেট সম্পাদনা" : "নতুন ওয়ালেট যোগ করুন"}
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={editAccount.name}
                    onChange={(e) =>
                      setEditAccount({ ...editAccount, name: e.target.value })
                    }
                    placeholder="ওয়ালেটের নাম (যেমন: বিকাশ মার্চেন্ট)"
                    className="rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs font-semibold"
                  />
                  <select
                    value={editAccount.account_type}
                    onChange={(e) =>
                      setEditAccount({
                        ...editAccount,
                        account_type: e.target.value as TreasuryAccountType,
                      })
                    }
                    className="rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs font-semibold"
                  >
                    {TREASURY_ACCOUNT_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.labelBn}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={editAccount.holder_label}
                    onChange={(e) =>
                      setEditAccount({
                        ...editAccount,
                        holder_label: e.target.value,
                      })
                    }
                    placeholder="দায়িত্বপ্রাপ্ত / হিসাবের বিবরণ"
                    className="rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={editAccount.account_number_masked}
                    onChange={(e) =>
                      setEditAccount({
                        ...editAccount,
                        account_number_masked: e.target.value,
                      })
                    }
                    placeholder="নম্বর (যেমন: 017**-***421)"
                    className="rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 font-mono text-xs"
                  />
                  {!editAccount.id && (
                    <input
                      type="number"
                      min={0}
                      value={editAccount.opening_balance}
                      onChange={(e) =>
                        setEditAccount({
                          ...editAccount,
                          opening_balance: e.target.value,
                        })
                      }
                      placeholder="প্রারম্ভিক জের (Opening Balance ৳)"
                      className="rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 font-mono text-xs"
                    />
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#004D38]">
                    <input
                      type="checkbox"
                      checked={editAccount.is_active}
                      onChange={(e) =>
                        setEditAccount({
                          ...editAccount,
                          is_active: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#006A4E]"
                    />
                    <span>ওয়ালেট সক্রিয় রাখুন</span>
                  </label>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditAccount(null)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="rounded-xl bg-[#006A4E] px-4 py-1.5 text-xs font-extrabold text-white"
                  >
                    সংরক্ষণ
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-slate-100">
              {bundle.accounts.map((acc: TreasuryAccount) => (
                <div
                  key={acc.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-extrabold text-[#0D1B16]">
                      {acc.name}{" "}
                      {!acc.is_active && (
                        <span className="text-red-600">(নিষ্ক্রিয়)</span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {acc.holder_label || "—"}
                      {acc.account_number_masked
                        ? ` • ${acc.account_number_masked}`
                        : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-black text-[#004D38]">
                      {formatBdt(acc.current_balance)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditAccount({
                          id: acc.id,
                          name: acc.name,
                          account_type: acc.account_type,
                          holder_label: acc.holder_label ?? "",
                          account_number_masked:
                            acc.account_number_masked ?? "",
                          opening_balance: String(acc.opening_balance),
                          is_active: acc.is_active,
                        })
                      }
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                    >
                      সম্পাদনা
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Governance Policy + Month Locks */}
          <div className="space-y-4 lg:col-span-5">
            <form
              onSubmit={handleSaveSettings}
              className="space-y-3 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-[#006A4E]" />
                <h3 className="text-sm font-extrabold text-[#0D1B16]">
                  আর্থিক নীতিমালা ও অনুমোদন সীমা
                </h3>
              </div>

              <div className="space-y-2.5 text-xs">
                <label className="block space-y-1">
                  <span className="font-bold text-slate-700">
                    ব্যয় অনুমোদন সীমা (৳ — এর বেশি ব্যয়ে সুপার এডমিন অনুমোদন লাগবে; ০ দিলে সীমা নেই)
                  </span>
                  <input
                    type="number"
                    min={0}
                    disabled={!isSuperAdmin}
                    value={thresholdInput}
                    onChange={(e) => setThresholdInput(e.target.value)}
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 font-mono font-bold disabled:bg-slate-50"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-bold text-slate-700">
                    ডিফল্ট মাসিক চাঁদার পরিমাণ (৳)
                  </span>
                  <input
                    type="number"
                    min={0}
                    disabled={!isSuperAdmin}
                    value={defaultDuesInput}
                    onChange={(e) => setDefaultDuesInput(e.target.value)}
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 font-mono font-bold disabled:bg-slate-50"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-bold text-slate-700">
                    ক্যাশ মেমো সতর্কতা সীমা (৳)
                  </span>
                  <input
                    type="number"
                    min={0}
                    disabled={!isSuperAdmin}
                    value={voucherAboveInput}
                    onChange={(e) => setVoucherAboveInput(e.target.value)}
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 font-mono font-bold disabled:bg-slate-50"
                  />
                </label>
              </div>

              {isSuperAdmin ? (
                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full rounded-xl bg-[#004D38] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#003A2A] disabled:opacity-60"
                >
                  নীতিমালা সংরক্ষণ করুন
                </button>
              ) : (
                <p className="text-[11px] font-semibold text-amber-800">
                  শুধুমাত্র সুপার এডমিন এই সীমা পরিবর্তন করতে পারবেন।
                </p>
              )}
            </form>

            {/* Month Lock Panel */}
            <div className="space-y-2.5 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-amber-700" />
                <h3 className="text-sm font-extrabold text-[#0D1B16]">
                  মাসিক অডিট লক (Month Closing)
                </h3>
              </div>
              <p className="text-[11px] text-slate-500">
                কোনো মাস অডিট শেষে লক করলে ওই মাসের কোনো হিসাব আর পরিবর্তন বা বাতিল করা যাবে না।
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {recentMonths.slice(0, 6).map((mk) => {
                  const locked = lockedSet.has(mk);
                  return (
                    <button
                      key={mk}
                      type="button"
                      disabled={!isSuperAdmin || isPending}
                      onClick={() => handleToggleLock(mk, !locked)}
                      className={`inline-flex items-center justify-between gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition disabled:cursor-not-allowed ${
                        locked
                          ? "border-red-200 bg-red-50 text-red-800"
                          : "border-[#DBE7E1] bg-[#F8FBFA] text-slate-700 hover:border-[#006A4E]"
                      }`}
                    >
                      <span className="truncate">{formatMonthKeyBn(mk)}</span>
                      {locked ? (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-red-600" />
                      ) : (
                        <Unlock className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: IMMUTABLE AUDIT LOGS */}
      {activeTab === "audit" && (
        <div className="rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="h-4.5 w-4.5 text-[#006A4E]" />
              <h2 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
                আর্থিক অডিট লগ (অপরিবর্তনীয় রেকর্ড)
              </h2>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
              সর্বশেষ {toBengaliDigits(bundle.auditLogs.length)}টি
            </span>
          </div>

          {bundle.auditLogs.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              এখনো কোনো অডিট লগ তৈরি হয়নি।
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {bundle.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="font-bold text-[#0D1B16]">{log.summary}</div>
                    <div className="text-[11px] text-slate-500">
                      কার্যকরকারী: <strong>{log.actor_name}</strong> ({log.actor_role})
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono text-[10px] text-slate-500">
                    {formatBengaliDate(log.created_at, { includeTime: true })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mandatory-Reason Immutable Reversal Modal */}
      {voidTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs"
        >
          <form
            onSubmit={handleVoidSubmit}
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-amber-900">
                <RotateCcw className="h-5 w-5" />
                <h3 className="text-base font-extrabold">
                  ভুল এন্ট্রি রিভার্সাল (Reversal Entry)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="rounded-lg bg-slate-100 p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-amber-300 bg-amber-50/75 p-3 text-xs text-amber-950">
              <div className="font-mono font-black">
                {voidTarget.receipt_no} • {formatBdt(voidTarget.amount)}
              </div>
              <div className="mt-0.5 font-semibold">{voidTarget.title}</div>
              <p className="mt-1 text-[11px] text-amber-900">
                হিসাবের স্বচ্ছতার জন্য মূল এন্ট্রিটি ডিলিট বা পরিবর্তন করা হবে না। এর বিপরীতে একটি <strong>নতুন রিভার্সাল রসিদ</strong> তৈরি করে ওয়ালেট ব্যালেন্স সমন্বয় করা হবে।
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#0D1B16]">
                রিভার্সাল করার কারণ (আবশ্যক) *
              </label>
              <textarea
                rows={3}
                required
                minLength={4}
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="যেমন: ভুলবশত ডাবল এন্ট্রি বা টাকার অঙ্ক ভুল লেখা হয়েছিল"
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-xs focus:border-amber-600 focus:outline-hidden"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                ফিরে যান
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>রিভার্সাল এন্ট্রি তৈরি করুন</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
