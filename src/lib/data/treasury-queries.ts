import { cacheLife, cacheTag } from "next/cache";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import {
  applyPostedTransactionToTotals,
  getCurrentDhakaDateIso,
  getCurrentMonthKey,
  getTreasuryWardLabelBn,
} from "@/lib/treasury/constants";
import type {
  CommitteeMember,
  MembershipApplication,
  TreasuryAccount,
  TreasuryAuditLog,
  TreasuryRosterPerson,
  TreasurySettings,
  TreasuryTransaction,
} from "@/types/database";
import type { Firestore } from "firebase-admin/firestore";

const DEFAULT_ACCOUNTS: Array<{
  id: string;
  name: string;
  account_type: TreasuryAccount["account_type"];
  holder_label: string;
  display_order: number;
}> = [
  {
    id: "acct_cash",
    name: "হাতে নগদ (Cash)",
    account_type: "cash",
    holder_label: "কোষাধ্যক্ষের নিকট নগদ",
    display_order: 1,
  },
  {
    id: "acct_bkash",
    name: "বিকাশ (bKash)",
    account_type: "bkash",
    holder_label: "কমিটি বিকাশ ওয়ালেট",
    display_order: 2,
  },
  {
    id: "acct_nagad",
    name: "নগদ (Nagad)",
    account_type: "nagad",
    holder_label: "কমিটি নগদ ওয়ালেট",
    display_order: 3,
  },
  {
    id: "acct_bank",
    name: "ব্যাংক অ্যাকাউন্ট",
    account_type: "bank",
    holder_label: "কমিটি ব্যাংক হিসাব",
    display_order: 4,
  },
];

export const DEFAULT_TREASURY_SETTINGS: TreasurySettings = {
  id: "config",
  expense_approval_threshold: 5000,
  require_voucher_above: 1000,
  default_monthly_dues: 200,
  locked_months: [],
  next_receipt_seq: 1,
  updated_at: new Date().toISOString(),
  updated_by: null,
};

function sortTransactionsDesc(a: TreasuryTransaction, b: TreasuryTransaction): number {
  const dateDiff = (b.transaction_date || "").localeCompare(a.transaction_date || "");
  if (dateDiff !== 0) return dateDiff;
  return (b.created_at || "").localeCompare(a.created_at || "");
}

function sortTransactionsAsc(a: TreasuryTransaction, b: TreasuryTransaction): number {
  const dateDiff = (a.transaction_date || "").localeCompare(b.transaction_date || "");
  if (dateDiff !== 0) return dateDiff;
  return (a.created_at || "").localeCompare(b.created_at || "");
}

export async function ensureDefaultTreasurySetup(db: Firestore): Promise<void> {
  const now = new Date().toISOString();
  const [acctSnap, settingsSnap] = await Promise.all([
    db.collection("treasury_accounts").limit(1).get(),
    db.collection("treasury_settings").doc("config").get(),
  ]);

  const batch = db.batch();
  let writes = 0;

  if (acctSnap.empty) {
    for (const acc of DEFAULT_ACCOUNTS) {
      batch.set(db.collection("treasury_accounts").doc(acc.id), {
        name: acc.name,
        account_type: acc.account_type,
        holder_label: acc.holder_label,
        account_number_masked: null,
        current_balance: 0,
        opening_balance: 0,
        is_active: true,
        display_order: acc.display_order,
        created_at: now,
        updated_at: now,
      });
      writes += 1;
    }
  }

  if (!settingsSnap.exists) {
    batch.set(db.collection("treasury_settings").doc("config"), {
      expense_approval_threshold: DEFAULT_TREASURY_SETTINGS.expense_approval_threshold,
      require_voucher_above: DEFAULT_TREASURY_SETTINGS.require_voucher_above,
      default_monthly_dues: DEFAULT_TREASURY_SETTINGS.default_monthly_dues,
      locked_months: [],
      next_receipt_seq: 1,
      updated_at: now,
      updated_by: null,
    });
    writes += 1;
  }

  if (writes > 0) {
    await batch.commit();
  }
}

