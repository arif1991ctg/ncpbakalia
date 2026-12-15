"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  HeartHandshake,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Printer,
  Search,
  Send,
  Upload,
  User,
} from "lucide-react";
import { toBengaliDigits, formatBengaliDate } from "@/lib/utils/bengali";
import { prepareImageBlob } from "@/lib/cloudinary/client-upload";
import {
  calculateAgeFromDob,
  getWardLabelBn,
  MEMBERSHIP_INTEREST_OPTIONS,
  MEMBERSHIP_PROFESSION_OPTIONS,
  MEMBERSHIP_WARD_OPTIONS,
  validateMembershipApplicationInput,
  type RawMembershipFormInput,
} from "@/lib/membership/validation";
import type {
  MembershipIdentityType,
  MembershipInterest,
  MembershipProfession,
  MembershipWard,
} from "@/types/database";

type WhatsappMode = "same" | "other" | "none";

interface FormState {
  full_name: string;
  father_name: string;
  mother_name: string;
  date_of_birth: string;
  photo_url: string;
  identity_type: MembershipIdentityType;
  identity_number: string;
  mobile: string;
  whatsapp_mode: WhatsappMode;
  whatsapp_number: string;
  email: string;
  present_address: string;
  area_name: string;
  ward: MembershipWard | "";
  profession: MembershipProfession | "";
  interested_in: MembershipInterest | "";
  consent_accepted: boolean;
  website_url: string;
}

const INITIAL_FORM: FormState = {
  full_name: "",
  father_name: "",
  mother_name: "",
  date_of_birth: "",
  photo_url: "",
  identity_type: "none",
  identity_number: "",
  mobile: "",
  whatsapp_mode: "same",
  whatsapp_number: "",
  email: "",
  present_address: "",
  area_name: "",
  ward: "",
  profession: "",
  interested_in: "General Membership",
  consent_accepted: false,
  website_url: "",
};

interface SubmissionReceipt {
  applicationId: string;
  fullName: string;
  ward: string;
  submittedAt: string;
  message: string;
}

