"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  getRoleLabelBn,
  isTreasurerRole,
  requirePermission,
  type AdminSession,
} from "@/lib/data/admin-auth";
import {
  DEFAULT_TREASURY_SETTINGS,
  ensureDefaultTreasurySetup,
} from "@/lib/data/treasury-queries";
import {
  formatBdt,
  getCurrentDhakaDateIso,
  getTreasuryCategoryLabelBn,
} from "@/lib/treasury/constants";
import type {
  TreasuryAccount,
  TreasuryAccountType,
  TreasuryAuditLog,
  TreasurySettings,
  TreasuryTransaction,
  TreasuryTransactionType,
} from "@/types/database";

export interface TreasuryActionResult {
  success: boolean;
  message: string;
  id?: string;
  receiptNo?: string;
}

function revalidateTreasuryPaths() {
  updateTag("public-verify");
  updateTag("admin-treasury");
  updateTag("admin-badges");
  revalidatePath("/admin", "layout");
  revalidatePath("/admin");
  revalidatePath("/admin/treasury");
  revalidatePath("/admin/treasury/report");
  revalidatePath("/verify");
}

/**
 * Only Treasurer (`treasurer`) can create, adjust, reverse, or configure Treasury records.
 * Super Admin gets strict View-Only access across the entire Treasury panel.
 */
async function requireTreasurerWrite(): Promise<
  { ok: true; session: AdminSession } | { ok: false; error: TreasuryActionResult }
> {
  const session = await requirePermission("treasury");
  if (!isTreasurerRole(session.profile)) {
    return {
      ok: false,
      error: {
        success: false,
        message:
          "সুপার এডমিনের জন্য এটি শুধুমাত্র প্রদর্শন মোড (View Only)। কেবল কোষাধ্যক্ষ লেনদেন যুক্ত বা সমন্বয় করতে পারবেন।",
      },
    };
  }
  return { ok: true, session };
}

function isValidIsoDate(d: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(d);
}

function normalizePhoneShort(raw: string | null | undefined): string | null {
  const digits = String(raw ?? "").trim();
  return digits ? digits.slice(0, 24) : null;
}