export interface AdminTreasuryBundle {
  isConfigured: boolean;
  accounts: TreasuryAccount[];
  transactions: TreasuryTransaction[];
  settings: TreasurySettings;
  auditLogs: TreasuryAuditLog[];
  roster: TreasuryRosterPerson[];
}

export async function getAdminTreasuryBundle(): Promise<AdminTreasuryBundle> {
  if (!getFirebaseAdminConfig().isConfigured) {
    return {
      isConfigured: false,
      accounts: [],
      transactions: [],
      settings: DEFAULT_TREASURY_SETTINGS,
      auditLogs: [],
      roster: [],
    };
  }

  const db = getAdminFirestore();
  if (!db) {
    return {
      isConfigured: false,
      accounts: [],
      transactions: [],
      settings: DEFAULT_TREASURY_SETTINGS,
      auditLogs: [],
      roster: [],
    };
  }

  await ensureDefaultTreasurySetup(db);

  const [acctSnap, txSnap, settingsSnap, auditSnap, membersSnap, approvedMembersSnap] =
    await Promise.all([
      db.collection("treasury_accounts").get(),
      db.collection("treasury_transactions").limit(1000).get(),
      db.collection("treasury_settings").doc("config").get(),
      db.collection("treasury_audit_logs").limit(250).get(),
      db
        .collection("committee_members")
        .select("full_name", "designation", "designation_group", "unit_name", "phone", "is_active", "display_order")
        .get(),
      db
        .collection("membership_applications")
        .where("status", "==", "approved")
        .select("full_name", "ward", "area_name", "mobile", "application_id", "is_deleted")
        .get(),
    ]);

  const accounts: TreasuryAccount[] = acctSnap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TreasuryAccount, "id">),
    }))
    .sort((a, b) => (a.display_order || 99) - (b.display_order || 99));

  const transactions: TreasuryTransaction[] = txSnap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TreasuryTransaction, "id">),
    }))
    .sort(sortTransactionsDesc);

  const rawSettings = settingsSnap.data() as Partial<TreasurySettings> | undefined;
  const settings: TreasurySettings = {
    id: "config",
    expense_approval_threshold: Number(
      rawSettings?.expense_approval_threshold ??
        DEFAULT_TREASURY_SETTINGS.expense_approval_threshold
    ),
    require_voucher_above: Number(
      rawSettings?.require_voucher_above ??
        DEFAULT_TREASURY_SETTINGS.require_voucher_above
    ),
    default_monthly_dues: Number(
      rawSettings?.default_monthly_dues ??
        DEFAULT_TREASURY_SETTINGS.default_monthly_dues
    ),
    locked_months: Array.isArray(rawSettings?.locked_months)
      ? rawSettings!.locked_months
      : [],
    next_receipt_seq: Number(rawSettings?.next_receipt_seq ?? 1),
    updated_at: rawSettings?.updated_at ?? new Date().toISOString(),
    updated_by: rawSettings?.updated_by ?? null,
  };

  const auditLogs: TreasuryAuditLog[] = auditSnap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TreasuryAuditLog, "id">),
    }))
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
    .slice(0, 150);

  const roster: TreasuryRosterPerson[] = [];
  const leaders = membersSnap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Pick<
        CommitteeMember,
        | "full_name"
        | "designation"
        | "designation_group"
        | "unit_name"
        | "phone"
        | "is_active"
        | "display_order"
      >),
    }))
    .filter((m) => m.is_active)
    .sort((a, b) => (a.display_order || 999) - (b.display_order || 999));

  for (const leader of leaders) {
    const unitSource = `${leader.unit_name ?? ""} ${leader.designation_group ?? ""}`;
    const wardDigits = unitSource.match(/\b(17|18|19|35)\b/)?.[1] ?? "thana";
    roster.push({
      id: leader.id,
      kind: "leader",
      name: leader.full_name,
      designationOrUnit: leader.designation || leader.designation_group || "কমিটি নেতা",
      ward: wardDigits,
      mobile: leader.phone ?? null,
      code: null,
    });
  }

  for (const doc of approvedMembersSnap.docs) {
    const app = doc.data() as Partial<MembershipApplication>;
    if (app.is_deleted || !app.full_name) continue;
    const wardStr = String(app.ward ?? "").replace(/\D/g, "") || "thana";
    roster.push({
      id: doc.id,
      kind: "member",
      name: app.full_name,
      designationOrUnit: `${getTreasuryWardLabelBn(wardStr)} • ${app.area_name ?? ""}`.trim(),
      ward: wardStr,
      mobile: app.mobile ?? null,
      code: app.application_id ?? null,
    });
  }

  return {
    isConfigured: true,
    accounts,
    transactions,
    settings,
    auditLogs,
    roster,
  };
}

