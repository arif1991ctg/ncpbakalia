import React, { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { requirePermission } from "@/lib/data/admin-auth";
import { getTreasuryTransactionById } from "@/lib/data/treasury-queries";
import {
  bdtToWordsBn,
  formatBdt,
  formatMonthKeyBn,
  getTreasuryCategoryLabelBn,
  getTreasuryWardLabelBn,
  TREASURY_STATUS_META,
  TREASURY_TYPE_META,
} from "@/lib/treasury/constants";
import { absoluteUrl } from "@/lib/seo/site";
import { formatBengaliDate } from "@/lib/utils/bengali";
import { VoterPrintToolbar } from "@/components/admin/VoterPrintToolbar";

export const metadata: Metadata = {
  title: "ডিজিটাল মানি রসিদ ও ভাউচার",
  robots: { index: false, follow: false },
};

async function PrintableTreasuryReceiptContent({
  paramsPromise,
  searchParamsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
  searchParamsPromise: Promise<{ autoprint?: string }>;
}) {
  await connection();
  await requirePermission("treasury");
  const [{ id }, sp] = await Promise.all([paramsPromise, searchParamsPromise]);
  const autoPrint = sp?.autoprint === "1";

  const tx = await getTreasuryTransactionById(id);
  if (!tx) notFound();

  const verifyUrl = absoluteUrl(`/verify/${encodeURIComponent(tx.receipt_no)}`);
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 180,
    margin: 1,
    color: { dark: "#004D38", light: "#FFFFFF" },
  });

  const typeMeta = TREASURY_TYPE_META[tx.type];
  const statusMeta = TREASURY_STATUS_META[tx.status];
  const isVoided = tx.status === "voided" || tx.status === "rejected";

  return (
    <div className="min-h-screen bg-slate-100 pb-10 print:min-h-0 print:bg-white print:pb-0">
      <VoterPrintToolbar
        title={`${typeMeta.labelBn} রসিদ — ${tx.receipt_no}`}
        countLabel={`${formatBdt(tx.amount)} • ${getTreasuryCategoryLabelBn(tx.category)}`}
        autoPrint={autoPrint}
      />

      <article className="relative mx-auto my-6 max-w-[195mm] overflow-hidden border border-slate-300 bg-white p-6 shadow-md sm:p-9 print:my-0 print:max-w-none print:border-0 print:p-4 print:shadow-none">
        {isVoided && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <span className="-rotate-12 rounded-xl border-4 border-red-600/30 px-6 py-2 text-4xl font-black tracking-widest text-red-600/20 uppercase">
              {tx.status === "voided" ? "VOID / বাতিল" : "REJECTED"}
            </span>
          </div>
        )}

        <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#006A4E] pb-4">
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
                <p className="mt-0.5 text-[11px] font-bold text-amber-800">
                  কোষাধ্যক্ষ দপ্তর —{" "}
                  {tx.is_reversal
                    ? "রিভার্সাল সমন্বয় ভাউচার (Reversal Entry)"
                    : tx.type === "income"
                      ? "আর্থিক গ্রহণ রসিদ (Money Receipt)"
                      : tx.type === "expense"
                        ? "ব্যয় ভাউচার (Payment Voucher)"
                        : "অভ্যন্তরীণ তহবিল স্থানান্তর স্লিপ"}
                </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-slate-300 bg-[#F8FBFA] px-3.5 py-2 text-right">
              <div className="text-[10px] font-bold text-slate-500 uppercase">
                রসিদ / ভাউচার নং
              </div>
              <div className="font-mono text-sm font-black text-[#004D38]">
                {tx.receipt_no}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-slate-600">
                তারিখ: {formatBengaliDate(tx.transaction_date)}
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt="QR যাচাই"
              className="h-16 w-16 shrink-0 rounded-lg border border-slate-200 p-0.5"
            />
          </div>
        </header>

        {/* Highlighted Amount Box */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
          <div>
            <div className="text-[11px] font-bold text-[#004D38]">
              পরিমাণ (অংকে ও কথায়)
            </div>
            <div className="mt-0.5 text-2xl font-black text-[#004D38] tabular-nums">
              {formatBdt(tx.amount)}
            </div>
            <div className="text-xs font-bold text-slate-700">
              কথায়: {bdtToWordsBn(tx.amount)}
            </div>
          </div>
          <div className="text-right">
            <span
              className={`inline-block rounded-full border px-3 py-1 text-xs font-extrabold ${statusMeta.cls}`}
            >
              {statusMeta.labelBn}
            </span>
            <div className="mt-1 text-[10px] text-slate-500">
              অনলাইন যাচাই: <span className="font-mono">{tx.receipt_no}</span>
            </div>
          </div>
        </div>

        {/* Structured Details Table */}
        <div className="mt-5 overflow-hidden rounded-xl border border-slate-300">
          <table className="w-full border-collapse text-xs sm:text-sm">
            <tbody className="divide-y divide-slate-200">
              <tr>
                <th className="w-40 bg-[#F4F8F6] px-4 py-2.5 text-left font-bold text-[#004D38]">
                  লেনদেনের ধরন ও খাত
                </th>
                <td className="px-4 py-2.5 font-bold text-[#0D1B16]">
                  {typeMeta.labelBn} • {getTreasuryCategoryLabelBn(tx.category)}
                  {tx.billing_month && (
                    <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900">
                      মাস: {formatMonthKeyBn(tx.billing_month)}
                    </span>
                  )}
                </td>
              </tr>
              <tr>
                <th className="bg-[#F4F8F6] px-4 py-2.5 text-left font-bold text-[#004D38]">
                  বিবরণ / উদ্দেশ্য
                </th>
                <td className="px-4 py-2.5 font-semibold text-slate-800">
                  {tx.title}
                </td>
              </tr>
              <tr>
                <th className="bg-[#F4F8F6] px-4 py-2.5 text-left font-bold text-[#004D38]">
                  {tx.type === "income"
                    ? "প্রদানকারী (দাতা/সদস্য)"
                    : tx.type === "expense"
                      ? "প্রাপক / প্রতিষ্ঠান"
                      : "ট্রান্সফার বিবরণ"}
                </th>
                <td className="px-4 py-2.5 font-bold text-slate-800">
                  {tx.type === "transfer"
                    ? `${tx.account_name} → ${tx.target_account_name ?? "—"}`
                    : tx.party_name || "সাধারণ / অনির্দিষ্ট"}
                  {tx.party_mobile && (
                    <span className="ml-2 font-mono text-xs font-normal text-slate-600">
                      ({tx.party_mobile})
                    </span>
                  )}
                </td>
              </tr>
              <tr>
                <th className="bg-[#F4F8F6] px-4 py-2.5 text-left font-bold text-[#004D38]">
                  ওয়ালেট ও রেফারেন্স
                </th>
                <td className="px-4 py-2.5 text-slate-800">
                  <strong>{tx.account_name}</strong>
                  {tx.target_account_name ? ` → ${tx.target_account_name}` : ""}
                  {tx.payment_ref && (
                    <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 font-mono text-xs">
                      Ref/TrxID: {tx.payment_ref}
                    </span>
                  )}
                </td>
              </tr>
              <tr>
                <th className="bg-[#F4F8F6] px-4 py-2.5 text-left font-bold text-[#004D38]">
                  ইউনিট / ওয়ার্ড
                </th>
                <td className="px-4 py-2.5 text-slate-800">
                  {getTreasuryWardLabelBn(tx.ward)}
                  {tx.program_tag ? ` • কর্মসূচি: ${tx.program_tag}` : ""}
                </td>
              </tr>
              {tx.notes && (
                <tr>
                  <th className="bg-[#F4F8F6] px-4 py-2.5 text-left font-bold text-[#004D38]">
                    অতিরিক্ত নোট
                  </th>
                  <td className="whitespace-pre-line px-4 py-2.5 text-slate-700">
                    {tx.notes}
                  </td>
                </tr>
              )}
              {(isVoided || tx.is_reversed || tx.is_reversal) && (tx.reversal_reason || tx.void_reason) && (
                <tr className="bg-amber-50">
                  <th className="px-4 py-2.5 text-left font-bold text-amber-900">
                    {tx.is_reversed
                      ? `রিভার্সাল সূত্র (${tx.reversed_by_receipt_no ?? ""})`
                      : tx.is_reversal
                        ? `মূল এন্ট্রি (${tx.reversal_of_receipt_no ?? ""})`
                        : "বাতিলের কারণ"}
                  </th>
                  <td className="px-4 py-2.5 font-bold text-amber-950">
                    {tx.reversal_reason || tx.void_reason} (
                    {tx.reversed_by_name || tx.voided_by_name || tx.created_by_name})
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-200 pt-8 text-center text-xs font-bold text-slate-700">
          <div>
            <div className="mb-1 border-b border-slate-400 pb-6" />
            <div>দাতা / প্রাপকের স্বাক্ষর</div>
          </div>
          <div>
            <div className="mb-1 border-b border-slate-400 pb-6 text-[11px] font-semibold text-slate-500">
              {tx.created_by_name}
            </div>
            <div>কোষাধ্যক্ষ / এন্ট্রিকারী</div>
          </div>
          <div>
            <div className="mb-1 border-b border-slate-400 pb-6 text-[11px] font-semibold text-slate-500">
              {tx.approved_by_name || "—"}
            </div>
            <div>অনুমোদনকারী (সুপার এডমিন)</div>
          </div>
        </footer>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[10px] text-slate-500">
          <span>QR কোড স্ক্যান করে বা /verify পোর্টালে রসিদ নম্বর দিয়ে সত্যতা যাচাই করুন।</span>
          <span>প্রিন্ট: {formatBengaliDate(new Date().toISOString(), { includeTime: true })}</span>
        </div>
      </article>
    </div>
  );
}

export default function PrintableTreasuryReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ autoprint?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-10 text-center text-sm font-semibold text-slate-600">
          ডিজিটাল রসিদ তৈরি হচ্ছে...
        </div>
      }
    >
      <PrintableTreasuryReceiptContent
        paramsPromise={params}
        searchParamsPromise={searchParams}
      />
    </Suspense>
  );
}
