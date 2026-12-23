import React, { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  BadgeCheck,
  Check,
  Clock,
  Home,
  Lock,
  QrCode,
  ShieldAlert,
  X,
} from "lucide-react";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import {
  normalizeVerifyCode,
  verifyCardByCode,
  type CardVerificationResult,
} from "@/lib/data/verify-card";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildPageMetadata } from "@/lib/seo/site";
import { formatBengaliDate } from "@/lib/utils/bengali";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const [{ code }, heroImg] = await Promise.all([params, getActiveHeroOgImage()]);
  const cleanCode = normalizeVerifyCode(code);
  return buildPageMetadata({
    title: cleanCode ? `যাচাই: ${cleanCode}` : "কার্ড যাচাই",
    description: "এনসিপি বাকলিয়া থানা কমিটির ডিজিটাল পরিচয়পত্র যাচাই।",
    path: cleanCode ? `/verify/${encodeURIComponent(cleanCode)}` : "/verify",
    image: heroImg,
    noIndex: true,
  });
}

function getInitials(name: string | null): string {
  if (!name) return "NC";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]!.charAt(0)}${parts[parts.length - 1]!.charAt(0)}`;
  }
  return parts[0]?.slice(0, 2) ?? "NC";
}

function CertificateHeader({ accent }: { accent: "green" | "amber" | "red" }) {
  const bar =
    accent === "green"
      ? "from-[#004D38] via-[#006A4E] to-[#004D38]"
      : accent === "amber"
        ? "from-amber-700 via-amber-600 to-amber-700"
        : "from-[#7F1D1D] via-[#B91C1C] to-[#7F1D1D]";

  return (
    <>
      <div className="flex h-1.5 w-full">
        <div className={`flex-1 bg-gradient-to-r ${bar}`} />
        <div className="w-16 bg-[#C81E2B]" />
      </div>
      <div className="flex items-center justify-center gap-2.5 border-b border-double border-slate-300 bg-[#FAFCFB] px-4 py-3 text-center">
        <Image
          src="/images/ncp-logo.png"
          alt="এনসিপি লোগো"
          width={36}
          height={36}
          className="h-9 w-9 shrink-0 rounded-full object-contain ring-1 ring-emerald-900/15"
        />
        <div className="text-left">
          <div className="text-[13px] font-extrabold leading-tight text-[#0B2E22]">
            জাতীয় নাগরিক পার্টি (এনসিপি)
          </div>
          <div className="text-[11px] font-semibold text-slate-600">
            বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর
          </div>
        </div>
      </div>
    </>
  );
}

function LedgerRow({
  label,
  value,
  mono = false,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  tone?: "default" | "green" | "amber" | "red";
}) {
  const valClass =
    tone === "green"
      ? "font-extrabold text-emerald-800"
      : tone === "amber"
        ? "font-extrabold text-amber-800"
        : tone === "red"
          ? "font-extrabold text-red-700"
          : "font-bold text-[#0D1B16]";

  return (
    <div className="grid grid-cols-[112px_1fr] items-center gap-2 border-b border-slate-200/80 px-4 py-2.5 text-xs last:border-b-0 sm:grid-cols-[128px_1fr] sm:text-[13px]">
      <span className="font-semibold text-slate-500">{label}</span>
      <span
        className={`break-words text-right ${mono ? "font-mono tracking-tight" : ""} ${valClass}`}
      >
        {value}
      </span>
    </div>
  );
}

function VerificationResult({
  isConfigured,
  result,
}: {
  isConfigured: boolean;
  result: CardVerificationResult;
}) {
  if (!isConfigured) {
    return (
      <article className="mx-auto max-w-md overflow-hidden rounded-xl border border-amber-300 bg-white shadow-lg">
        <CertificateHeader accent="amber" />
        <div className="space-y-4 px-5 py-7 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="text-lg font-extrabold text-amber-950">
            সার্ভার সাময়িকভাবে অনুপলব্ধ
          </h1>
          <Link
            href="/verify"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#004D38] px-4 py-2.5 text-sm font-bold text-white"
          >
            <QrCode className="h-4 w-4" />
            <span>পুনরায় চেষ্টা করুন</span>
          </Link>
        </div>
      </article>
    );
  }

  const isVerified =
    result.state === "verified_member" ||
    result.state === "verified_leader" ||
    result.state === "verified_receipt";
  const isReceipt = result.state === "verified_receipt" && result.receiptDetails;
  const isPending = result.state === "pending_member";
  const isRevoked = result.state === "revoked";
  const verifyStamp = formatBengaliDate(result.verifiedAt, { includeTime: true });
  const issuedStamp = result.issuedAt ? formatBengaliDate(result.issuedAt) : null;

  if (isVerified) {
    return (
      <article className="relative mx-auto max-w-md overflow-hidden rounded-xl border border-emerald-800/25 bg-white shadow-xl shadow-emerald-950/10">
        {/* Subtle institutional crest watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.035]"
        >
          <Image
            src="/images/ncp-logo.png"
            alt=""
            width={240}
            height={240}
            className="h-60 w-60 grayscale"
          />
        </div>

        <div className="relative">
          <CertificateHeader accent="green" />

          {/* Official Verdict Stamp */}
          <div className="flex flex-col items-center px-5 pt-5 pb-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-700 text-white shadow-md ring-4 ring-emerald-100">
              <Check className="h-7 w-7 stroke-[3]" />
            </div>
            <h1 className="mt-2.5 text-xl font-black tracking-tight text-[#064E3B] sm:text-2xl">
              {isReceipt ? "যাচাইকৃত আর্থিক রসিদ" : "যাচাইকৃত পরিচয়পত্র"}
            </h1>
            <div className="mt-1 inline-flex items-center gap-1.5 rounded border border-emerald-700/30 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold tracking-widest text-emerald-800 uppercase">
              <BadgeCheck className="h-3.5 w-3.5" />
              <span>VERIFIED • ACTIVE</span>
            </div>
          </div>

          {isReceipt && result.receiptDetails ? (
            <div className="mx-4 mt-1 overflow-hidden rounded-lg border border-slate-200/90 bg-white/90">
              <LedgerRow label="রসিদ নং" value={result.memberId} mono />
              <LedgerRow
                label="পরিমাণ"
                value={result.receiptDetails.amountFormatted}
                mono
                tone="green"
              />
              <LedgerRow
                label="খাত"
                value={result.receiptDetails.categoryLabel}
              />
              {result.receiptDetails.partyName && (
                <LedgerRow
                  label="প্রদানকারী/প্রাপক"
                  value={result.receiptDetails.partyName}
                />
              )}
              <LedgerRow
                label="ওয়ালেট"
                value={result.receiptDetails.accountName}
              />
              <LedgerRow
                label="ইউনিট"
                value={result.receiptDetails.wardLabel}
              />
              <LedgerRow
                label="গ্রহণকারী"
                value={result.receiptDetails.collectorName}
              />
              <LedgerRow
                label="লেনদেন তারিখ"
                value={formatBengaliDate(result.receiptDetails.transactionDate)}
              />
              <LedgerRow label="যাচাইয়ের সময়" value={verifyStamp} />
            </div>
          ) : (
            <>
              {/* Passport-Style Identity Block */}
              <div className="mx-4 flex items-center gap-3.5 rounded-lg border border-slate-200 bg-[#F8FBFA] p-3">
                <div className="h-20 w-[72px] shrink-0 overflow-hidden rounded-md border border-slate-300 bg-white shadow-2xs">
                  {result.photoUrl ? (
                    <Image
                      src={result.photoUrl}
                      alt={result.fullName ?? "Verified portrait"}
                      width={144}
                      height={160}
                      unoptimized
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#004D38] text-xl font-black text-white">
                      {getInitials(result.fullName)}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <h2 className="text-lg font-black leading-snug text-[#0B2E22]">
                    {result.fullName}
                  </h2>
                  {result.designation && (
                    <p className="mt-0.5 text-xs font-bold text-[#006A4E] sm:text-sm">
                      {result.designation}
                    </p>
                  )}
                  {result.unitLabel && (
                    <p className="mt-0.5 text-xs font-medium text-slate-600">
                      {result.unitLabel}
                    </p>
                  )}
                </div>
              </div>

              {/* Official Verification Record Table */}
              <div className="mx-4 mt-3.5 overflow-hidden rounded-lg border border-slate-200/90 bg-white/90">
                <LedgerRow label="আইডি নম্বর" value={result.memberId} mono />
                <LedgerRow
                  label="ধরন"
                  value={
                    result.state === "verified_leader"
                      ? "কমিটি নেতৃত্ব"
                      : "অনুমোদিত সদস্য"
                  }
                />
                <LedgerRow label="অবস্থা" value="বৈধ ও সক্রিয়" tone="green" />
                {issuedStamp && (
                  <LedgerRow label="ইস্যু / হালনাগাদ" value={issuedStamp} />
                )}
                <LedgerRow label="যাচাইয়ের সময়" value={verifyStamp} />
              </div>
            </>
          )}

          {/* Subtle Seal Line */}
          <div className="mt-3 flex items-center justify-center gap-1.5 px-4 text-[10px] font-semibold text-slate-500">
            <Lock className="h-3 w-3 text-emerald-700" />
            <span>অনলাইন ডিজিটাল রেকর্ড • ব্যক্তিগত তথ্য সুরক্ষিত</span>
          </div>

          {/* Clean Action Bar */}
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-200 bg-[#FAFCFB] p-3">
            <Link
              href="/verify"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#004D38] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#003A2A]"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>নতুন যাচাই</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <Home className="h-3.5 w-3.5" />
              <span>হোমপেজ</span>
            </Link>
          </div>
        </div>
      </article>
    );
  }

  if (isPending) {
    return (
      <article className="mx-auto max-w-md overflow-hidden rounded-xl border border-amber-400/70 bg-white shadow-xl shadow-amber-950/10">
        <CertificateHeader accent="amber" />

        <div className="flex flex-col items-center px-5 pt-5 pb-3 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-600 text-white shadow-md ring-4 ring-amber-100">
            <Clock className="h-6 w-6 stroke-[2.5]" />
          </div>
          <h1 className="mt-2.5 text-xl font-black text-amber-900">
            যাচাই-বাছাই চলমান
          </h1>
          <div className="mt-1 rounded border border-amber-500/40 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold tracking-widest text-amber-800 uppercase">
            PENDING • NOT APPROVED
          </div>
        </div>

        <div className="mx-4 mt-2 overflow-hidden rounded-lg border border-amber-200 bg-white">
          <LedgerRow label="নাম" value={result.fullName || "—"} />
          <LedgerRow label="আইডি নম্বর" value={result.memberId} mono />
          <LedgerRow label="ইউনিট" value={result.unitLabel || "—"} />
          <LedgerRow label="অবস্থা" value="অপেক্ষমাণ" tone="amber" />
          <LedgerRow label="যাচাইয়ের সময়" value={verifyStamp} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-200 bg-[#FAFCFB] p-3">
          <Link
            href={`/join/track?id=${encodeURIComponent(result.memberId)}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#004D38] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#003A2A]"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>স্ট্যাটাস দেখুন</span>
          </Link>
          <Link
            href="/verify"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>নতুন যাচাই</span>
          </Link>
        </div>
      </article>
    );
  }

  return (
    <article className="mx-auto max-w-md overflow-hidden rounded-xl border border-red-400/80 bg-white shadow-xl shadow-red-950/10">
      <CertificateHeader accent="red" />

      <div className="flex flex-col items-center px-5 pt-5 pb-3 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600 text-white shadow-md ring-4 ring-red-100">
          <X className="h-7 w-7 stroke-[3]" />
        </div>
        <h1 className="mt-2.5 text-xl font-black text-red-800">
          {isRevoked ? "বাতিলকৃত পরিচয়পত্র" : "অবৈধ / রেকর্ড পাওয়া যায়নি"}
        </h1>
        <div className="mt-1 rounded border border-red-500/40 bg-red-50 px-2.5 py-0.5 text-[10px] font-extrabold tracking-widest text-red-700 uppercase">
          {isRevoked ? "REVOKED" : "INVALID • NOT FOUND"}
        </div>
      </div>

      <div className="mx-4 mt-2 overflow-hidden rounded-lg border border-red-200 bg-white">
        <LedgerRow label="পরীক্ষিত আইডি" value={result.memberId || "—"} mono tone="red" />
        <LedgerRow
          label="অবস্থা"
          value={isRevoked ? "বাতিল / নিষ্ক্রিয়" : "ডাটাবেজে নেই"}
          tone="red"
        />
        <LedgerRow label="যাচাইয়ের সময়" value={verifyStamp} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-200 bg-[#FAFCFB] p-3">
        <Link
          href="/verify"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#004D38] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#003A2A]"
        >
          <QrCode className="h-3.5 w-3.5" />
          <span>পুনরায় যাচাই</span>
        </Link>
        <Link
          href="/contact"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-800 transition hover:bg-red-100"
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>যোগাযোগ</span>
        </Link>
      </div>
    </article>
  );
}

async function VerificationContent({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  await connection();
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const cleanCode = normalizeVerifyCode(code);
  const { isConfigured, result } = await verifyCardByCode(code, sp?.ref);

  return (
    <>
      <PageViewTracker
        pagePath={`/verify/${encodeURIComponent(cleanCode || "check")}`}
        pageTitle={`কার্ড যাচাই: ${cleanCode}`}
      />
      <VerificationResult isConfigured={isConfigured} result={result} />
    </>
  );
}

export default function VerifyCodePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  return (
    <div className="min-h-[75vh] bg-[#EEF3F0] px-3.5 py-5 sm:px-6 sm:py-10">
      <Suspense
        fallback={
          <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-10 text-center shadow-lg">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#005B3F]/20 border-t-[#005B3F]" />
            <p className="mt-3 text-xs font-bold text-[#004D38]">
              যাচাই করা হচ্ছে...
            </p>
          </div>
        }
      >
        <VerificationContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