export async function recordTreasuryTransactionAction(payload: {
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
  ward?: string;
  billing_month?: string | null;
  program_tag?: string;
  collector_name?: string;
  payment_ref?: string;
  attachment_url?: string | null;
  transaction_date?: string;
}): Promise<TreasuryActionResult> {
  const auth = await requireTreasurerWrite();
  if (!auth.ok) return auth.error;
  const session = auth.session;
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const amount = Math.round(Number(payload.amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 50_000_000) {
    return {
      success: false,
      message: "সঠিক পরিমাণ (৳১ থেকে ৳৫ কোটি পর্যন্ত) লিখুন।",
    };
  }

  const title = (payload.title ?? "").trim();
  const category = (payload.category ?? "").trim();
  if (!title || !category) {
    return {
      success: false,
      message: "বিবরণ (শিরোনাম) এবং খাত নির্বাচন করুন।",
    };
  }

  const txDate =
    payload.transaction_date && isValidIsoDate(payload.transaction_date)
      ? payload.transaction_date
      : getCurrentDhakaDateIso();
  const monthKey = txDate.slice(0, 7);

  if (payload.type === "transfer" && !payload.target_account_id) {
    return {
      success: false,
      message: "ট্রান্সফারের জন্য গন্তব্য ওয়ালেট নির্বাচন করুন।",
    };
  }
  if (
    payload.type === "transfer" &&
    payload.target_account_id === payload.account_id
  ) {
    return {
      success: false,
      message: "উৎস ও গন্তব্য ওয়ালেট একই হতে পারবে না।",
    };
  }

  await ensureDefaultTreasurySetup(db);

  try {
    const now = new Date().toISOString();
    const txRef = db.collection("treasury_transactions").doc();
    const settingsRef = db.collection("treasury_settings").doc("config");
    const sourceAcctRef = db.collection("treasury_accounts").doc(payload.account_id);
    const targetAcctRef =
      payload.type === "transfer" && payload.target_account_id
        ? db.collection("treasury_accounts").doc(payload.target_account_id)
        : null;

    let finalReceiptNo = "";
    const queuedForApproval = false;

    await db.runTransaction(async (t) => {
      const settingsSnap = await t.get(settingsRef);
      const settings = (settingsSnap.data() ?? DEFAULT_TREASURY_SETTINGS) as TreasurySettings;
      const lockedMonths = Array.isArray(settings.locked_months)
        ? settings.locked_months
        : [];
      if (lockedMonths.includes(monthKey)) {
        throw new Error(
          `মাস ${monthKey} অডিট লক করা হয়েছে। এই মাসে নতুন এন্ট্রি করা যাবে না।`
        );
      }

      const sourceSnap = await t.get(sourceAcctRef);
      if (!sourceSnap.exists) {
        throw new Error("নির্বাচিত ওয়ালেট খুঁজে পাওয়া যায়নি।");
      }
      const sourceAcct = sourceSnap.data() as Omit<TreasuryAccount, "id">;
      if (!sourceAcct.is_active) {
        throw new Error(`"${sourceAcct.name}" ওয়ালেটটি নিষ্ক্রিয় অবস্থায় আছে।`);
      }

      let targetAcct: Omit<TreasuryAccount, "id"> | null = null;
      if (targetAcctRef) {
        const targetSnap = await t.get(targetAcctRef);
        if (!targetSnap.exists) {
          throw new Error("গন্তব্য ওয়ালেট খুঁজে পাওয়া যায়নি।");
        }
        targetAcct = targetSnap.data() as Omit<TreasuryAccount, "id">;
        if (!targetAcct.is_active) {
          throw new Error(`গন্তব্য "${targetAcct.name}" ওয়ালেটটি নিষ্ক্রিয়।`);
        }
      }

      const requiresCoApproval = false;

      const curSourceBalance = Number(sourceAcct.current_balance ?? 0);
      if (
        (payload.type === "transfer" ||
          (payload.type === "expense" && !requiresCoApproval)) &&
        curSourceBalance < amount
      ) {
        throw new Error(
          `"${sourceAcct.name}" ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই (বর্তমান: ${formatBdt(
            curSourceBalance
          )})।`
        );
      }

      const seq = Number(settings.next_receipt_seq ?? 1);
      const yr2 = txDate.slice(2, 4);
      finalReceiptNo = `NCP-TR-${yr2}${String(seq).padStart(4, "0")}`;

      if (!requiresCoApproval) {
        const nextSourceBal =
          payload.type === "income"
            ? curSourceBalance + amount
            : curSourceBalance - amount;
        t.update(sourceAcctRef, {
          current_balance: nextSourceBal,
          updated_at: now,
        });

        if (targetAcctRef && targetAcct) {
          t.update(targetAcctRef, {
            current_balance: Number(targetAcct.current_balance ?? 0) + amount,
            updated_at: now,
          });
        }
      }

      t.set(
        settingsRef,
        {
          next_receipt_seq: seq + 1,
          updated_at: now,
        },
        { merge: true }
      );

      const collectorClean = payload.collector_name?.trim() || "";
      const rawNotes = payload.notes?.trim() || "";
      const mergedNotes = [
        collectorClean ? `সংগ্রহকারী: ${collectorClean}` : "",
        rawNotes,
      ]
        .filter(Boolean)
        .join("\n") || null;

      const newTxData: Omit<TreasuryTransaction, "id"> = {
        receipt_no: finalReceiptNo,
        type: payload.type,
        status: requiresCoApproval ? "pending_approval" : "posted",
        amount,
        category,
        title,
        notes: mergedNotes,
        account_id: payload.account_id,
        account_name: sourceAcct.name,
        target_account_id: targetAcctRef ? payload.target_account_id! : null,
        target_account_name: targetAcct ? targetAcct.name : null,
        party_name: payload.party_name?.trim() || null,
        party_mobile: normalizePhoneShort(payload.party_mobile),
        party_role: payload.party_role ?? null,
        linked_person_type: payload.linked_person_type ?? null,
        linked_person_id: payload.linked_person_id ?? null,
        ward: payload.ward?.trim() || null,
        billing_month:
          payload.type === "income" &&
          category === "monthly_dues" &&
          payload.billing_month
            ? payload.billing_month
            : null,
        program_tag: payload.program_tag?.trim() || null,
        payment_ref: payload.payment_ref?.trim() || null,
        attachment_url: payload.attachment_url?.trim() || null,
        transaction_date: txDate,
        month_key: monthKey,
        void_reason: null,
        voided_at: null,
        voided_by_name: null,
        created_by_id: session.userId,
        created_by_name: session.profile.full_name,
        created_by_role: session.profile.role,
        approved_by_id: requiresCoApproval ? null : session.userId,
        approved_by_name: requiresCoApproval ? null : session.profile.full_name,
        approved_at: requiresCoApproval ? null : now,
        created_at: now,
        updated_at: now,
      };
      t.set(txRef, newTxData);

      const logRef = db.collection("treasury_audit_logs").doc();
      const actionType: TreasuryAuditLog["action"] =
        payload.type === "income"
          ? "income_posted"
          : payload.type === "transfer"
            ? "transfer_posted"
            : requiresCoApproval
              ? "expense_queued"
              : "expense_posted";
      const logEntry: Omit<TreasuryAuditLog, "id"> = {
        action: actionType,
        target_id: txRef.id,
        receipt_no: finalReceiptNo,
        amount,
        summary: `${getTreasuryCategoryLabelBn(category)}: ${title} (${formatBdt(
          amount
        )}) — ${sourceAcct.name}${
          targetAcct ? ` → ${targetAcct.name}` : ""
        }${requiresCoApproval ? " [সুপার এডমিন অনুমোদনের অপেক্ষায়]" : ""}`,
        actor_id: session.userId,
        actor_name: session.profile.full_name,
        actor_role: getRoleLabelBn(session.profile.role),
        created_at: now,
      };
      t.set(logRef, logEntry);
    });

    revalidateTreasuryPaths();
    return {
      success: true,
      id: txRef.id,
      receiptNo: finalReceiptNo,
      message: queuedForApproval
        ? `ভাউচার ${finalReceiptNo} (${formatBdt(
            amount
          )}) সুপার এডমিনের অনুমোদনের জন্য পাঠানো হয়েছে।`
        : `সফলভাবে সংরক্ষিত হয়েছে — রসিদ নং ${finalReceiptNo} (${formatBdt(amount)})।`,
    };
  } catch (err) {
    return {
      success: false,
      message:
        err instanceof Error ? err.message : "লেনদেন সংরক্ষণে ত্রুটি হয়েছে।",
    };
  }
}

export async function reviewTreasuryTransactionAction(
  txId: string,
  decision: "approve" | "reject",
  note?: string
): Promise<TreasuryActionResult> {
  const auth = await requireTreasurerWrite();
  if (!auth.ok) return auth.error;
  const session = auth.session;
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    const now = new Date().toISOString();
    const txRef = db.collection("treasury_transactions").doc(txId);
    const settingsRef = db.collection("treasury_settings").doc("config");
    let receiptNo = "";
    let amount = 0;

    await db.runTransaction(async (t) => {
      const txSnap = await t.get(txRef);
      if (!txSnap.exists) throw new Error("লেনদেনটি খুঁজে পাওয়া যায়নি।");
      const tx = txSnap.data() as Omit<TreasuryTransaction, "id">;
      receiptNo = tx.receipt_no;
      amount = Number(tx.amount ?? 0);

      if (tx.status !== "pending_approval") {
        throw new Error("এই ভাউচারটি ইতিমধ্যেই নিষ্পত্তি হয়েছে।");
      }

      const settingsSnap = await t.get(settingsRef);
      const settings = (settingsSnap.data() ?? DEFAULT_TREASURY_SETTINGS) as TreasurySettings;
      if ((settings.locked_months ?? []).includes(tx.month_key)) {
        throw new Error(`মাস ${tx.month_key} লক অবস্থায় আছে।`);
      }

      if (decision === "approve") {
        const acctRef = db.collection("treasury_accounts").doc(tx.account_id);
        const acctSnap = await t.get(acctRef);
        if (!acctSnap.exists) throw new Error("ওয়ালেট খুঁজে পাওয়া যায়নি।");
        const acct = acctSnap.data() as Omit<TreasuryAccount, "id">;
        const curBal = Number(acct.current_balance ?? 0);
        if (tx.type === "expense" && curBal < amount) {
          throw new Error(
            `"${acct.name}" ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই (বর্তমান: ${formatBdt(
              curBal
            )})।`
          );
        }
        const delta = tx.type === "income" ? amount : -amount;
        t.update(acctRef, {
          current_balance: curBal + delta,
          updated_at: now,
        });
      }

      const noteClean = note?.trim();
      t.update(txRef, {
        status: decision === "approve" ? "posted" : "rejected",
        approved_by_id: session.userId,
        approved_by_name: session.profile.full_name,
        approved_at: now,
        notes: noteClean
          ? `${tx.notes ? `${tx.notes}\n` : ""}[অনুমোদন মন্তব্য]: ${noteClean}`
          : tx.notes ?? null,
        updated_at: now,
      });

      const logRef = db.collection("treasury_audit_logs").doc();
      t.set(logRef, {
        action: decision === "approve" ? "tx_approved" : "tx_rejected",
        target_id: txId,
        receipt_no: tx.receipt_no,
        amount,
        summary: `${tx.receipt_no} (${formatBdt(amount)}) ${
          decision === "approve" ? "অনুমোদিত ও পোস্টিং সম্পন্ন" : "প্রত্যাখ্যাত"
        }${noteClean ? ` — ${noteClean}` : ""}`,
        actor_id: session.userId,
        actor_name: session.profile.full_name,
        actor_role: getRoleLabelBn(session.profile.role),
        created_at: now,
      } satisfies Omit<TreasuryAuditLog, "id">);
    });

    revalidateTreasuryPaths();
    return {
      success: true,
      id: txId,
      receiptNo,
      message:
        decision === "approve"
          ? `${receiptNo} (${formatBdt(amount)}) অনুমোদিত হয়েছে ও ওয়ালেট ব্যালেন্স আপডেট হয়েছে।`
          : `${receiptNo} প্রত্যাখ্যান করা হয়েছে।`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "অনুমোদন ব্যর্থ হয়েছে।",
    };
  }
}

