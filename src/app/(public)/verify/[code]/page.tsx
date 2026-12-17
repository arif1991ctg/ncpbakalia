import React, { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  BadgeCheck,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Fingerprint,
  Home,
  MapPin,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  UserRoundCheck,
  XCircle,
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
    title: cleanCode ? `কার্ড যাচাই: ${cleanCode}` : "কার্ড যাচাই",
    description:
      "জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটির ডিজিটাল আইডি কার্ড ও ভিজিটিং কার্ডের তাৎক্ষণিক অনলাইন সত্যতা যাচাই।",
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

function VerificationResult({
  isConfigured,
  result,
}: {
  isConfigured: boolean;
  result: CardVerificationResult;
}) {
  if (!isConfigured) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-amber-300 bg-amber-50 p-6 text-center shadow-lg">
        <ShieldAlert className="mx-auto h-12 w-12 text-amber-600" />
        <h2 className="mt-3 text-lg font-extrabold text-amber-950">
          যাচাই সার্ভার সাময়িকভাবে অনুপলব্ধ
        </h2>
        <p className="mt-1.5 text-sm text-amber-800">{result.statusMessageBn}</p>
        <Link
          href="/verify"
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-[#004D38] px-5 py-2.5 text-sm font-bold text-white"
        >
          <QrCode className="h-4 w-4" />
          <span>যাচাই পোর্টালে ফিরুন</span>
        </Link>
      </div>
    );
  }

  const isVerified =
    result.state === "verified_member" || result.state === "verified_leader";
  const isPending = result.state === "pending_member";
  const isRevoked = result.state === "revoked";

  if (isVerified) {
    const verifyStamp = formatBengaliDate(result.verifiedAt, { includeTime: true });
    const issuedStamp = result.issuedAt ? formatBengaliDate(result.issuedAt) : null;

    return (
      <article className="mx-auto max-w-xl overflow-hidden rounded-3xl border-2 border-emerald-500/40 bg-white shadow-2xl shadow-emerald-950/10">
        {/* Bold Instant Mobile Green Tick Banner */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#003D2B] via-[#059669] to-[#047857] px-5 py-5 text-center text-white sm:px-7">
          <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white text-emerald-600 shadow-lg ring-8 ring-white/20">
            <CheckCircle2 className="h-10 w-10 stroke-[2.5]" />
          </div>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold tracking-wider uppercase backdrop-blur-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-[#FDE047]" />
            <span>OFFICIAL DIGITAL VERIFICATION • VERIFIED ✓</span>
          </div>
          <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-[26px]">
            বৈধ ও যাচাইকৃত পরিচয়পত্র
          </h1>
          <p className="mt-1 text-xs font-medium text-emerald-100">
            জাতীয় নাগরিক পার্টি (এনসিপি) • বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর
          </p>
        </div>

        {/* Large Centered Portrait + Verified Seal */}
        <div className="relative px-5 pt-6 pb-6 sm:px-8">
          <div className="flex flex-col items-center text-center">
            <div className="relative">
              <div className="h-32 w-32 overflow-hidden rounded-3xl border-4 border-emerald-100 bg-emerald-50 shadow-xl sm:h-36 sm:w-36">
                {result.photoUrl ? (
                  <Image
                    src={result.photoUrl}
                    alt={result.fullName ?? "Verified member portrait"}
                    width={160}
                    height={160}
                    unoptimized
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#004D38] text-3xl font-black text-white">
                    {getInitials(result.fullName)}
                  </div>
                )}
              </div>
              <span
                title="Verified Member Badge"
                className="absolute -right-2 -bottom-2 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg ring-4 ring-white"
              >
                <BadgeCheck className="h-6 w-6" />
              </span>
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-extrabold text-emerald-800">
              <UserRoundCheck className="h-3.5 w-3.5" />
              <span>
                {result.state === "verified_leader"
                  ? "কমিটি নেতৃত্ব • VERIFIED LEADER"
                  : "অনুমোদিত সদস্য • VERIFIED MEMBER"}
              </span>
            </div>

            <h2 className="mt-2.5 text-2xl font-black text-[#003D2B] sm:text-3xl">
              {result.fullName}
            </h2>

            {result.designation && (
              <p className="mt-1 text-base font-bold text-[#005B3F] sm:text-lg">
                {result.designation}
              </p>
            )}

            {result.unitLabel && (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#F1F8F5] px-3.5 py-1 text-xs font-bold text-[#004D38]">
                <MapPin className="h-3.5 w-3.5 text-[#D8232A]" />
                <span>{result.unitLabel}</span>
              </span>
            )}
          </div>

          {/* Crisp Verification Metadata Grid */}
          <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#DBE7E1] bg-[#F7FAF8] p-3.5">
              <p className="text-[11px] font-bold text-slate-500 uppercase">
                কার্ড / সদস্য আইডি (CARD ID)
              </p>
              <p className="mt-1 flex items-center gap-1.5 font-mono text-sm font-black text-[#003D2B]">
                <Fingerprint className="h-4 w-4 shrink-0 text-emerald-600" />
                <span className="break-all">{result.memberId}</span>
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <p className="text-[11px] font-bold text-emerald-700 uppercase">
                বর্তমান অবস্থা (STATUS)
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-black text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>সক্রিয় ও বৈধ (ACTIVE ✓)</span>
              </p>
            </div>

            {issuedStamp && (
              <div className="rounded-2xl border border-[#DBE7E1] bg-[#F7FAF8] p-3.5">
                <p className="text-[11px] font-bold text-slate-500">
                  ইস্যু / হালনাগাদ তারিখ
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <CalendarCheck className="h-3.5 w-3.5 shrink-0 text-[#005B3F]" />
                  <span>{issuedStamp}</span>
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-[#DBE7E1] bg-[#F7FAF8] p-3.5">
              <p className="text-[11px] font-bold text-slate-500">
                লাইভ যাচাই সময়
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#005B3F]" />
                <span>{verifyStamp}</span>
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-emerald-200/80 bg-[#F2FBF7] px-4 py-3 text-xs leading-relaxed text-emerald-950">
            <p className="font-bold">{result.statusMessageBn}</p>
            <p className="mt-1 text-[11px] text-emerald-800/90">
              গোপনীয়তা নীতি অনুযায়ী মোবাইল নম্বর, বাসার ঠিকানা এবং এনআইডি তথ্য পাবলিক যাচাইয়ে প্রদর্শিত হয় না।
            </p>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Link
              href="/verify"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#004D38] px-5 py-3 text-xs font-extrabold text-white shadow-md transition hover:bg-[#003A2A] sm:text-sm"
            >
              <QrCode className="h-4 w-4" />
              <span>আরেকটি কার্ড যাচাই করুন</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#DBE7E1] bg-white px-5 py-3 text-xs font-bold text-[#004D38] transition hover:bg-[#F4F8F6] sm:text-sm"
            >
              <Home className="h-4 w-4" />
              <span>হোমপেজ</span>
            </Link>
          </div>
        </div>
      </article>
    );
  }

  if (isPending) {
    return (
      <article className="mx-auto max-w-xl overflow-hidden rounded-3xl border-2 border-amber-400 bg-white shadow-xl">
        <div className="bg-gradient-to-r from-amber-600 to-amber-500 px-5 py-5 text-center text-white sm:px-7">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white text-amber-600 shadow-md ring-8 ring-white/20">
            <Clock className="h-8 w-8 stroke-[2.5]" />
          </div>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold tracking-wider uppercase">
            <span>PENDING REVIEW • এখনো অনুমোদিত নয়</span>
          </div>
          <h1 className="mt-2 text-xl font-black sm:text-2xl">
            আবেদন যাচাই-বাছাই চলমান
          </h1>
          <p className="mt-1 text-xs text-amber-100">
            জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি
          </p>
        </div>

        <div className="space-y-4 p-5 sm:p-7">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-center">
            <p className="text-xs font-bold text-amber-800">আবেদনকারী (Applicant)</p>
            <p className="mt-1 text-xl font-black text-slate-900">{result.fullName}</p>
            <p className="mt-0.5 text-sm font-semibold text-amber-900">
              {result.unitLabel} • {result.designation}
            </p>
            <p className="mt-2 inline-block rounded-lg bg-white px-3 py-1 font-mono text-xs font-bold text-slate-800 ring-1 ring-amber-200">
              {result.memberId}
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium leading-relaxed text-amber-950">
            {result.statusMessageBn} চূড়ান্ত অনুমোদন না হওয়া পর্যন্ত এটি বৈধ স্থায়ী সদস্য কার্ড হিসেবে গণ্য হবে না।
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Link
              href={`/join/track?id=${encodeURIComponent(result.memberId)}`}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#004D38] px-5 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-[#003A2A] sm:text-sm"
            >
              <Clock className="h-4 w-4" />
              <span>আবেদন স্ট্যাটাস দেখুন</span>
            </Link>
            <Link
              href="/verify"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#DBE7E1] bg-white px-5 py-3 text-xs font-bold text-[#004D38] hover:bg-[#F4F8F6] sm:text-sm"
            >
              <QrCode className="h-4 w-4" />
              <span>পুনরায় যাচাই</span>
            </Link>
          </div>
        </div>
      </article>
    );
  }

  // REVOKED or NOT FOUND — Unmistakable Red Cross Warning (Mobile-First)
  return (
    <article className="mx-auto max-w-xl overflow-hidden rounded-3xl border-2 border-red-500/70 bg-white shadow-2xl shadow-red-950/10">
      <div className="relative overflow-hidden bg-gradient-to-br from-[#991B1B] via-[#DC2626] to-[#B91C1C] px-5 py-6 text-center text-white sm:px-7">
        <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white text-red-600 shadow-lg ring-8 ring-white/20">
          <XCircle className="h-11 w-11 stroke-[2.5]" />
        </div>
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1 text-[11px] font-extrabold tracking-wider uppercase">
          <ShieldX className="h-3.5 w-3.5 text-red-200" />
          <span>
            {isRevoked
              ? "REVOKED / বাতিলকৃত কার্ড ✗"
              : "NOT FOUND • অবৈধ / অনিবন্ধিত কার্ড ✗"}
          </span>
        </div>
        <h1 className="mt-2.5 text-2xl font-black tracking-tight sm:text-[26px]">
          {isRevoked ? "এই পরিচয়পত্রটি বাতিল করা হয়েছে" : "কার্ডের কোনো রেকর্ড পাওয়া যায়নি"}
        </h1>
        <p className="mt-1 text-xs font-semibold text-red-100">
          VERIFICATION FAILED — DO NOT ACCEPT AS VALID NCP ID
        </p>
      </div>

      <div className="space-y-4 p-5 text-center sm:p-7">
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4">
          <p className="text-[11px] font-bold text-red-600 uppercase">
            পরীক্ষিত কার্ড / আইডি নম্বর
          </p>
          <p className="mt-1 font-mono text-base font-black text-red-900 break-all">
            {result.memberId || "—"}
          </p>
          <p className="mt-2.5 text-sm font-bold text-red-950">{result.statusMessageBn}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-700">
          এনসিপি বাকলিয়া থানা কমিটির সক্রিয় ও বৈধ ডাটাবেজে এই আইডি পাওয়া যায়নি। ভুলবশত হয়ে থাকলে কার্ড নম্বরটি পুনরায় যাচাই করুন অথবা দপ্তর সম্পাদকের সাথে যোগাযোগ করুন।
        </div>

        <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
          <Link
            href="/verify"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#004D38] px-5 py-3 text-xs font-extrabold text-white shadow-md transition hover:bg-[#003A2A] sm:text-sm"
          >
            <QrCode className="h-4 w-4" />
            <span>পুনরায় স্ক্যান / যাচাই করুন</span>
          </Link>
          <Link
            href="/contact"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-red-200 bg-red-50 px-5 py-3 text-xs font-bold text-red-800 transition hover:bg-red-100 sm:text-sm"
          >
            <ShieldAlert className="h-4 w-4" />
            <span>দাপ্তরিক যোগাযোগ</span>
          </Link>
        </div>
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
    <div className="min-h-[75vh] bg-gradient-to-b from-[#F2F7F4] via-white to-[#F7FAF8]">
      {/* Compact Top Institutional Strip so QR Verdict stays above the fold on mobile */}
      <div className="border-b border-emerald-900/20 bg-gradient-to-r from-[#003D2B] via-[#005B3F] to-[#004D38] text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold sm:text-sm">
              এনসিপি বাকলিয়া • স্মার্ট QR কার্ড যাচাই
            </p>
            <p className="truncate text-[10px] font-medium text-emerald-100/90 sm:text-xs">
              জাতীয় নাগরিক পার্টি, বাকলিয়া থানা কমিটি (চট্টগ্রাম মহানগর)
            </p>
          </div>
          <Link
            href="/verify"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-xs transition hover:bg-white/25 sm:text-xs"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>নতুন যাচাই</span>
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-5 sm:px-6 sm:py-9">
        <Suspense
          fallback={
            <div className="mx-auto max-w-xl rounded-3xl border border-[#DBE7E1] bg-white p-10 text-center shadow-lg">
              <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-[#005B3F]/20 border-t-[#005B3F]" />
              <p className="mt-4 text-sm font-extrabold text-[#004D38]">
                ডাটাবেজ থেকে কার্ডের সত্যতা যাচাই করা হচ্ছে...
              </p>
            </div>
          }
        >
          <VerificationContent params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