export interface TreasuryOverviewSnapshot {
  isConfigured: boolean;
  totalBalance: number;
  currentMonthKey: string;
  monthIncome: number;
  monthExpense: number;
  totalPostedIncome: number;
  totalPostedExpense: number;
  pendingApprovalCount: number;
  pendingApprovalAmount: number;
  activeRosterCount: number;
  paidCurrentMonthCount: number;
  accounts: TreasuryAccount[];
  recentTransactions: TreasuryTransaction[];
}

async function readCachedTreasuryOverviewSnapshot(
  currentMonthKey: string
): Promise<TreasuryOverviewSnapshot> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
  cacheTag("admin-treasury");

  if (!getFirebaseAdminConfig().isConfigured) {
    return {
      isConfigured: false,
      totalBalance: 0,
      currentMonthKey,
      monthIncome: 0,
      monthExpense: 0,
      totalPostedIncome: 0,
      totalPostedExpense: 0,
      pendingApprovalCount: 0,
      pendingApprovalAmount: 0,
      activeRosterCount: 0,
      paidCurrentMonthCount: 0,
      accounts: [],
      recentTransactions: [],
    };
  }

  const db = getAdminFirestore();
  if (!db) {
    return {
      isConfigured: false,
      totalBalance: 0,
      currentMonthKey,
      monthIncome: 0,
      monthExpense: 0,
      totalPostedIncome: 0,
      totalPostedExpense: 0,
      pendingApprovalCount: 0,
      pendingApprovalAmount: 0,
      activeRosterCount: 0,
      paidCurrentMonthCount: 0,
      accounts: [],
      recentTransactions: [],
    };
  }

  const [acctSnap, txSnap, activeLeadersCountSnap, approvedMembersCountSnap] =
    await Promise.all([
      db.collection("treasury_accounts").get(),
      db.collection("treasury_transactions").limit(250).get(),
      db.collection("committee_members").where("is_active", "==", true).count().get(),
      db
        .collection("membership_applications")
        .where("status", "==", "approved")
        .count()
        .get(),
    ]);

  const accounts: TreasuryAccount[] = acctSnap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TreasuryAccount, "id">),
    }))
    .sort((a, b) => (a.display_order || 99) - (b.display_order || 99));

  const transactions: TreasuryTransaction[] = txSnap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TreasuryTransaction, "id">),
    }))
    .sort(sortTransactionsDesc);

  const totalBalance = accounts.reduce(
    (sum, a) => sum + Number(a.current_balance ?? 0),
    0
  );

  const allTotals = { income: 0, expense: 0 };
  const monthTotals = { income: 0, expense: 0 };
  let pendingApprovalCount = 0;
  let pendingApprovalAmount = 0;
  const paidSet = new Set<string>();

  for (const tx of transactions) {
    if (tx.status === "pending_approval") {
      pendingApprovalCount += 1;
      pendingApprovalAmount += Number(tx.amount ?? 0);
      continue;
    }
    if (tx.status !== "posted") continue;

    applyPostedTransactionToTotals(tx, allTotals);
    if (tx.month_key === currentMonthKey) {
      applyPostedTransactionToTotals(tx, monthTotals);
    }

    if (
      !tx.is_reversal &&
      !tx.is_reversed &&
      tx.type === "income" &&
      tx.category === "monthly_dues" &&
      tx.billing_month === currentMonthKey &&
      tx.linked_person_id
    ) {
      paidSet.add(`${tx.linked_person_type}:${tx.linked_person_id}`);
    }
  }

  return {
    isConfigured: true,
    totalBalance,
    currentMonthKey,
    monthIncome: monthTotals.income,
    monthExpense: monthTotals.expense,
    totalPostedIncome: allTotals.income,
    totalPostedExpense: allTotals.expense,
    pendingApprovalCount,
    pendingApprovalAmount,
    activeRosterCount:
      Number(activeLeadersCountSnap.data().count ?? 0) +
      Number(approvedMembersCountSnap.data().count ?? 0),
    paidCurrentMonthCount: paidSet.size,
    accounts,
    recentTransactions: transactions.slice(0, 8),
  };
}