/**
 * Strict Double-Entry Reversal (কোনো এন্ট্রি ডিলিট বা পরিবর্তন না করে নতুন বিপরীত রিভার্সাল এন্ট্রি তৈরি করে)।
 * মূল লেনদেনটি অপরিবর্তিত অবস্থায় লেজারে থেকে যায় এবং নতুন রিভার্সাল ভাউচার ব্যালেন্স সমন্বয় করে।
 */
export async function reverseTreasuryTransactionAction(
  txId: string,
  reason: string
): Promise<TreasuryActionResult> {
  const auth = await requireTreasurerWrite();
  if (!auth.ok) return auth.error;
  const session = auth.session;
  const cleanReason = reason.trim();
  if (cleanReason.length < 4) {
    return {
      success: false,
      message: "রিভার্সাল করার সুনির্দিষ্ট কারণ কমপক্ষে ৪ অক্ষরে লিখুন।",
    };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    const now = new Date().toISOString();
    const todayIso = getCurrentDhakaDateIso();
    const revMonthKey = todayIso.slice(0, 7);
    const txRef = db.collection("treasury_transactions").doc(txId);
    const revRef = db.collection("treasury_transactions").doc();
    const settingsRef = db.collection("treasury_settings").doc("config");
    let revReceiptNo = "";
    let originalReceiptNo = "";

    await db.runTransaction(async (t) => {
      const txSnap = await t.get(txRef);
      if (!txSnap.exists) throw new Error("মূল লেনদেনটি খুঁজে পাওয়া যায়নি।");
      const tx = txSnap.data() as Omit<TreasuryTransaction, "id">;
      originalReceiptNo = tx.receipt_no;

      if (tx.is_reversal) {
        throw new Error(
          "একটি রিভার্সাল এন্ট্রি পুনরায় রিভার্স করা যাবে না; প্রয়োজনে নতুন সঠিক এন্ট্রি দিন।"
        );
      }
      if (tx.is_reversed || tx.status === "voided" || tx.status === "rejected") {
        throw new Error("এই লেনদেনটি ইতিমধ্যেই রিভার্স বা নিষ্ক্রিয় করা হয়েছে।");
      }

      const settingsSnap = await t.get(settingsRef);
      const settings = (settingsSnap.data() ?? DEFAULT_TREASURY_SETTINGS) as TreasurySettings;
      const lockedMonths = settings.locked_months ?? [];
      if (lockedMonths.includes(tx.month_key) || lockedMonths.includes(revMonthKey)) {
        throw new Error(
          `মাস অডিট লক থাকায় (${tx.month_key} / ${revMonthKey}) এই এন্ট্রি রিভার্স করা যাবে না।`
        );
      }

      const amount = Number(tx.amount ?? 0);

      // If it was queued (pending_approval) and never posted to wallets, reject without creating counter balance shift
      if (tx.status === "pending_approval") {
        t.update(txRef, {
          status: "rejected",
          reversal_reason: cleanReason,
          reversed_at: now,
          reversed_by_name: session.profile.full_name,
          updated_at: now,
        });
        t.set(db.collection("treasury_audit_logs").doc(), {
          action: "tx_rejected",
          target_id: txId,
          receipt_no: tx.receipt_no,
          amount,
          summary: `অপেক্ষমাণ ভাউচার ${tx.receipt_no} (${formatBdt(amount)}) প্রত্যাহার/বাতিল — কারণ: ${cleanReason}`,
          actor_id: session.userId,
          actor_name: session.profile.full_name,
          actor_role: getRoleLabelBn(session.profile.role),
          created_at: now,
        } satisfies Omit<TreasuryAuditLog, "id">);
        revReceiptNo = tx.receipt_no;
        return;
      }

      // Compute exact inverse wallet balance delta & create permanent Reversal Entry
      const srcRef = db.collection("treasury_accounts").doc(tx.account_id);
      const srcSnap = await t.get(srcRef);
      if (!srcSnap.exists) throw new Error("মূল ওয়ালেট খুঁজে পাওয়া যায়নি।");
      const srcAcct = srcSnap.data() as Omit<TreasuryAccount, "id">;
      const srcBal = Number(srcAcct.current_balance ?? 0);

      let revType: TreasuryTransactionType = "expense";
      let revAccountId = tx.account_id;
      let revAccountName = srcAcct.name;
      let revTargetId: string | null = null;
      let revTargetName: string | null = null;

      if (tx.type === "income") {
        if (srcBal < amount) {
          throw new Error(
            `"${srcAcct.name}" ওয়ালেটে পর্যাপ্ত ব্যালেন্স (${formatBdt(
              srcBal
            )}) না থাকায় ${formatBdt(amount)} আয় রিভার্স করা যাচ্ছে না।`
          );
        }
        revType = "expense";
        t.update(srcRef, { current_balance: srcBal - amount, updated_at: now });
      } else if (tx.type === "expense") {
        revType = "income";
        t.update(srcRef, { current_balance: srcBal + amount, updated_at: now });
      } else if (tx.type === "transfer" && tx.target_account_id) {
        const dstRef = db
          .collection("treasury_accounts")
          .doc(tx.target_account_id);
        const dstSnap = await t.get(dstRef);
        if (!dstSnap.exists) throw new Error("গন্তব্য ওয়ালেট খুঁজে পাওয়া যায়নি।");
        const dstAcct = dstSnap.data() as Omit<TreasuryAccount, "id">;
        const dstBal = Number(dstAcct.current_balance ?? 0);
        if (dstBal < amount) {
          throw new Error(
            `গন্তব্য ওয়ালেট "${dstAcct.name}"-এ পর্যাপ্ত ব্যালেন্স না থাকায় ট্রান্সফার রিভার্স করা যাচ্ছে না।`
          );
        }
        revType = "transfer";
        revAccountId = tx.target_account_id;
        revAccountName = dstAcct.name;
        revTargetId = tx.account_id;
        revTargetName = srcAcct.name;
        t.update(srcRef, { current_balance: srcBal + amount, updated_at: now });
        t.update(dstRef, { current_balance: dstBal - amount, updated_at: now });
      }

      const seq = Number(settings.next_receipt_seq ?? 1);
      const yr2 = todayIso.slice(2, 4);
      revReceiptNo = `NCP-TR-${yr2}${String(seq).padStart(4, "0")}`;

      t.set(
        settingsRef,
        { next_receipt_seq: seq + 1, updated_at: now },
        { merge: true }
      );

      // Preserve original document intact & link cross-reference to Reversal Entry
      t.update(txRef, {
        is_reversed: true,
        reversed_by_tx_id: revRef.id,
        reversed_by_receipt_no: revReceiptNo,
        reversal_reason: cleanReason,
        reversed_at: now,
        reversed_by_name: session.profile.full_name,
        updated_at: now,
      });

      // Create brand-new permanent contra Reversal Entry in treasury_transactions
      const revData: Omit<TreasuryTransaction, "id"> = {
        receipt_no: revReceiptNo,
        type: revType,
        status: "posted",
        amount,
        category: "reversal_adjustment",
        title: `[রিভার্সাল] ${tx.receipt_no} — ${tx.title}`,
        notes: `কারণ: ${cleanReason}`,
        account_id: revAccountId,
        account_name: revAccountName,
        target_account_id: revTargetId,
        target_account_name: revTargetName,
        party_name: tx.party_name ?? null,
        party_mobile: tx.party_mobile ?? null,
        party_role: tx.party_role ?? null,
        linked_person_type: tx.linked_person_type ?? null,
        linked_person_id: tx.linked_person_id ?? null,
        ward: tx.ward ?? null,
        billing_month: null,
        program_tag: tx.program_tag ?? null,
        payment_ref: tx.receipt_no,
        attachment_url: null,
        transaction_date: todayIso,
        month_key: revMonthKey,
        is_reversal: true,
        reversal_of_tx_id: txId,
        reversal_of_receipt_no: tx.receipt_no,
        reversal_of_type: tx.type,
        reversal_reason: cleanReason,
        reversed_at: now,
        reversed_by_name: session.profile.full_name,
        void_reason: null,
        voided_at: null,
        voided_by_name: null,
        created_by_id: session.userId,
        created_by_name: session.profile.full_name,
        created_by_role: session.profile.role,
        approved_by_id: session.userId,
        approved_by_name: session.profile.full_name,
        approved_at: now,
        created_at: now,
        updated_at: now,
      };
      t.set(revRef, revData);

      t.set(db.collection("treasury_audit_logs").doc(), {
        action: "tx_reversed",
        target_id: revRef.id,
        receipt_no: revReceiptNo,
        amount,
        summary: `মূল এন্ট্রি ${tx.receipt_no} (${formatBdt(
          amount
        )}) ডিলিট না করে নতুন রিভার্সাল এন্ট্রি ${revReceiptNo} তৈরি করা হয়েছে — কারণ: ${cleanReason}`,
        actor_id: session.userId,
        actor_name: session.profile.full_name,
        actor_role: getRoleLabelBn(session.profile.role),
        created_at: now,
      } satisfies Omit<TreasuryAuditLog, "id">);
    });

    revalidateTreasuryPaths();
    return {
      success: true,
      id: revRef.id,
      receiptNo: revReceiptNo,
      message:
        revReceiptNo === originalReceiptNo
          ? `অপেক্ষমাণ ভাউচার ${originalReceiptNo} প্রত্যাহার করা হয়েছে।`
          : `মূল এন্ট্রি ${originalReceiptNo} অপরিবর্তিত রেখে নতুন রিভার্সাল এন্ট্রি ${revReceiptNo} তৈরি ও ব্যালেন্স সমন্বয় করা হয়েছে।`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "রিভার্সাল করা যায়নি।",
    };
  }
}

