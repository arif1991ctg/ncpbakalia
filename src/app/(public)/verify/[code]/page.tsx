import React, { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Clock,
  MapPin,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  User,
} from "lucide-react";
import { verifyCardByCode, normalizeVerifyCode } from "@/lib/data/verify-card";
import { formatBengaliDate } from "@/lib/utils/bengali";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";
import { PageBanner } from "@/components/layout/PageBanner";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { SectionSkeleton, SetupRequiredBanner } from "@/components/ui/StateBlocks";
import { buildPageMetadata } from "@/lib/seo/site";
import { getActiveHeroOgImage } from "@/lib/seo/media";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const normalized = normalizeVerifyCode(code);
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: `কার্ড যাচাই — ${normalized}`,
    description: `জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা কমিটির ডিজিটাল পরিচয়পত্র যাচাই ফলাফল (${normalized})।`,
    path: `/verify/${encodeURIComponent(normalized)}`,
    image: heroImg,
    noIndex: true, // Keep individual verification certificates out of search engine index
  });
}

async function VerificationResult({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  await connection();
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const { isConfigured, result } = await verifyCardByCode(code, sp.ref);

  if (!isConfigured) {
    return <SetupRequiredBanner context="ডিজিটাল কার্ড যাচাই" />;
  }

  const verifiedAtBn = formatBengaliDate(result.verifiedAt, {
    includeWeekday: true,
    includeTime: true,
  });

  const isVerified = result.isValid;
  const isPending = result.state === "pending_member";

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageViewTracker
        pagePath={`/verify/${encodeURIComponent(result.memberId)}`}
        pageTitle={`কার্ড যাচাই — ${result.memberId}`}
      />

      <div className="overflow-hidden rounded-3xl border border-[#DBE7E1] bg-white shadow-lg">
        {/* Status Header Banner */}
        <div
          className={`px-5 py-5 text-white sm:px-7 ${
            isVerified
              ? "bg-gradient-to-r from-[#003325] via-[#005941] to-[#006A4E]"
              : isPending
                ? "bg-gradient-to-r from-amber-700 to-amber-600"
                : "bg-gradient-to-r from-[#991B1B] to-[#C81E2B]"
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs">
              {isVerified ? (
                <BadgeCheck className="h-7 w-7 text-amber-300" />
              ) : isPending ? (
                <Clock className="h-7 w-7 text-amber-100" />
              ) : (
                <AlertTriangle className="h-7 w-7 text-red-100" />
              )}
            </div>
            <div>
              <div className="text-[11px] font-bold tracking-wider uppercase opacity-90">
                {isVerified
                  ? result.state === "verified_leader"
                    ? "VERIFIED LEADER • বৈধ কমিটি নেতৃত্ব"
                    : "VERIFIED MEMBER • বৈধ সদস্য"
                  : isPending
                    ? "PENDING VERIFICATION • অনুমোদন বাকি"
                    : "INVALID / REVOKED • অবৈধ বা বাতিলকৃত"}
              </div>
              <h2 className="text-lg font-extrabold sm:text-xl">
                {isVerified
                  ? "ডিজিটাল পরিচয়পত্র যাচাইকৃত"
                  : isPending
                    ? "আবেদনটি এখনো অপেক্ষমাণ"
                    : "সতর্কতা: পরিচয়পত্রটি বৈধ নয়"}
              </h2>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-5 p-5 sm:p-7">
          <div
            className={`rounded-2xl border p-3.5 text-xs font-bold leading-relaxed sm:text-sm ${
              isVerified
                ? "border-emerald-200 bg-emerald-50 text-[#003B2A]"
                : isPending
                  ? "border-amber-200 bg-amber-50 text-amber-950"
                  : "border-red-200 bg-red-50 text-red-900"
            }`}
          >
            {result.statusMessageBn}
          </div>

          {/* Identity Block (Verified or Pending only — never for revoked/unknown) */}
          {(isVerified || isPending) && result.fullName && (
            <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#DBE7E1] bg-[#FAFDFB] p-4 text-center sm:flex-row sm:text-left">
              {isVerified && (
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-[#006A4E]/30 bg-[#EAF2EE] shadow-sm">
                  {result.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={optimizeCloudinaryUrl(result.photoUrl, 360)}
                      alt={result.fullName}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#006A4E]">
                      <User className="h-10 w-10" />
                    </div>
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="inline-flex items-center gap-1 rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#004D38]">
                  {result.memberId}
                </div>
                <h3 className="text-xl font-extrabold text-[#0D1B16]">
                  {result.fullName}
                </h3>
                {result.designation && (
                  <div className="text-sm font-bold text-[#E63946]">
                    {result.designation}
                  </div>
                )}
                {result.unitLabel && (
                  <div className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                    <MapPin className="h-3.5 w-3.5 text-[#006A4E]" />
                    <span>{result.unitLabel}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Meta Timestamp Strip */}
          <div className="space-y-2 rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-600">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">যাচাই করা আইডি:</span>
              <span className="font-mono font-bold text-[#0D1B16]">{result.memberId}</span>
            </div>
            {result.issuedAt && (isVerified || isPending) && (
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Calendar className="h-3.5 w-3.5 text-[#006A4E]" />
                  {isVerified ? "অনুমোদন / হালনাগাদ:" : "আবেদনের তারিখ:"}
                </span>
                <span className="font-semibold text-[#0D1B16]">
                  {formatBengaliDate(result.issuedAt)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-semibold">
                <Clock className="h-3.5 w-3.5 text-[#006A4E]" />
                যাচাইয়ের সময়:
              </span>
              <span className="font-semibold text-[#0D1B16]">{verifiedAtBn}</span>
            </div>
          </div>

          {/* Privacy Guarantee */}
          <div className="flex items-start gap-2 rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 text-[11px] text-slate-500">
            {isVerified ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#006A4E]" />
            ) : (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            )}
            <span>
              ব্যক্তিগত গোপনীয়তার স্বার্থে মোবাইল নম্বর, ঠিকানা বা পরিচয়পত্রের
              নম্বর এখানে প্রদর্শিত হয় না। দাপ্তরিক প্রয়োজনে দপ্তর সম্পাদকের সাথে
              যোগাযোগ করুন।
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Link
              href="/verify"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#004D38]"
            >
              <QrCode className="h-4 w-4" />
              <span>অন্য কার্ড যাচাই করুন</span>
            </Link>
            <Link
              href={result.cardType === "leader" ? "/leaders" : "/"}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-white px-4 py-2 text-xs font-bold text-[#004D38] transition hover:bg-[#F4F8F6]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{result.cardType === "leader" ? "নেতৃবৃন্দ তালিকা" : "হোম"}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VerifyResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  return (
    <>
      <PageBanner
        badge="QR VERIFICATION RESULT"
        title="ডিজিটাল কার্ড যাচাই ফলাফল"
        subtitle="জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর"
        breadcrumbLabel="যাচাই ফলাফল"
      />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <Suspense fallback={<SectionSkeleton cards={1} />}>
          <VerificationResult params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