export async function getAdminTreasuryOverviewSnapshot(): Promise<TreasuryOverviewSnapshot> {
  const currentMonthKey = getCurrentMonthKey();
  return readCachedTreasuryOverviewSnapshot(currentMonthKey);
}

export async function getTreasuryTransactionById(
  id: string
): Promise<TreasuryTransaction | null> {
  if (!getFirebaseAdminConfig().isConfigured || !id) return null;
  const db = getAdminFirestore();
  if (!db) return null;

  const snap = await db.collection("treasury_transactions").doc(id).get();
  if (!snap.exists) return null;
  return {
    id: snap.id,
    ...(snap.data() as Omit<TreasuryTransaction, "id">),
  };
}

export async function getTreasuryReportData(params: {
  from?: string;
  to?: string;
  month?: string;
  type?: string;
  accountId?: string;
  ward?: string;
  category?: string;
}) {
  const bundle = await getAdminTreasuryBundle();
  const todayIso = getCurrentDhakaDateIso();
  const monthRegex = /^\d{4}-\d{2}$/;
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

  let fromDate = "";
  let toDate = "";
  if (params.month && monthRegex.test(params.month)) {
    const [y, m] = params.month.split("-").map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    fromDate = `${params.month}-01`;
    toDate = `${params.month}-${String(lastDay).padStart(2, "0")}`;
  } else {
    fromDate =
      params.from && dateRegex.test(params.from)
        ? params.from
        : `${todayIso.slice(0, 7)}-01`;
    toDate =
      params.to && dateRegex.test(params.to) ? params.to : todayIso;
  }

  const baseOpening = bundle.accounts.reduce(
    (sum, a) => sum + Number(a.opening_balance ?? 0),
    0
  );

  // Opening balance includes net posted transactions strictly prior to fromDate
  let priorNet = 0;
  for (const tx of bundle.transactions) {
    if (tx.status !== "posted") continue;
    if ((tx.transaction_date || "") < fromDate) {
      if (tx.type === "income") priorNet += tx.amount;
      else if (tx.type === "expense") priorNet -= tx.amount;
    }
  }
  const openingBalance = baseOpening + priorNet;

  const filtered = bundle.transactions
    .filter((tx) => {
      if ((tx.transaction_date || "") < fromDate) return false;
      if ((tx.transaction_date || "") > toDate) return false;
      if (params.type && params.type !== "all" && tx.type !== params.type) {
        return false;
      }
      if (
        params.accountId &&
        params.accountId !== "all" &&
        tx.account_id !== params.accountId &&
        tx.target_account_id !== params.accountId
      ) {
        return false;
      }
      if (params.ward && params.ward !== "all" && tx.ward !== params.ward) {
        return false;
      }
      if (
        params.category &&
        params.category !== "all" &&
        tx.category !== params.category
      ) {
        return false;
      }
      return true;
    })
    .sort(sortTransactionsAsc);

  const periodTotals = { income: 0, expense: 0 };
  let periodTransfer = 0;
  let voidedCount = 0;
  let pendingCount = 0;

  for (const tx of filtered) {
    if (tx.status === "voided") {
      voidedCount += 1;
      continue;
    }
    if (tx.status === "pending_approval") {
      pendingCount += 1;
      continue;
    }
    if (tx.status !== "posted") continue;
    applyPostedTransactionToTotals(tx, periodTotals);
    if (tx.type === "transfer" && !tx.is_reversal) {
      periodTransfer += tx.amount;
    }
  }

  return {
    ...bundle,
    fromDate,
    toDate,
    openingBalance,
    periodIncome: periodTotals.income,
    periodExpense: periodTotals.expense,
    periodTransfer,
    closingBalance: openingBalance + periodTotals.income - periodTotals.expense,
    voidedCount,
    pendingCount,
    rows: filtered,
  };
}