export function MembershipFormClient() {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof RawMembershipFormInput, string>>
  >({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const computedAge = useMemo(
    () => (form.date_of_birth ? calculateAgeFromDob(form.date_of_birth) : null),
    [form.date_of_birth]
  );
  const isUnder18 = computedAge !== null && computedAge < 18;

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key in fieldErrors) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key as keyof RawMembershipFormInput];
        return next;
      });
    }
    if (globalError) setGlobalError(null);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    setPhotoUploading(true);

    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error("ছবির সাইজ সর্বোচ্চ ১০ মেগাবাইট হতে পারবে।");
      }

      const { blob, filename } = await prepareImageBlob(file, true);
      const fd = new FormData();
      fd.append("file", blob, filename);

      const res = await fetch("/api/membership/upload-photo", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        url?: string;
        message?: string;
      } | null;

      if (!res.ok || !json?.success || !json.url) {
        throw new Error(json?.message || "ছবি আপলোড করতে সমস্যা হয়েছে।");
      }

      updateField("photo_url", json.url);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "ছবি আপলোড ব্যর্থ হয়েছে।"
      );
    } finally {
      setPhotoUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError(null);

    if (photoUploading) {
      setGlobalError("ছবি আপলোড সম্পন্ন হওয়া পর্যন্ত অনুগ্রহ করে অপেক্ষা করুন।");
      return;
    }

    const clientCheck = validateMembershipApplicationInput(form);
    if (!clientCheck.valid) {
      setFieldErrors(clientCheck.fieldErrors);
      setGlobalError(clientCheck.message);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    try {
      const res = await fetch("/api/membership/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        applicationId?: string;
        fullName?: string;
        ward?: string;
        submittedAt?: string;
        fieldErrors?: Partial<Record<keyof RawMembershipFormInput, string>>;
      } | null;

      if (!res.ok || !json?.success || !json.applicationId) {
        if (json?.fieldErrors) setFieldErrors(json.fieldErrors);
        setGlobalError(
          json?.message ||
            "আবেদন জমা দিতে সমস্যা হয়েছে। অনুগ্রহ করে তথ্যগুলো যাচাই করে আবার চেষ্টা করুন।"
        );
        return;
      }

      setReceipt({
        applicationId: json.applicationId,
        fullName: json.fullName || form.full_name,
        ward: json.ward || form.ward,
        submittedAt: json.submittedAt || new Date().toISOString(),
        message:
          json.message ||
          "আপনার আবেদনটি সফলভাবে জমা হয়েছে। যাচাই-বাছাই শেষে আপনাকে জানানো হবে।",
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setGlobalError(
        "নেটওয়ার্ক সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyId = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.applicationId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2500);
    } catch {}
  };

  const handleDownloadReceipt = () => {
    if (!receipt) return;
    const text = [
      "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
      "সদস্যপদ আবেদন প্রাপ্তি রসিদ (Membership Application Receipt)",
      "==========================================================",
      `আবেদন আইডি (Application ID): ${receipt.applicationId}`,
      `আবেদনকারীর নাম: ${receipt.fullName}`,
      `ওয়ার্ড: ${getWardLabelBn(receipt.ward)}`,
      `জমার তারিখ: ${formatBengaliDate(receipt.submittedAt)}`,
      "বর্তমান অবস্থা: অপেক্ষমাণ (Pending)",
      "",
      receipt.message,
      "",
      "আবেদন ট্র্যাক করতে ভিজিট করুন: /join/track",
    ].join("\n");

    const blob = new Blob(["\uFEFF" + text], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${receipt.applicationId}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (receipt) {
    return (
      <div
        data-testid="membership-success-card"
        className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-xl"
      >
        <div className="h-2 w-full bg-gradient-to-r from-[#006A4E] via-[#10B981] to-[#E63946]" />
        <div className="space-y-6 p-6 text-center sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-[#006A4E] shadow-xs">
            <CheckCircle2 className="h-9 w-9" />
          </div>

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-[#006A4E]">
              <ClipboardCheck className="h-3.5 w-3.5" />
              <span>আবেদন গৃহীত হয়েছে</span>
            </span>
            <h2 className="text-xl font-extrabold text-[#0D1B16] sm:text-2xl">
              {receipt.message}
            </h2>
            <p className="text-xs text-slate-600 sm:text-sm">
              ভবিষ্যতে আপনার আবেদনের অবস্থা যাচাই করার জন্য নিচের ইউনিক আবেদন
              আইডিটি সংরক্ষণ করুন।
            </p>
          </div>

          <div className="rounded-2xl border-2 border-dashed border-[#006A4E]/35 bg-[#F4F9F6] p-5">
            <div className="text-xs font-bold tracking-wider text-slate-600 uppercase">
              আপনার আবেদন আইডি (Application ID)
            </div>
            <div
              data-testid="submitted-application-id"
              className="mt-1.5 select-all font-mono text-2xl font-black tracking-wider text-[#004D38] sm:text-3xl"
            >
              {receipt.applicationId}
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-600">
              <span>আবেদনকারী: {receipt.fullName}</span>
              <span>•</span>
              <span>{getWardLabelBn(receipt.ward)}</span>
            </div>

            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyId}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#004D38]"
              >
                {copiedId ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>কপি হয়েছে!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>আইডি কপি করুন</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadReceipt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#006A4E]/25 bg-white px-4 py-2 text-xs font-bold text-[#004D38] transition hover:bg-emerald-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>রসিদ সংরক্ষণ</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>প্রিন্ট করুন</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
            <Link
              href={`/join/track?id=${encodeURIComponent(receipt.applicationId)}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E63946] px-5 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#C81E2B]"
            >
              <Search className="h-4 w-4" />
              <span>আবেদনের অবস্থা ট্র্যাক করুন</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-xl border border-[#DBE7E1] bg-white px-5 py-3 text-sm font-bold text-[#004D38] transition hover:bg-[#F4F8F6]"
            >
              হোমপেজে ফিরে যান
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#DBE7E1] bg-white p-3 shadow-2xs sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-3.5 py-2 text-xs font-bold text-white sm:text-sm">
            <User className="h-4 w-4" />
            <span>নতুন সদস্য আবেদন</span>
          </span>
          <Link
            href="/join/track"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-2 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] hover:bg-emerald-50 sm:text-sm"
          >
            <Search className="h-4 w-4" />
            <span>আবেদন ট্র্যাক করুন</span>
          </Link>
        </div>

        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 sm:text-xs">
          <Lock className="h-3.5 w-3.5 text-[#006A4E]" />
          <span>তথ্য সুরক্ষিত ও এনক্রিপ্টেড</span>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5 rounded-3xl border border-[#DBE7E1] bg-white p-4 shadow-sm sm:space-y-6 sm:p-8"
      >
        {/* Honeypot anti-bot field */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="website_url">Website</label>
          <input
            id="website_url"
            name="website_url"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.website_url}
            onChange={(e) => updateField("website_url", e.target.value)}
          />
        </div>

        {globalError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[#E63946]/35 bg-red-50 p-3.5 text-xs font-semibold text-red-900 sm:p-4 sm:text-sm"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#E63946]" />
            <span>{globalError}</span>
          </div>
        )}

        {/* Section 1: Personal Info + Mandatory Photo Upload */}
        <section className="space-y-4 rounded-2xl border border-[#E6EFEA] bg-[#FAFCFB] p-4 sm:p-6">
          <div className="flex items-center gap-2.5 border-b border-[#E6EFEA] pb-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#006A4E] text-xs font-extrabold text-white">
              ১
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#0D1B16] sm:text-lg">
                ব্যক্তিগত তথ্য ও ছবি (Personal Info)
              </h2>
              <p className="text-xs text-slate-500">
                আবেদনকারীর স্পষ্ট ছবি ও মৌলিক পরিচিতি
              </p>
            </div>
          </div>

          {/* Mandatory Photo Upload Card */}
          <div
            className={`rounded-2xl border p-4 transition ${
              fieldErrors.photo_url || photoError
                ? "border-[#E63946] bg-red-50/40"
                : form.photo_url
                ? "border-emerald-300 bg-emerald-50/40"
                : "border-dashed border-[#006A4E]/40 bg-white"
            }`}
          >
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#DBE7E1] bg-[#F4F8F6] shadow-2xs">
                {form.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.photo_url}
                    alt="আবেদনকারীর ছবি"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Camera className="h-8 w-8 text-[#006A4E]/45" />
                )}
                {photoUploading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
                <div>
                  <div className="text-xs font-extrabold text-[#0D1B16] sm:text-sm">
                    আবেদনকারীর ছবি আপলোড (পাসপোর্ট / পরিষ্কার মুখমণ্ডল){" "}
                    <span className="text-[#E63946]">*</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    JPG, PNG বা WebP ফরম্যাটে পরিষ্কার ছবি আপলোড করুন (বাধ্যতামূলক)।
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  id="applicant-photo-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <button
                    type="button"
                    disabled={photoUploading}
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="upload-photo-btn"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-[#004D38] disabled:opacity-60"
                  >
                    {photoUploading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>আপলোড হচ্ছে...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {form.photo_url ? "ছবি পরিবর্তন করুন" : "ছবি নির্বাচন করুন"}
                        </span>
                      </>
                    )}
                  </button>

                  {form.photo_url && !photoUploading && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>ছবি সংযুক্ত হয়েছে</span>
                    </span>
                  )}
                </div>

                {(photoError || fieldErrors.photo_url) && (
                  <p className="text-xs font-semibold text-[#E63946]">
                    {photoError || fieldErrors.photo_url}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="full_name"
                className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
              >
                পূর্ণ নাম (Full Name) <span className="text-[#E63946]">*</span>
              </label>
              <input
                id="full_name"
                type="text"
                required
                value={form.full_name}
                onChange={(e) => updateField("full_name", e.target.value)}
                placeholder="এনআইডি/সনদ অনুযায়ী আপনার পূর্ণ নাম লিখুন"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm transition focus:bg-white focus:outline-hidden ${
                  fieldErrors.full_name
                    ? "border-[#E63946] bg-red-50/40"
                    : "border-[#DBE7E1] bg-white focus:border-[#006A4E]"
                }`}
              />
              {fieldErrors.full_name && (
                <p className="mt-1 text-xs font-semibold text-[#E63946]">
                  {fieldErrors.full_name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="father_name"
                className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
              >
                পিতার নাম (ঐচ্ছিক)
              </label>
              <input
                id="father_name"
                type="text"
                value={form.father_name}
                onChange={(e) => updateField("father_name", e.target.value)}
                placeholder="পিতার নাম লিখুন"
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:outline-hidden"
              />
            </div>

            <div>
              <label
                htmlFor="mother_name"
                className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
              >
                মাতার নাম (ঐচ্ছিক)
              </label>
              <input
                id="mother_name"
                type="text"
                value={form.mother_name}
                onChange={(e) => updateField("mother_name", e.target.value)}
                placeholder="মাতার নাম লিখুন"
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:outline-hidden"
              />
            </div>

            <div>
              <label
                htmlFor="date_of_birth"
                className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
              >
                জন্মতারিখ (Date of Birth){" "}
                <span className="text-[#E63946]">*</span>
              </label>
              <input
                id="date_of_birth"
                type="date"
                required
                value={form.date_of_birth}
                onChange={(e) => updateField("date_of_birth", e.target.value)}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-hidden ${
                  fieldErrors.date_of_birth || isUnder18
                    ? "border-[#E63946] bg-red-50/40"
                    : "border-[#DBE7E1] bg-white focus:border-[#006A4E]"
                }`}
              />
              {fieldErrors.date_of_birth && (
                <p className="mt-1 text-xs font-semibold text-[#E63946]">
                  {fieldErrors.date_of_birth}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm">
                গণনাকৃত বয়স (Age)
              </label>
              <div
                data-testid="calculated-age-box"
                className={`flex min-h-[42px] items-center rounded-xl border px-3.5 py-2 text-sm font-bold ${
                  computedAge === null
                    ? "border-[#DBE7E1] bg-slate-50 text-slate-500"
                    : isUnder18
                    ? "border-[#E63946]/40 bg-red-50 text-[#C81E2B]"
                    : "border-emerald-200 bg-emerald-50 text-[#004D38]"
                }`}
              >
                {computedAge === null
                  ? "জন্মতারিখ দিলে বয়স হিসাব হবে"
                  : `${toBengaliDigits(computedAge)} বছর ${
                      isUnder18 ? "(১৮ বছরের কম)" : "✓"
                    }`}
              </div>
            </div>
          </div>

          {isUnder18 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[#E63946]/35 bg-red-50 p-3.5 text-xs font-semibold text-red-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
              <span>
                পূর্ণাঙ্গ সদস্যপদের জন্য আবেদনকারীর বয়স কমপক্ষে ১৮ বছর হতে হবে।
                ১৮ বছরের কম বয়সী আবেদনকারীর আবেদন এই ফর্মে গ্রহণযোগ্য নয়।
              </span>
            </div>
          )}

          {/* Clean Optional NID/BRC Field Without Bloated Text */}
          <div className="grid gap-3 border-t border-[#E6EFEA] pt-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="identity_type"
                className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
              >
                NID / জন্ম নিবন্ধন (ঐচ্ছিক)
              </label>
              <select
                id="identity_type"
                value={form.identity_type}
                onChange={(e) =>
                  updateField(
                    "identity_type",
                    e.target.value as MembershipIdentityType
                  )
                }
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0D1B16] focus:border-[#006A4E] focus:outline-hidden"
              >
                <option value="none">নির্বাচন করুন (ঐচ্ছিক)</option>
                <option value="nid">জাতীয় পরিচয়পত্র (NID)</option>
                <option value="brc">জন্ম নিবন্ধন (BRC)</option>
              </select>
            </div>

            {form.identity_type !== "none" && (
              <div>
                <label
                  htmlFor="identity_number"
                  className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
                >
                  {form.identity_type === "nid"
                    ? "NID নম্বর (ঐচ্ছিক)"
                    : "জন্ম নিবন্ধন নম্বর (ঐচ্ছিক)"}
                </label>
                <input
                  id="identity_number"
                  type="text"
                  inputMode="numeric"
                  value={form.identity_number}
                  onChange={(e) => updateField("identity_number", e.target.value)}
                  placeholder="নম্বর লিখুন (ঐচ্ছিক)"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-hidden ${
                    fieldErrors.identity_number
                      ? "border-[#E63946] bg-red-50/40"
                      : "border-[#DBE7E1] bg-white focus:border-[#006A4E]"
                  }`}
                />
                {fieldErrors.identity_number && (
                  <p className="mt-1 text-xs font-semibold text-[#E63946]">
                    {fieldErrors.identity_number}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Section 2: Contact, WhatsApp & Ward Selection */}
        <section className="space-y-4 rounded-2xl border border-[#E6EFEA] bg-[#FAFCFB] p-4 sm:p-6">
          <div className="flex items-center gap-2.5 border-b border-[#E6EFEA] pb-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#006A4E] text-xs font-extrabold text-white">
              ২
            </span>
            <div>
              <h2 className="flex items-center gap-1.5 text-base font-extrabold text-[#0D1B16] sm:text-lg">
                <MapPin className="h-4 w-4 text-[#006A4E]" />
                <span>যোগাযোগ, হোয়াটসঅ্যাপ ও ওয়ার্ড তথ্য</span>
              </h2>
              <p className="text-xs text-slate-500">
                সঠিক মোবাইল/হোয়াটসঅ্যাপ ও বাকলিয়া থানার ওয়ার্ড নির্বাচন করুন
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="mobile"
                className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
              >
                মোবাইল নম্বর (বাংলাদেশ){" "}
                <span className="text-[#E63946]">*</span>
              </label>
              <input
                id="mobile"
                type="tel"
                inputMode="tel"
                required
                value={form.mobile}
                onChange={(e) => updateField("mobile", e.target.value)}
                placeholder="01XXXXXXXXX"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-hidden ${
                  fieldErrors.mobile
                    ? "border-[#E63946] bg-red-50/40"
                    : "border-[#DBE7E1] bg-white focus:border-[#006A4E]"
                }`}
              />
              {fieldErrors.mobile && (
                <p className="mt-1 text-xs font-semibold text-[#E63946]">
                  {fieldErrors.mobile}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
              >
                ইমেইল ঠিকানা (ঐচ্ছিক)
              </label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="example@email.com"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-hidden ${
                  fieldErrors.email
                    ? "border-[#E63946] bg-red-50/40"
                    : "border-[#DBE7E1] bg-white focus:border-[#006A4E]"
                }`}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-semibold text-[#E63946]">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {/* WhatsApp Number Option */}
            <div className="space-y-2.5 rounded-xl border border-[#DBE7E1] bg-white p-3.5 sm:col-span-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#004D38] sm:text-sm">
                <MessageCircle className="h-4 w-4 text-emerald-600" />
                <span>হোয়াটসঅ্যাপ নম্বর অপশন (WhatsApp)</span>
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  {
                    value: "same" as const,
                    label: "উপরের মোবাইল নম্বরটিই হোয়াটসঅ্যাপ",
                  },
                  {
                    value: "other" as const,
                    label: "ভিন্ন হোয়াটসঅ্যাপ নম্বর আছে",
                  },
                  {
                    value: "none" as const,
                    label: "হোয়াটসঅ্যাপ নেই",
                  },
                ].map((opt) => {
                  const selected = form.whatsapp_mode === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        selected
                          ? "border-[#006A4E] bg-[#006A4E]/8 text-[#004D38]"
                          : "border-[#DBE7E1] bg-[#F8FBFA] text-slate-700 hover:border-[#006A4E]/40"
                      }`}
                    >
                      <input
                        type="radio"
                        name="whatsapp_mode"
                        value={opt.value}
                        checked={selected}
                        onChange={() => updateField("whatsapp_mode", opt.value)}
                        className="h-4 w-4 accent-[#006A4E]"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>

              {form.whatsapp_mode === "other" && (
                <div className="pt-1 sm:max-w-sm">
                  <label
                    htmlFor="whatsapp_number"
                    className="mb-1 block text-xs font-bold text-[#0D1B16]"
                  >
                    ভিন্ন হোয়াটসঅ্যাপ নম্বর{" "}
                    <span className="text-[#E63946]">*</span>
                  </label>
                  <input
                    id="whatsapp_number"
                    type="tel"
                    inputMode="tel"
                    value={form.whatsapp_number}
                    onChange={(e) =>
                      updateField("whatsapp_number", e.target.value)
                    }
                    placeholder="01XXXXXXXXX"
                    className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-hidden ${
                      fieldErrors.whatsapp_number
                        ? "border-[#E63946] bg-red-50/40"
                        : "border-[#DBE7E1] bg-[#F8FBFA] focus:border-[#006A4E]"
                    }`}
                  />
                  {fieldErrors.whatsapp_number && (
                    <p className="mt-1 text-xs font-semibold text-[#E63946]">
                      {fieldErrors.whatsapp_number}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="ward"
                className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
              >
                ওয়ার্ড নির্বাচন (Ward Selection){" "}
                <span className="text-[#E63946]">*</span>
              </label>
              <select
                id="ward"
                required
                value={form.ward}
                onChange={(e) =>
                  updateField("ward", e.target.value as MembershipWard | "")
                }
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold focus:outline-hidden ${
                  fieldErrors.ward
                    ? "border-[#E63946] bg-red-50/40"
                    : "border-[#DBE7E1] bg-white focus:border-[#006A4E]"
                }`}
              >
                <option value="">-- ওয়ার্ড নির্বাচন করুন --</option>
                {MEMBERSHIP_WARD_OPTIONS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
              {fieldErrors.ward && (
                <p className="mt-1 text-xs font-semibold text-[#E63946]">
                  {fieldErrors.ward}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="area_name"
                className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
              >
                এলাকার নাম (Area Name){" "}
                <span className="text-[#E63946]">*</span>
              </label>
              <input
                id="area_name"
                type="text"
                required
                value={form.area_name}
                onChange={(e) => updateField("area_name", e.target.value)}
                placeholder="যেমন: কালামিয়ার বাজার / মিয়াখান নগর"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-hidden ${
                  fieldErrors.area_name
                    ? "border-[#E63946] bg-red-50/40"
                    : "border-[#DBE7E1] bg-white focus:border-[#006A4E]"
                }`}
              />
              {fieldErrors.area_name && (
                <p className="mt-1 text-xs font-semibold text-[#E63946]">
                  {fieldErrors.area_name}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="present_address"
                className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
              >
                বর্তমান ঠিকানা (Present Address){" "}
                <span className="text-[#E63946]">*</span>
              </label>
              <textarea
                id="present_address"
                rows={2}
                required
                value={form.present_address}
                onChange={(e) => updateField("present_address", e.target.value)}
                placeholder="বাসা/হোল্ডিং নম্বর, রোড, মহল্লা, বাকলিয়া, চট্টগ্রাম"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-hidden ${
                  fieldErrors.present_address
                    ? "border-[#E63946] bg-red-50/40"
                    : "border-[#DBE7E1] bg-white focus:border-[#006A4E]"
                }`}
              />
              {fieldErrors.present_address && (
                <p className="mt-1 text-xs font-semibold text-[#E63946]">
                  {fieldErrors.present_address}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Section 3: Profession & Organizational Interest */}
        <section className="space-y-4 rounded-2xl border border-[#E6EFEA] bg-[#FAFCFB] p-4 sm:p-6">
          <div className="flex items-center gap-2.5 border-b border-[#E6EFEA] pb-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#006A4E] text-xs font-extrabold text-white">
              ৩
            </span>
            <div>
              <h2 className="flex items-center gap-1.5 text-base font-extrabold text-[#0D1B16] sm:text-lg">
                <Briefcase className="h-4 w-4 text-[#006A4E]" />
                <span>পেশাগত ও সাংগঠনিক তথ্য</span>
              </h2>
              <p className="text-xs text-slate-500">
                আপনার পেশা এবং সাংগঠনিক আগ্রহের ক্ষেত্র নির্বাচন করুন
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="profession"
              className="mb-1.5 block text-xs font-bold text-[#0D1B16] sm:text-sm"
            >
              পেশা (Profession) <span className="text-[#E63946]">*</span>
            </label>
            <select
              id="profession"
              required
              value={form.profession}
              onChange={(e) =>
                updateField(
                  "profession",
                  e.target.value as MembershipProfession | ""
                )
              }
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold focus:outline-hidden sm:max-w-md ${
                fieldErrors.profession
                  ? "border-[#E63946] bg-red-50/40"
                  : "border-[#DBE7E1] bg-white focus:border-[#006A4E]"
              }`}
            >
              <option value="">-- পেশা নির্বাচন করুন --</option>
              {MEMBERSHIP_PROFESSION_OPTIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            {fieldErrors.profession && (
              <p className="mt-1 text-xs font-semibold text-[#E63946]">
                {fieldErrors.profession}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0D1B16] sm:text-sm">
              সাংগঠনিক আগ্রহের ক্ষেত্র (Interested In){" "}
              <span className="text-[#E63946]">*</span>
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              {MEMBERSHIP_INTEREST_OPTIONS.map((opt) => {
                const selected = form.interested_in === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer flex-col gap-1 rounded-2xl border p-3.5 transition ${
                      selected
                        ? "border-[#006A4E] bg-[#006A4E]/8 ring-1 ring-[#006A4E]"
                        : "border-[#DBE7E1] bg-white hover:border-[#006A4E]/40"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="interested_in"
                        value={opt.value}
                        checked={selected}
                        onChange={() => updateField("interested_in", opt.value)}
                        className="h-4 w-4 accent-[#006A4E]"
                      />
                      <span className="text-xs font-bold text-[#0D1B16] sm:text-sm">
                        {opt.label}
                      </span>
                    </div>
                    <p className="pl-6 text-[11px] leading-relaxed text-slate-600">
                      {opt.description}
                    </p>
                  </label>
                );
              })}
            </div>
            {fieldErrors.interested_in && (
              <p className="text-xs font-semibold text-[#E63946]">
                {fieldErrors.interested_in}
              </p>
            )}
          </div>
        </section>

        {/* Section 4: Consent & Submit */}
        <section className="space-y-4 rounded-2xl border border-[#006A4E]/20 bg-[#F4F9F6] p-4 sm:p-6">
          <div className="flex items-start gap-3">
            <input
              id="consent_accepted"
              type="checkbox"
              checked={form.consent_accepted}
              onChange={(e) => updateField("consent_accepted", e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-[#006A4E]"
            />
            <label
              htmlFor="consent_accepted"
              className="text-xs leading-relaxed text-slate-700 sm:text-sm"
            >
              আমি ঘোষণা করছি যে প্রদত্ত সকল তথ্য সত্য ও সঠিক এবং সদস্যপদ যাচাই ও
              সাংগঠনিক প্রক্রিয়াকরণের জন্য{" "}
              <span className="font-bold text-[#004D38]">
                জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি
              </span>{" "}
              কর্তৃক আমার তথ্য সংগ্রহ ও সংরক্ষণে সম্মতি প্রদান করছি।{" "}
              <Link
                href="/privacy"
                target="_blank"
                className="font-bold text-[#006A4E] underline underline-offset-2 hover:text-[#E63946]"
              >
                গোপনীয়তা নীতি
              </Link>
              । <span className="text-[#E63946]">*</span>
            </label>
          </div>
          {fieldErrors.consent_accepted && (
            <p className="text-xs font-semibold text-[#E63946]">
              {fieldErrors.consent_accepted}
            </p>
          )}

          <div className="flex flex-col items-stretch justify-between gap-3 border-t border-[#DBE7E1] pt-4 sm:flex-row sm:items-center">
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <HeartHandshake className="h-4 w-4 shrink-0 text-[#006A4E]" />
              <span>যাচাই-বাছাই শেষে সদস্যপদ অনুমোদন করা হবে।</span>
            </div>

            <button
              type="submit"
              disabled={submitting || photoUploading || isUnder18}
              data-testid="membership-submit-btn"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#006A4E] to-[#004D38] px-7 py-3 text-sm font-extrabold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>আবেদন জমা হচ্ছে...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>আবেদন জমা দিন</span>
                </>
              )}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