export const voidTreasuryTransactionAction = reverseTreasuryTransactionAction;

export async function upsertTreasuryAccountAction(payload: {
  id?: string;
  name: string;
  account_type: TreasuryAccountType;
  holder_label?: string;
  account_number_masked?: string;
  opening_balance?: number;
  is_active: boolean;
}): Promise<TreasuryActionResult> {
  const auth = await requireTreasurerWrite();
  if (!auth.ok) return auth.error;
  const session = auth.session;
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const name = payload.name.trim();
  if (!name) return { success: false, message: "ওয়ালেটের নাম লিখুন।" };

  const now = new Date().toISOString();
  try {
    if (payload.id) {
      const ref = db.collection("treasury_accounts").doc(payload.id);
      const snap = await ref.get();
      if (!snap.exists) {
        return { success: false, message: "ওয়ালেট খুঁজে পাওয়া যায়নি।" };
      }
      await ref.update({
        name,
        account_type: payload.account_type,
        holder_label: payload.holder_label?.trim() || null,
        account_number_masked: payload.account_number_masked?.trim() || null,
        is_active: payload.is_active,
        updated_at: now,
      });
    } else {
      const opening = Math.max(0, Math.round(Number(payload.opening_balance ?? 0)));
      const allSnap = await db.collection("treasury_accounts").get();
      await db.collection("treasury_accounts").add({
        name,
        account_type: payload.account_type,
        holder_label: payload.holder_label?.trim() || null,
        account_number_masked: payload.account_number_masked?.trim() || null,
        current_balance: opening,
        opening_balance: opening,
        is_active: payload.is_active,
        display_order: allSnap.size + 1,
        created_at: now,
        updated_at: now,
      });
    }

    await db.collection("treasury_audit_logs").add({
      action: "account_saved",
      target_id: payload.id ?? null,
      receipt_no: null,
      amount: null,
      summary: `ওয়ালেট ${payload.id ? "আপডেট" : "তৈরি"}: ${name}`,
      actor_id: session.userId,
      actor_name: session.profile.full_name,
      actor_role: getRoleLabelBn(session.profile.role),
      created_at: now,
    } satisfies Omit<TreasuryAuditLog, "id">);

    revalidateTreasuryPaths();
    return { success: true, message: `"${name}" ওয়ালেট সংরক্ষিত হয়েছে।` };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "ওয়ালেট সংরক্ষণ ব্যর্থ।",
    };
  }
}

