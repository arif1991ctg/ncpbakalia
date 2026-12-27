"use client";

import React, { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  Eye,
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
import {
  TreasuryEntryForm,
  type IncomeSourceMode,
} from "@/components/admin/treasury/TreasuryEntryForm";
import { TreasuryOverviewTab } from "@/components/admin/treasury/TreasuryOverviewTab";
import type { AdminTreasuryBundle } from "@/lib/data/treasury-queries";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";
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

type TreasuryTab = "overview" | "entry" | "dues" | "ledger" | "accounts";

const ALL_TABS = new Set<TreasuryTab>([
  "overview",
  "entry",
  "dues",
  "ledger",
  "accounts",
]);

const WALLET_CARD_STYLES: Record<
  TreasuryAccountType,
  { surface: string; iconBg: string }
> = {
  cash: {
    surface: "border-emerald-200/90 bg-gradient-to-br from-white to-emerald-50/60",
    iconBg: "border-emerald-200 bg-emerald-100 text-emerald-700",
  },
  bkash: {
    surface: "border-pink-200/90 bg-gradient-to-br from-white to-pink-50/55",
    iconBg: "border-pink-200 bg-pink-100 text-pink-700",
  },
  nagad: {
    surface: "border-orange-200/90 bg-gradient-to-br from-white to-orange-50/55",
    iconBg: "border-orange-200 bg-orange-100 text-orange-700",
  },
  bank: {
    surface: "border-sky-200/90 bg-gradient-to-br from-white to-sky-50/60",
    iconBg: "border-sky-200 bg-sky-100 text-sky-700",
  },
  other: {
    surface: "border-slate-200 bg-gradient-to-br from-white to-slate-50",
    iconBg: "border-slate-200 bg-slate-100 text-slate-700",
  },
};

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

function buildDuesWhatsAppUrl(
  mobile: string | null,
  message: string
): string | null {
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
  canEdit = true,
  viewerRoleLabel = "কোষাধ্যক্ষ",
  currentUserName,
  initialTab,
  initialEntryMode,
}: {
  bundle: AdminTreasuryBundle;
  canEdit?: boolean;
  viewerRoleLabel?: string;
  currentUserName: string;
  initialTab?: string;
  initialEntryMode?: string;
}) {
  const router = useRouter();
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? String(n) : toBengaliDigits(n));
  const [isPending, startTransition] = useTransition();

  const resolvedInitTab: TreasuryTab =
    initialTab && ALL_TABS.has(initialTab as TreasuryTab)
      ? initialTab === "entry" && !canEdit
        ? "overview"
        : (initialTab as TreasuryTab)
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

  // Fast Smart Entry State (used only when canEdit)
  const [entryType, setEntryType] =
    useState<TreasuryTransactionType>(resolvedInitMode);
  const [incomeSource, setIncomeSource] = useState<IncomeSourceMode>("roster");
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
  const [collectorName, setCollectorName] = useState("");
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

  // Dues Matrix State
  const [duesMonth, setDuesMonth] = useState(getCurrentMonthKey());
  const [duesWard, setDuesWard] = useState("all");
  const [duesKind, setDuesKind] = useState<"all" | "leader" | "member">("all");
  const [duesStatusFilter, setDuesStatusFilter] = useState<
    "all" | "paid" | "unpaid"
  >("all");
  const [duesSearch, setDuesSearch] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Ledger Filter & Reversal Modal State
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerType, setLedgerType] = useState("all");
  const [ledgerStatus, setLedgerStatus] = useState("all");
  const [ledgerAccount, setLedgerAccount] = useState("all");
  const [ledgerWard, setLedgerWard] = useState("all");
  const [ledgerFrom, setLedgerFrom] = useState(`${getCurrentMonthKey()}-01`);
  const [ledgerTo, setLedgerTo] = useState(getCurrentDhakaDateIso());
  const [voidTarget, setVoidTarget] = useState<TreasuryTransaction | null>(
    null
  );
  const [voidReason, setVoidReason] = useState("");

  // Wallets & Settings State
  const [editAccount, setEditAccount] = useState<{
    id?: string;
    name: string;
    account_type: TreasuryAccountType;
    holder_label: string;
    account_number_masked: string;
    opening_balance: string;
    is_active: boolean;
  } | null>(null);
  const [defaultDuesInput, setDefaultDuesInput] = useState(
    String(bundle.settings.default_monthly_dues)
  );
  const [voucherAboveInput, setVoucherAboveInput] = useState(
    String(bundle.settings.require_voucher_above)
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
      setCategory(incomeSource === "external_donor" ? "donation" : "monthly_dues");
    } else if (next === "expense") {
      setCategory("program_event");
      setLinkedPersonId(null);
      setLinkedPersonType(null);
    } else {
      setCategory("wallet_transfer");
      if (!targetAccountId || targetAccountId === accountId) {
        const alt = bundle.accounts.find((a) => a.is_active && a.id !== accountId);
        if (alt) setTargetAccountId(alt.id);
      }
    }
  };

  const switchIncomeSource = (mode: IncomeSourceMode) => {
    setIncomeSource(mode);
    setLinkedPersonId(null);
    setLinkedPersonType(null);
    setPartyName("");
    setPartyMobile("");
    setCollectorName("");
    if (mode === "external_donor") {
      setCategory("donation");
      if (!title || title.includes("চাঁদা")) {
        setTitle("শুভাকাঙ্ক্ষী অনুদান");
      }
    } else if (mode === "roster") {
      setCategory("monthly_dues");
      setTitle("");
    } else {
      setCategory("other_income");
      setTitle("");
    }
  };

  const openEntryTab = (
    mode: TreasuryTransactionType,
    prefillAcctId?: string
  ) => {
    if (!canEdit) return;
    switchEntryType(mode);
    if (prefillAcctId) setAccountId(prefillAcctId);
    setActiveTab("entry");
  };

  const handleEntryFieldChange = (field: string, value: string) => {
    switch (field) {
      case "amountInput":
        setAmountInput(value);
        break;
      case "accountId":
        setAccountId(value);
        break;
      case "targetAccountId":
        setTargetAccountId(value);
        break;
      case "category":
        setCategory(value);
        break;
      case "title":
        setTitle(value);
        break;
      case "partyName":
        setPartyName(value);
        break;
      case "partyMobile":
        setPartyMobile(value);
        break;
      case "collectorName":
        setCollectorName(value);
        break;
      case "ward":
        setWard(value);
        break;
      case "billingMonth":
        setBillingMonth(value);
        break;
      case "txDate":
        setTxDate(value);
        break;
      case "paymentRef":
        setPaymentRef(value);
        break;
      case "programTag":
        setProgramTag(value);
        break;
      case "notes":
        setNotes(value);
        break;
      case "attachmentUrl":
        setAttachmentUrl(value);
        break;
    }
  };

  // Core Analytics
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
    const incomeByCat = new Map<string, number>();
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

      if (tx.is_reversed || tx.is_reversal) continue;

      if (tx.type === "income") {
        incomeByCat.set(tx.category, (incomeByCat.get(tx.category) ?? 0) + amt);
        const w = tx.ward || "thana";
        incomeByWard.set(w, (incomeByWard.get(w) ?? 0) + amt);
      } else if (tx.type === "expense") {
        expenseByCat.set(
          tx.category,
          (expenseByCat.get(tx.category) ?? 0) + amt
        );
      }
    }

    const cashflowBars = last6.map((mk) => ({
      monthKey: mk,
      label: formatMonthKeyBn(mk).split(" ")[0] ?? mk,
      ...(monthFlow.get(mk) ?? { income: 0, expense: 0 }),
    }));
    const maxCashflowVal = Math.max(
      1,
      ...cashflowBars.flatMap((b) => [b.income, b.expense])
    );

    const topIncomeCats = Array.from(incomeByCat.entries())
      .map(([cat, amount]) => ({
        category: cat,
        label: getTreasuryCategoryLabelBn(cat),
        amount,
      }))
      .sort((a, b) => b.amount - a.amount);
    const maxIncCat = Math.max(1, topIncomeCats[0]?.amount ?? 1);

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
      monthIncome: monthTotals.income,
      monthExpense: monthTotals.expense,
      totalIncome: netTotals.income,
      totalExpense: netTotals.expense,
      pendingTxs,
      cashflowBars,
      maxCashflowVal,
      topIncomeCats,
      maxIncCat,
      topExpenseCats,
      maxExpCat,
      wardBreakdown,
      maxWardAmt,
    };
  }, [bundle.accounts, bundle.transactions, currentMonthKey]);

  // Dues Matrix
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

    const items = bundle.roster.map((person) => ({
      person,
      paidTx: paidMap.get(`${person.kind}:${person.id}`) ?? null,
    }));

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
        } ${tx.payment_ref ?? ""} ${getTreasuryCategoryLabelBn(
          tx.category
        )}`.toLowerCase();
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
      setTitle(`${formatMonthKeyBn(billingMonth)} চাঁদা — ${person.name}`);
    } else if (entryType === "income") {
      setTitle(`${getTreasuryCategoryLabelBn(category)} — ${person.name}`);
    }
  };

  const handleCollectDues = (person: TreasuryRosterPerson) => {
    if (!canEdit) return;
    setEntryType("income");
    setIncomeSource("roster");
    setCategory("monthly_dues");
    setBillingMonth(duesMonth);
    setLinkedPersonType(person.kind);
    setLinkedPersonId(person.id);
    setPartyName(person.name);
    setPartyMobile(person.mobile ?? "");
    setWard(person.ward || "thana");
    setAmountInput(String(bundle.settings.default_monthly_dues || 200));
    setTitle(`${formatMonthKeyBn(duesMonth)} চাঁদা — ${person.name}`);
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
    if (!canEdit) return;
    setFeedback(null);
    const numericAmount = Number(amountInput);
    const effectivePartyRole =
      entryType === "transfer"
        ? null
        : entryType === "expense"
          ? "vendor"
          : incomeSource === "external_donor"
            ? "donor"
            : linkedPersonType ?? "member";

    startTransition(async () => {
      const res = await recordTreasuryTransactionAction({
        type: entryType,
        amount: numericAmount,
        category: entryType === "transfer" ? "wallet_transfer" : category,
        title:
          entryType === "transfer" && !title.trim()
            ? "ওয়ালেট ট্রান্সফার"
            : title,
        notes,
        account_id: accountId,
        target_account_id: entryType === "transfer" ? targetAccountId : null,
        party_name: entryType === "transfer" ? "" : partyName,
        party_mobile: entryType === "transfer" ? "" : partyMobile,
        collector_name:
          entryType === "income" && incomeSource === "external_donor"
            ? collectorName
            : undefined,
        party_role: effectivePartyRole,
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
        setCollectorName("");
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
    if (!canEdit) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await reviewTreasuryTransactionAction(txId, decision);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) router.refresh();
    });
  };

  const handleVoidSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !voidTarget) return;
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
    if (!canEdit || !editAccount) return;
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
    if (!canEdit) return;
    startTransition(async () => {
      const res = await updateTreasurySettingsAction({
        expense_approval_threshold:
          bundle.settings.expense_approval_threshold ?? 5000,
        require_voucher_above: Number(voucherAboveInput || 0),
        default_monthly_dues: Number(defaultDuesInput || 0),
      });
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) router.refresh();
    });
  };

  const handleToggleLock = (monthKey: string, lock: boolean) => {
    if (!canEdit) return;
    startTransition(async () => {
      const res = await toggleTreasuryMonthLockAction(monthKey, lock);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) router.refresh();
    });
  };

  if (!bundle.isConfigured) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-center text-sm font-bold text-amber-950">
        Firebase সংযুক্ত নয় — `.env.local` যাচাই করুন।
      </div>
    );
  }

  const tabs: Array<{
    id: TreasuryTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "overview", label: isEn ? "Overview" : "সারসংক্ষেপ", icon: TrendingUp },
    ...(canEdit
      ? ([{ id: "entry", label: isEn ? "New Entry" : "নতুন এন্ট্রি", icon: Plus }] as const)
      : []),
    {
      id: "dues",
      label: isEn
        ? `Dues (${fmt(duesStats.paidCount)}/${fmt(duesStats.totalRoster)})`
        : `চাঁদা (${fmt(duesStats.paidCount)}/${fmt(duesStats.totalRoster)})`,
      icon: UserCheck,
    },
    {
      id: "ledger",
      label: isEn
        ? `Ledger (${fmt(bundle.transactions.length)})`
        : `হিসাব খাতা (${fmt(bundle.transactions.length)})`,
      icon: ClipboardList,
    },
    {
      id: "accounts",
      label: isEn ? "Wallets & Audit" : "ওয়ালেট ও অডিট",
      icon: Settings,
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Modern Colorful Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-[linear-gradient(125deg,#022C22_0%,#065F46_50%,#0F766E_100%)] p-5 text-white shadow-lg shadow-emerald-950/15 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 h-56 w-56 rounded-full bg-amber-400/20 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-sky-400/15 blur-2xl"
        />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-300/15 px-3 py-1 text-[11px] font-extrabold text-amber-200">
                <Landmark className="h-3.5 w-3.5" />
                <span>{isEn ? "Treasury & Funds" : "কোষাধ্যক্ষ ও তহবিল"}</span>
              </span>

              {!canEdit && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/40 bg-sky-400/20 px-3 py-1 text-[11px] font-extrabold text-sky-100">
                  <Eye className="h-3.5 w-3.5 text-sky-200" />
                  <span>{isEn ? "View Only Mode" : "শুধুমাত্র দেখুন (View Only)"}</span>
                </span>
              )}

              {lockedSet.has(currentMonthKey) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-500/30 px-2.5 py-1 text-[10px] font-bold text-red-100">
                  <Lock className="h-3 w-3" />
                  <span>{isEn ? "Month Locked" : "চলতি মাস লক"}</span>
                </span>
              )}
            </div>

            <div>
              <h1 className="text-xl font-black tracking-tight sm:text-2xl">
                {isEn ? "Organizational Financial Ledger" : "সাংগঠনিক আর্থিক হিসাব"}
              </h1>
              <p className="mt-0.5 text-xs text-emerald-100/85 sm:text-sm">
                {isEn ? "NCP Bakalia Thana" : "এনসিপি বাকলিয়া থানা"} • {viewerRoleLabel}:{" "}
                <strong className="text-amber-200">{currentUserName}</strong>
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-0.5">
              {canEdit ? (
                <>
                  <button
                    type="button"
                    onClick={() => openEntryTab("income")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-[#022C22] shadow-sm transition hover:bg-amber-300 active:scale-95"
                  >
                    <ArrowDownLeft className="h-4 w-4" />
                    <span>{isEn ? "Add Income" : "আয় জমা"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEntryTab("expense")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300/40 bg-rose-500/25 px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-rose-500/35 active:scale-95"
                  >
                    <ArrowUpRight className="h-4 w-4 text-rose-200" />
                    <span>{isEn ? "Add Expense" : "ব্যয়"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEntryTab("transfer")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-xs font-bold text-emerald-50 transition hover:bg-white/20"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5 text-sky-300" />
                    <span>{isEn ? "Transfer" : "ট্রান্সফার"}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab("ledger")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-white/25"
                >
                  <ClipboardList className="h-3.5 w-3.5 text-amber-300" />
                  <span>{isEn ? "View Ledger" : "হিসাব খাতা দেখুন"}</span>
                </button>
              )}

              <Link
                href={printReportHref}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/20"
              >
                <Printer className="h-3.5 w-3.5 text-amber-300" />
                <span>{isEn ? "Audit PDF" : "অডিট PDF"}</span>
              </Link>
            </div>
          </div>

          {/* Live Glass Balance Panel */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:w-[400px] lg:shrink-0">
            <div className="col-span-2 rounded-2xl border border-amber-300/30 bg-white/12 p-3.5 backdrop-blur-xs sm:col-span-1 lg:col-span-3">
              <div className="flex items-center justify-between text-[11px] font-bold text-amber-200">
                <span>{isEn ? "Total Fund Balance" : "মোট তহবিল"}</span>
                <Wallet className="h-4 w-4" />
              </div>
              <div className="mt-1 font-mono text-2xl font-black text-white tabular-nums sm:text-3xl">
                {formatBdt(analytics.totalBalance)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3">
              <div className="text-[10px] font-bold text-emerald-200">
                {isEn ? "Month Income (+)" : "চলতি মাস আয় (+)"}
              </div>
              <div className="mt-0.5 font-mono text-base font-black text-emerald-300 tabular-nums sm:text-lg">
                {formatBdt(analytics.monthIncome)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3 lg:col-span-2">
              <div className="text-[10px] font-bold text-rose-200">
                {isEn ? "Month Expense (−)" : "চলতি মাস ব্যয় (−)"}
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-1">
                <span className="font-mono text-base font-black text-rose-300 tabular-nums sm:text-lg">
                  {formatBdt(analytics.monthExpense)}
                </span>
                <span className="text-[10px] font-bold text-amber-200">
                  {isEn ? "Net:" : "নিট:"}{" "}
                  {formatBdt(analytics.monthIncome - analytics.monthExpense)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Color-Coded Live Wallet Strip */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {bundle.accounts.map((acc) => {
          const Icon = getAccountIcon(acc.account_type);
          const tMeta = getTreasuryAccountTypeMeta(acc.account_type);
          const style =
            WALLET_CARD_STYLES[acc.account_type] ?? WALLET_CARD_STYLES.other;
          return (
            <div
              key={acc.id}
              className={`rounded-2xl border p-3.5 shadow-2xs transition ${
                acc.is_active
                  ? style.surface
                  : "border-slate-200 bg-slate-50 opacity-60"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${style.iconBg}`}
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
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                    বন্ধ
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <span className="font-mono text-lg font-black text-[#004D38] tabular-nums">
                  {formatBdt(acc.current_balance)}
                </span>
                {canEdit && acc.is_active && (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openEntryTab("income", acc.id)}
                      className="rounded-lg bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 hover:bg-emerald-200"
                    >
                      + আয়
                    </button>
                    <button
                      type="button"
                      onClick={() => openEntryTab("expense", acc.id)}
                      className="rounded-lg bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-800 hover:bg-rose-200"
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

      {/* Feedback Banner */}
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
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#006A4E]" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-[#E63946]" />
            )}
            <span>{feedback.msg}</span>
          </div>
          {feedback.ok && feedback.receiptId && (
            <div className="flex items-center gap-2">
              <Link
                href={`/admin/treasury/receipt/${feedback.receiptId}?autoprint=1`}
                target="_blank"
                className="inline-flex items-center gap-1 rounded-xl bg-[#004D38] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#003A2A]"
              >
                <Printer className="h-3.5 w-3.5 text-amber-300" />
                <span>রসিদ PDF</span>
              </Link>
              <Link
                href={`/verify/${encodeURIComponent(feedback.receiptNo ?? "")}`}
                target="_blank"
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#004D38] hover:bg-emerald-100"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>যাচাই</span>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Clean Navigation Pill Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#DBE7E1] bg-white p-1.5 shadow-2xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                active
                  ? "bg-gradient-to-r from-[#022C22] to-[#006A4E] text-white shadow-xs"
                  : "text-slate-600 hover:bg-[#F3F8F5] hover:text-[#004D38]"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? "text-amber-300" : ""}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: COLORFUL OVERVIEW */}
      {activeTab === "overview" && (
        <TreasuryOverviewTab
          analytics={analytics}
          transactions={bundle.transactions}
          duesMonth={duesMonth}
          duesPaidCount={duesStats.paidCount}
          duesTotalCount={duesStats.totalRoster}
          duesCollectedAmount={duesStats.collectedForMonth}
          canEdit={canEdit}
          isPending={isPending}
          onReviewLegacyPending={handleReviewTx}
          onOpenTab={(t) => setActiveTab(t)}
        />
      )}

      {/* TAB 2: FAST SMART ENTRY (TREASURER ONLY) */}
      {activeTab === "entry" && canEdit && (
        <TreasuryEntryForm
          accounts={bundle.accounts}
          roster={bundle.roster}
          recentMonths={recentMonths}
          lockedMonths={lockedSet}
          defaultMonthlyDues={bundle.settings.default_monthly_dues}
          entryType={entryType}
          incomeSource={incomeSource}
          accountId={accountId}
          targetAccountId={targetAccountId}
          category={category}
          amountInput={amountInput}
          title={title}
          partyName={partyName}
          partyMobile={partyMobile}
          collectorName={collectorName}
          linkedPersonType={linkedPersonType}
          linkedPersonId={linkedPersonId}
          ward={ward}
          billingMonth={billingMonth}
          txDate={txDate}
          paymentRef={paymentRef}
          programTag={programTag}
          notes={notes}
          attachmentUrl={attachmentUrl}
          isPending={isPending}
          onChangeField={handleEntryFieldChange}
          onSwitchType={switchEntryType}
          onSwitchIncomeSource={switchIncomeSource}
          onSelectPerson={selectRosterPerson}
          onClearPerson={() => {
            setLinkedPersonId(null);
            setLinkedPersonType(null);
            setPartyName("");
            setPartyMobile("");
          }}
          onSubmit={handleSubmitEntry}
          onCancel={() => setActiveTab("overview")}
        />
      )}

      {/* TAB 3: MONTHLY DUES MATRIX */}
      {activeTab === "dues" && (
        <div className="space-y-4">
          <div className="space-y-3 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
                  মাসিক চাঁদা তালিকা
                </h2>
                <p className="text-xs text-slate-500">
                  পরিশোধ: <strong>{toBengaliDigits(duesStats.paidCount)}</strong> /{" "}
                  {toBengaliDigits(duesStats.totalRoster)} জন • আদায়:{" "}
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
                <span>চাঁদা রিপোর্ট PDF</span>
              </Link>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-12">
              <div className="relative sm:col-span-4">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={duesSearch}
                  onChange={(e) => setDuesSearch(e.target.value)}
                  placeholder="নাম বা মোবাইল..."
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
                  <option value="all">সব ওয়ার্ড</option>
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
                  <option value="all">নেতা ও সদস্য</option>
                  <option value="leader">কমিটি নেতা</option>
                  <option value="member">সদস্য</option>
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
                  <option value="paid">পরিশোধিত</option>
                  <option value="unpaid">বকেয়া</option>
                </select>
              </div>
            </div>
          </div>

          {duesStats.filtered.length === 0 ? (
            <div className="rounded-3xl border border-[#DBE7E1] bg-white p-10 text-center text-xs text-slate-500">
              কোনো সদস্য পাওয়া যায়নি।
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {duesStats.filtered.map(({ person, paidTx }) => {
                const monthLabel = formatMonthKeyBn(duesMonth);
                const msgText = paidTx
                  ? `আসসালামু আলাইকুম ${person.name}, এনসিপি বাকলিয়া থানা কমিটির ${monthLabel} মাসের চাঁদা ${formatBdt(
                      paidTx.amount
                    )} জমা হয়েছে (রসিদ: ${paidTx.receipt_no})।`
                  : `আসসালামু আলাইকুম ${person.name}, এনসিপি বাকলিয়া থানা কমিটির ${monthLabel} মাসের চাঁদা (${formatBdt(
                      bundle.settings.default_monthly_dues
                    )}) প্রদানের অনুরোধ রইল।`;
                const waUrl = buildDuesWhatsAppUrl(person.mobile, msgText);
                const waKey = `wa-${person.kind}-${person.id}`;

                return (
                  <div
                    key={`${person.kind}:${person.id}`}
                    className={`flex flex-col justify-between rounded-2xl border p-3.5 shadow-2xs ${
                      paidTx
                        ? "border-emerald-200 bg-gradient-to-br from-emerald-50/60 to-white"
                        : "border-amber-200/70 bg-gradient-to-br from-amber-50/40 to-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-extrabold text-[#0D1B16]">
                            {person.name}
                          </span>
                          <span
                            className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold ${
                              person.kind === "leader"
                                ? "bg-amber-100 text-amber-900"
                                : "bg-sky-100 text-sky-800"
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
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                          <Check className="h-3 w-3" />
                          <span>{formatBdt(paidTx.amount)}</span>
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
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
                      ) : canEdit ? (
                        <button
                          type="button"
                          onClick={() => handleCollectDues(person)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#006A4E] px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#004D38]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>আদায় করুন</span>
                        </button>
                      ) : (
                        <span className="flex-1 text-center text-[11px] font-bold text-amber-800">
                          পরিশোধ বাকি
                        </span>
                      )}

                      {canEdit &&
                        (waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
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
                            <span>কপি</span>
                          </button>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: LEDGER & RECEIPTS */}
      {activeTab === "ledger" && (
        <div className="space-y-4">
          <div className="space-y-3 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
            <div className="grid gap-2.5 sm:grid-cols-12">
              <div className="relative sm:col-span-4">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  placeholder="রসিদ, বিবরণ, দাতা বা TrxID..."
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
                  <option value="transfer">ট্রান্সফার</option>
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
                  <option value="pending_approval">অপেক্ষমাণ</option>
                  <option value="voided">বাতিল</option>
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
                  <span>অডিট PDF</span>
                </Link>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs sm:p-5">
            {filteredLedger.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">
                কোনো লেনদেন পাওয়া যায়নি।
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
                          canEdit &&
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
                                {tx.party_role === "donor" && (
                                  <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                                    বাইরের দাতা
                                  </span>
                                )}
                                {tx.is_reversed && (
                                  <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                    রিভার্সড ↔ {tx.reversed_by_receipt_no}
                                  </span>
                                )}
                                {tx.is_reversal && (
                                  <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                                    সমন্বয় ({tx.reversal_of_receipt_no})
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
                                  কারণ: {tx.reversal_reason || tx.void_reason}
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
                                  <span>মেমো ছবি</span>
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
                                  className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-[#004D38] hover:border-[#006A4E] hover:bg-emerald-50"
                                >
                                  রসিদ
                                </Link>
                                {canReverse && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setVoidTarget(tx);
                                      setVoidReason("");
                                    }}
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
                      canEdit &&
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
                          <span
                            className={`rounded-full border px-2 py-0.5 font-bold ${tm.cls}`}
                          >
                            {getTreasuryCategoryLabelBn(tx.category)}
                          </span>
                          {tx.party_role === "donor" && (
                            <span className="rounded-full bg-sky-50 px-2 py-0.5 font-bold text-sky-700">
                              বাইরের দাতা
                            </span>
                          )}
                          {tx.is_reversed && (
                            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-bold text-amber-900">
                              রিভার্সড ↔ {tx.reversed_by_receipt_no}
                            </span>
                          )}
                          {tx.status !== "posted" && (
                            <span
                              className={`rounded-full border px-2 py-0.5 font-bold ${sm.cls}`}
                            >
                              {sm.labelBn}
                            </span>
                          )}
                          <span className="text-slate-600">{tx.account_name}</span>
                          {tx.party_name && (
                            <span className="text-slate-600">
                              • {tx.party_name}
                            </span>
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

      {/* TAB 5: WALLETS, POLICY & IMMUTABLE AUDIT LOG */}
      {activeTab === "accounts" && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left: Wallets & Settings */}
          <div className="space-y-4 lg:col-span-6">
            <div className="space-y-3 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
                  ওয়ালেট ও ব্যাংক হিসাব
                </h2>
                {canEdit && (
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
                    className="inline-flex items-center gap-1 rounded-xl bg-[#004D38] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#003A2A]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>নতুন ওয়ালেট</span>
                  </button>
                )}
              </div>

              {canEdit && editAccount && (
                <form
                  onSubmit={handleSaveAccount}
                  className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5"
                >
                  <div className="text-xs font-extrabold text-[#004D38]">
                    {editAccount.id ? "ওয়ালেট সম্পাদনা" : "নতুন ওয়ালেট"}
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={editAccount.name}
                      onChange={(e) =>
                        setEditAccount({ ...editAccount, name: e.target.value })
                      }
                      placeholder="ওয়ালেটের নাম"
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
                      placeholder="দায়িত্বপ্রাপ্ত / বিবরণ"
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
                        placeholder="প্রারম্ভিক জের (৳)"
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
                      <span>সক্রিয়</span>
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
                          <span className="text-red-600">(বন্ধ)</span>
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
                      {canEdit && (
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
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Settings & Month Closing */}
            <div className="space-y-3 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5">
              <h3 className="text-sm font-extrabold text-[#0D1B16]">
                মাসিক চাঁদা ও অডিট লক
              </h3>

              {canEdit ? (
                <form
                  onSubmit={handleSaveSettings}
                  className="grid gap-2.5 sm:grid-cols-2"
                >
                  <label className="block space-y-1 text-xs">
                    <span className="font-bold text-slate-700">
                      মাসিক চাঁদার হার (৳)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={defaultDuesInput}
                      onChange={(e) => setDefaultDuesInput(e.target.value)}
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 font-mono font-bold"
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="font-bold text-slate-700">
                      মেমো সতর্কতা সীমা (৳)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={voucherAboveInput}
                      onChange={(e) => setVoucherAboveInput(e.target.value)}
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 font-mono font-bold"
                    />
                  </label>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={isPending}
                      className="rounded-xl bg-[#004D38] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#003A2A] disabled:opacity-60"
                    >
                      সংরক্ষণ করুন
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-[10px] text-slate-500">
                      ডিফল্ট মাসিক চাঁদা
                    </div>
                    <div className="font-mono font-black text-[#004D38]">
                      {formatBdt(bundle.settings.default_monthly_dues)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-[10px] text-slate-500">
                      মেমো সতর্কতা
                    </div>
                    <div className="font-mono font-black text-[#004D38]">
                      {formatBdt(bundle.settings.require_voucher_above)}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {recentMonths.slice(0, 6).map((mk) => {
                  const locked = lockedSet.has(mk);
                  return (
                    <button
                      key={mk}
                      type="button"
                      disabled={!canEdit || isPending}
                      onClick={() => handleToggleLock(mk, !locked)}
                      className={`inline-flex items-center justify-between gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition disabled:cursor-default ${
                        locked
                          ? "border-red-200 bg-red-50 text-red-800"
                          : "border-[#DBE7E1] bg-[#F8FBFA] text-slate-700"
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

          {/* Right: Immutable Audit Trail */}
          <div className="rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-2xs sm:p-5 lg:col-span-6">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="h-4.5 w-4.5 text-[#006A4E]" />
                <h2 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
                  অডিট লগ
                </h2>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                {toBengaliDigits(bundle.auditLogs.length)}টি
              </span>
            </div>

            {bundle.auditLogs.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                কোনো অডিট লগ নেই।
              </p>
            ) : (
              <div className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto pr-1">
                {bundle.auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="font-bold text-[#0D1B16]">{log.summary}</div>
                      <div className="text-[11px] text-slate-500">
                        {log.actor_name} ({log.actor_role})
                      </div>
                    </div>
                    <div className="shrink-0 font-mono text-[10px] text-slate-400">
                      {formatBengaliDate(log.created_at, { includeTime: true })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reversal Modal (Treasurer Only) */}
      {canEdit && voidTarget && (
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
                <h3 className="text-base font-extrabold">রিভার্সাল এন্ট্রি</h3>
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
                মূল এন্ট্রি অপরিবর্তিত রেখে বিপরীত সমন্বয় এন্ট্রি তৈরি হবে।
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#0D1B16]">
                কারণ লিখুন *
              </label>
              <textarea
                rows={3}
                required
                minLength={4}
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="যেমন: ভুল অঙ্ক বা ডাবল এন্ট্রি"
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
                <span>রিভার্সাল সম্পন্ন করুন</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
