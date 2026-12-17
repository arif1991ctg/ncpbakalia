"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileSearch,
  Loader2,
  QrCode,
  Search,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import {
  getInterestLabelBn,
  getWardLabelBn,
  MEMBERSHIP_STATUS_META,
} from "@/lib/membership/validation";
import { formatBengaliDate } from "@/lib/utils/bengali";
import { MemberDigitalCard } from "@/components/membership/MemberDigitalCard";
import type { MembershipStatus } from "@/types/database";

interface TrackedApplication {
  application_id: string;
  full_name: string;
  ward: string;
  interested_in: string;
  photo_url?: string | null;
  status: MembershipStatus;
  created_at: string;
  updated_at: string;
  reviewed_at: string | null;
}

export function MembershipTrackClient() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id") ?? "";

  const [applicationId, setApplicationId] = useState(initialId);
  const [mobile, setMobile] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackedApplication | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);

    try {
      const res = await fetch("/api/membership/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId, mobile }),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        application?: TrackedApplication;
      } | null;

      if (!res.ok || !json?.success || !json.application) {
        setError(
          json?.message ||
            "প্রদত্ত আবেদন আইডি ও মোবাইল নম্বরের সাথে কোনো আবেদন মেলেনি।"
        );
        return;
      }

      setResult(json.application);
    } catch {
      setError("সার্ভার সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।");
    } finally {
      setLoading(false);
    }
  };

  const statusMeta = result
    ? MEMBERSHIP_STATUS_META[result.status] ?? MEMBERSHIP_STATUS_META.pending
    : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/join"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-2 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] sm:text-sm"
          >
            <UserPlus className="h-4 w-4" />
            <span>নতুন আবেদন ফর্ম</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-3.5 py-2 text-xs font-bold text-white sm:text-sm">
            <Search className="h-4 w-4" />
            <span>আবেদন ট্র্যাক করুন</span>
          </span>
          <Link
            href="/verify"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-2 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] sm:text-sm"
          >
            <QrCode className="h-4 w-4" />
            <span>QR কার্ড যাচাই</span>
          </Link>
        </div>
      </div>

      <form
        onSubmit={handleTrack}
        className="space-y-4 rounded-3xl border border-[#DBE7E1] bg-white p-5 shadow-sm sm:p-7"
      >
        <div className="flex items-start gap-2.5 border-b border-[#E6EFEA] pb-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#006A4E]/10 text-[#006A4E]">
            <FileSearch className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#0D1B16] sm:text-xl">
              আবেদনের বর্তমান অবস্থা যাচাই করুন
            </h2>
            <p className="text-xs text-slate-600 sm:text-sm">
              নিরাপত্তার স্বার্থে আপনার ইউনিক আবেদন আইডি এবং আবেদনে ব্যবহৃত
              মোবাইল নম্বর উভয়ই প্রদান করুন।
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#E63946]/35 bg-red-50 p-3.5 text-xs font-semibold text-red-900 sm:text-sm"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="track-app-id"
              className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
            >
              আবেদন আইডি (Application ID){" "}
              <span className="text-[#E63946]">*</span>
            </label>
            <input
              id="track-app-id"
              type="text"
              required
              value={applicationId}
              onChange={(e) => setApplicationId(e.target.value)}
              placeholder="NCP-BKL-2026-XXXXXX"
              className="w-full rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3.5 py-2.5 font-mono text-sm uppercase focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            />
          </div>

          <div>
            <label
              htmlFor="track-mobile"
              className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
            >
              নিবন্ধিত মোবাইল নম্বর{" "}
              <span className="text-[#E63946]">*</span>
            </label>
            <input
              id="track-mobile"
              type="tel"
              inputMode="tel"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-6 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#004D38] disabled:opacity-60 sm:w-auto"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>খোঁজা হচ্ছে...</span>
            </>
          ) : (
            <>
              <Search className="h-4 w-4" />
              <span>অবস্থা দেখুন</span>
            </>
          )}
        </button>
      </form>

      {result && statusMeta && (
        <div
          data-testid="track-result-card"
          className="overflow-hidden rounded-3xl border border-[#DBE7E1] bg-white shadow-md"
        >
          <div className="h-1.5 w-full bg-gradient-to-r from-[#006A4E] via-[#10B981] to-[#E63946]" />
          <div className="space-y-5 p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-mono text-xs font-bold text-slate-500">
                  {result.application_id}
                </div>
                <h3 className="mt-0.5 text-xl font-extrabold text-[#0D1B16]">
                  {result.full_name}
                </h3>
                <div className="mt-1 flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
                  <span>{getWardLabelBn(result.ward)}</span>
                  <span>•</span>
                  <span>{getInterestLabelBn(result.interested_in)}</span>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold ${statusMeta.badgeClass}`}
              >
                {result.status === "approved" ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <Clock className="h-3.5 w-3.5" />
                )}
                <span>{statusMeta.labelBn}</span>
              </span>
            </div>

            <div className="rounded-2xl border border-[#E6EFEA] bg-[#F4F9F6] p-4 text-xs leading-relaxed text-[#0D1B16] sm:text-sm">
              {statusMeta.descriptionBn}
            </div>

            {/* Clean Step Progress */}
            <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-bold sm:text-xs">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[#004D38]">
                ১. আবেদন গৃহীত
              </div>
              <div
                className={`rounded-xl border p-2.5 ${
                  result.status === "under_review" ||
                  result.status === "approved" ||
                  result.status === "rejected"
                    ? "border-sky-200 bg-sky-50 text-sky-900"
                    : "border-slate-200 bg-slate-50 text-slate-400"
                }`}
              >
                ২. যাচাই-বাছাই
              </div>
              <div
                className={`rounded-xl border p-2.5 ${
                  result.status === "approved"
                    ? "border-emerald-300 bg-emerald-100 text-emerald-900"
                    : result.status === "rejected"
                    ? "border-red-200 bg-red-50 text-red-900"
                    : "border-slate-200 bg-slate-50 text-slate-400"
                }`}
              >
                {result.status === "rejected"
                  ? "৩. সিদ্ধান্ত: বাতিল"
                  : "৩. চূড়ান্ত অনুমোদন"}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>জমার তারিখ: {formatBengaliDate(result.created_at)}</span>
              {result.reviewed_at && (
                <span>
                  সর্বশেষ পর্যালোচনা: {formatBengaliDate(result.reviewed_at)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-[#006A4E]" />
              <span>
                গোপনীয়তার স্বার্থে ব্যক্তিগত ঠিকানা ও পরিচয়পত্রের তথ্য এখানে
                প্রদর্শিত হয় না।
              </span>
            </div>
          </div>
        </div>
      )}

      {result && result.status !== "approved" && result.status !== "rejected" && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-semibold text-[#004D38] sm:text-sm">
          আবেদনটি চূড়ান্ত অনুমোদিত (Approved) হলে এই পেজ থেকেই আপনার এনসিপি ডিজিটাল{" "}
          <strong>আইডি কার্ড</strong> ও <strong>ভিজিটিং কার্ড</strong> ডাউনলোড করতে পারবেন।
        </div>
      )}

      {result && result.status === "approved" && (
        <MemberDigitalCard
          member={{
            application_id: result.application_id,
            full_name: result.full_name,
            ward: result.ward,
            interested_in: result.interested_in,
            photo_url: result.photo_url ?? null,
            approved_at: result.reviewed_at || result.updated_at || result.created_at,
          }}
        />
      )}
    </div>
  );
}