export async function updateTreasurySettingsAction(payload: {
  expense_approval_threshold: number;
  require_voucher_above: number;
  default_monthly_dues: number;
}): Promise<TreasuryActionResult> {
  const auth = await requireTreasurerWrite();
  if (!auth.ok) return auth.error;
  const session = auth.session;
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const threshold = Math.max(0, Math.round(Number(payload.expense_approval_threshold)));
  const voucherAbove = Math.max(0, Math.round(Number(payload.require_voucher_above)));
  const dues = Math.max(0, Math.round(Number(payload.default_monthly_dues)));
  const now = new Date().toISOString();

  await db
    .collection("treasury_settings")
    .doc("config")
    .set(
      {
        expense_approval_threshold: threshold,
        require_voucher_above: voucherAbove,
        default_monthly_dues: dues,
        updated_at: now,
        updated_by: session.profile.full_name,
      },
      { merge: true }
    );

  await db.collection("treasury_audit_logs").add({
    action: "settings_updated",
    target_id: "config",
    receipt_no: null,
    amount: threshold,
    summary: `আর্থিক নীতিমালা আপডেট: ব্যয় অনুমোদন সীমা ${formatBdt(
      threshold
    )}, ডিফল্ট চাঁদা ${formatBdt(dues)}`,
    actor_id: session.userId,
    actor_name: session.profile.full_name,
    actor_role: getRoleLabelBn(session.profile.role),
    created_at: now,
  } satisfies Omit<TreasuryAuditLog, "id">);

  revalidateTreasuryPaths();
  return { success: true, message: "কোষাধ্যক্ষ নীতিমালা সফলভাবে আপডেট হয়েছে।" };
}

export async function toggleTreasuryMonthLockAction(
  monthKey: string,
  lock: boolean
): Promise<TreasuryActionResult> {
  const auth = await requireTreasurerWrite();
  if (!auth.ok) return auth.error;
  const session = auth.session;
  if (!/^\d{4}-\d{2}$/.test(monthKey)) {
    return { success: false, message: "সঠিক মাস নির্বাচন করুন।" };
  }
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const now = new Date().toISOString();
  const settingsRef = db.collection("treasury_settings").doc("config");

  await db.runTransaction(async (t) => {
    const snap = await t.get(settingsRef);
    const cur = (snap.data() ?? DEFAULT_TREASURY_SETTINGS) as TreasurySettings;
    const set = new Set<string>(cur.locked_months ?? []);
    if (lock) set.add(monthKey);
    else set.delete(monthKey);
    t.set(
      settingsRef,
      {
        locked_months: Array.from(set).sort().reverse(),
        updated_at: now,
        updated_by: session.profile.full_name,
      },
      { merge: true }
    );

    t.set(db.collection("treasury_audit_logs").doc(), {
      action: lock ? "month_locked" : "month_unlocked",
      target_id: monthKey,
      receipt_no: null,
      amount: null,
      summary: `${monthKey} মাসের হিসাব ${lock ? "অডিট লক করা" : "আনলক করা"} হয়েছে`,
      actor_id: session.userId,
      actor_name: session.profile.full_name,
      actor_role: getRoleLabelBn(session.profile.role),
      created_at: now,
    } satisfies Omit<TreasuryAuditLog, "id">);
  });

  revalidateTreasuryPaths();
  return {
    success: true,
    message: lock
      ? `${monthKey} মাসের হিসাব অডিট লক করা হয়েছে।`
      : `${monthKey} মাসের হিসাব আনলক করা হয়েছে।`,
  };
}
