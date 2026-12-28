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
  Droplets,
  Loader2,
  MapPin,
  MessageCircle,
  Printer,
  Search,
  Send,
  Upload,
  User,
} from "lucide-react";
import { DEFAULT_SITE_URL } from "@/lib/seo/site";
import { toBengaliDigits, formatBengaliDate } from "@/lib/utils/bengali";
import { prepareImageBlob } from "@/lib/cloudinary/client-upload";
import { BLOOD_GROUP_OPTIONS } from "@/lib/blood/constants";
import {
  calculateAgeFromDob,
  getInterestLabelBn,
  getProfessionLabelBn,
  getWardLabelBn,
  MEMBERSHIP_INTEREST_OPTIONS,
  MEMBERSHIP_PROFESSION_OPTIONS,
  MEMBERSHIP_WARD_OPTIONS,
  validateMembershipApplicationInput,
  type RawMembershipFormInput,
} from "@/lib/membership/validation";
import type {
  BloodGroup,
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
  blood_group: BloodGroup | "";
  wants_to_donate_blood: boolean;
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
  blood_group: "",
  wants_to_donate_blood: true,
  consent_accepted: false,
  website_url: "",
};

interface SubmissionReceipt {
  applicationId: string;
  fullName: string;
  ward: string;
  submittedAt: string;
  message: string;
  trackingUrl: string;
}

const INPUT_BASE =
  "w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#0D1B16] transition placeholder:text-slate-400 focus:outline-hidden";

function inputClass(hasError: boolean): string {
  return `${INPUT_BASE} ${
    hasError
      ? "border-[#C82834] bg-red-50/30"
      : "border-[#D7E4DE] focus:border-[#05513A] focus:ring-2 focus:ring-[#05513A]/10"
  }`;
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
        throw new Error("ছবির সাইজ সর্বোচ্চ ১০ MB।");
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
        throw new Error(json?.message || "ছবি আপলোড করা যায়নি।");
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
      setGlobalError("ছবি আপলোড শেষ হওয়া পর্যন্ত অপেক্ষা করুন।");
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
          json?.message || "তথ্য যাচাই করে আবার চেষ্টা করুন।"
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
        trackingUrl: `${DEFAULT_SITE_URL}/join/track?id=${encodeURIComponent(
          json.applicationId
        )}`,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setGlobalError("নেটওয়ার্ক সমস্যা। আবার চেষ্টা করুন।");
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

  const handlePrintPdf = () => {
    if (!receipt || typeof window === "undefined") return;
    const previousTitle = document.title;
    let timerId: number | null = null;
    const restore = () => {
      document.title = previousTitle;
      window.removeEventListener("afterprint", restore);
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };
    document.title = receipt.applicationId;
    window.addEventListener("afterprint", restore);
    timerId = window.setTimeout(restore, 15000);
    window.print();
  };

  if (receipt) {
    const addressDisplay = [form.area_name.trim(), form.present_address.trim()]
      .filter(Boolean)
      .join(", ");
    const identityDisplay =
      form.identity_type !== "none" && form.identity_number.trim()
        ? `${form.identity_type.toUpperCase()} (সংরক্ষিত)`
        : "প্রদান করা হয়নি";

    return (
      <>
        <div
          data-testid="membership-success-card"
          className="mx-auto max-w-xl overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-lg print:hidden"
        >
          <div className="h-1.5 w-full bg-gradient-to-r from-[#05513A] via-emerald-400 to-[#C82834]" />
          <div className="space-y-5 p-6 text-center sm:p-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-[#05513A]">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-extrabold text-[#044532]">
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span>আবেদন সম্পন্ন</span>
              </span>
              <h2 className="text-lg font-extrabold text-[#0D1B16] sm:text-xl">
                {receipt.message}
              </h2>
            </div>

            <div className="rounded-2xl border border-dashed border-[#05513A]/35 bg-[#F4F9F6] p-4">
              <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                আবেদন আইডি
              </div>
              <div
                data-testid="submitted-application-id"
                className="mt-1 select-all font-mono text-2xl font-black tracking-wider text-[#033F2D]"
              >
                {receipt.applicationId}
              </div>
              <div className="mt-1.5 text-xs font-semibold text-slate-600">
                {receipt.fullName} • {getWardLabelBn(receipt.ward)}
              </div>

              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#05513A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#033F2D]"
                >
                  {copiedId ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>কপি হয়েছে</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>আইডি কপি</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handlePrintPdf}
                  title="Save as PDF নির্বাচন করে PDF হিসেবে সংরক্ষণ করুন"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D7E4DE] bg-white px-4 py-2 text-xs font-bold text-[#044532] transition hover:bg-emerald-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>আবেদন কপি (PDF)</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>প্রিন্ট</span>
                </button>
              </div>
              <p className="mt-2.5 text-[11px] text-slate-500">
                PDF হিসেবে সংরক্ষণ করতে প্রিন্ট ডায়ালগে &ldquo;Save as PDF&rdquo; বেছে নিন।
              </p>
            </div>

            <div className="flex flex-col justify-center gap-2.5 sm:flex-row">
              <Link
                href={`/join/track?id=${encodeURIComponent(receipt.applicationId)}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C82834] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#B21F2A] sm:text-sm"
              >
                <Search className="h-4 w-4" />
                <span>আবেদন ট্র্যাক করুন</span>
              </Link>
              <Link
                href="/blood"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-5 py-2.5 text-xs font-bold text-[#B21F2A] transition hover:bg-rose-100 sm:text-sm"
              >
                <Droplets className="h-4 w-4" />
                <span>জরুরি রক্তদান নেটওয়ার্ক</span>
              </Link>
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-xl border border-[#D7E4DE] bg-white px-5 py-2.5 text-xs font-bold text-[#044532] transition hover:bg-[#F5F9F7] sm:text-sm"
              >
                হোমপেজ
              </Link>
            </div>
          </div>
        </div>

        {/* Clean Official A4 Printable / Save-as-PDF Confirmation Slip */}
        <article
          aria-label="সদস্যপদ আবেদন নিশ্চিতকরণ কপি"
          className="hidden bg-white text-[#0D1B16] print:block"
        >
          <div className="h-1.5 w-full bg-gradient-to-r from-[#006A4E] via-[#006A4E] to-[#E63946]" />

          {/* Official Letterhead */}
          <header className="flex items-center justify-between gap-4 border-b-2 border-[#006A4E] py-4">
            <div className="flex items-center gap-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/ncp-logo.png"
                alt="জাতীয় নাগরিক পার্টি (এনসিপি) লোগো"
                className="h-16 w-16 shrink-0 object-contain"
              />
              <div>
                <h1 className="text-xl font-extrabold text-[#004D38]">
                  জাতীয় নাগরিক পার্টি (এনসিপি)
                </h1>
                <p className="text-sm font-bold text-[#E63946]">
                  বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর, বাংলাদেশ
                </p>
                <p className="mt-0.5 text-xs font-semibold text-slate-600">
                  সদস্যপদ আবেদন নিশ্চিতকরণ কপি
                </p>
              </div>
            </div>

            <div className="rounded-lg border-2 border-[#006A4E] bg-[#F4F9F6] px-3.5 py-2 text-right">
              <div className="text-[10px] font-bold tracking-wider text-slate-500">
                আবেদন আইডি
              </div>
              <div className="font-mono text-lg font-black tracking-wider text-[#003F2D]">
                {receipt.applicationId}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-slate-600">
                জমা: {formatBengaliDate(receipt.submittedAt, { includeTime: true })}
              </div>
            </div>
          </header>

          {/* Status Banner */}
          <div className="mt-4 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700">আবেদনের অবস্থা:</span>
              <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-extrabold text-amber-800">
                যাচাই-বাছাই চলমান (Pending)
              </span>
            </div>
            <div className="font-semibold text-slate-600">
              তারিখ: {formatBengaliDate(receipt.submittedAt)}
            </div>
          </div>

          {/* Applicant Summary Table + Photo */}
          <section className="mt-5 flex items-start gap-5">
            <div className="flex-1 overflow-hidden rounded-lg border border-slate-300">
              <table className="w-full border-collapse text-[13px]">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <th className="w-40 bg-slate-50 px-3.5 py-2 text-left font-bold text-slate-700">
                      আবেদনকারীর নাম
                    </th>
                    <td className="px-3.5 py-2 font-extrabold text-[#0D1B16]">
                      {receipt.fullName}
                    </td>
                  </tr>
                  {form.father_name.trim() && (
                    <tr className="border-b border-slate-200">
                      <th className="bg-slate-50 px-3.5 py-2 text-left font-bold text-slate-700">
                        পিতার নাম
                      </th>
                      <td className="px-3.5 py-2 text-slate-800">
                        {form.father_name.trim()}
                      </td>
                    </tr>
                  )}
                  {form.mother_name.trim() && (
                    <tr className="border-b border-slate-200">
                      <th className="bg-slate-50 px-3.5 py-2 text-left font-bold text-slate-700">
                        মাতার নাম
                      </th>
                      <td className="px-3.5 py-2 text-slate-800">
                        {form.mother_name.trim()}
                      </td>
                    </tr>
                  )}
                  {form.date_of_birth && computedAge !== null && (
                    <tr className="border-b border-slate-200">
                      <th className="bg-slate-50 px-3.5 py-2 text-left font-bold text-slate-700">
                        জন্মতারিখ ও বয়স
                      </th>
                      <td className="px-3.5 py-2 text-slate-800">
                        {form.date_of_birth} ({toBengaliDigits(computedAge)} বছর)
                      </td>
                    </tr>
                  )}
                  <tr className="border-b border-slate-200">
                    <th className="bg-slate-50 px-3.5 py-2 text-left font-bold text-slate-700">
                      মোবাইল নম্বর
                    </th>
                    <td className="px-3.5 py-2 font-mono font-semibold text-slate-800">
                      {form.mobile.trim() || "—"}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <th className="bg-slate-50 px-3.5 py-2 text-left font-bold text-slate-700">
                      ওয়ার্ড
                    </th>
                    <td className="px-3.5 py-2 font-bold text-[#004D38]">
                      {getWardLabelBn(receipt.ward)}
                    </td>
                  </tr>
                  {addressDisplay && (
                    <tr className="border-b border-slate-200">
                      <th className="bg-slate-50 px-3.5 py-2 text-left font-bold text-slate-700">
                        এলাকা / ঠিকানা
                      </th>
                      <td className="px-3.5 py-2 text-slate-800">
                        {addressDisplay}
                      </td>
                    </tr>
                  )}
                  <tr className="border-b border-slate-200">
                    <th className="bg-slate-50 px-3.5 py-2 text-left font-bold text-slate-700">
                      পেশা
                    </th>
                    <td className="px-3.5 py-2 text-slate-800">
                      {form.profession ? getProfessionLabelBn(form.profession) : "—"}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <th className="bg-slate-50 px-3.5 py-2 text-left font-bold text-slate-700">
                      আগ্রহের ক্ষেত্র
                    </th>
                    <td className="px-3.5 py-2 text-slate-800">
                      {form.interested_in
                        ? getInterestLabelBn(form.interested_in)
                        : "—"}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <th className="bg-slate-50 px-3.5 py-2 text-left font-bold text-slate-700">
                      পরিচয়পত্র (NID/BRC)
                    </th>
                    <td className="px-3.5 py-2 text-slate-800">
                      {identityDisplay}
                    </td>
                  </tr>
                  <tr>
                    <th className="bg-slate-50 px-3.5 py-2 text-left font-bold text-slate-700">
                      রক্তের গ্রুপ
                    </th>
                    <td className="px-3.5 py-2 font-bold text-[#0D1B16]">
                      {form.blood_group || "উল্লেখ নেই"}
                      {form.blood_group && form.wants_to_donate_blood
                        ? " (রক্তদাতা নেটওয়ার্কে যুক্ত)"
                        : ""}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {form.photo_url && (
              <div className="flex shrink-0 flex-col items-center">
                <div className="h-36 w-32 overflow-hidden rounded-lg border-2 border-[#006A4E]/60 bg-slate-50 p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={form.photo_url}
                    alt={receipt.fullName}
                    className="h-full w-full rounded object-cover"
                  />
                </div>
                <span className="mt-1 text-[10px] font-bold text-slate-500">
                  আবেদনকারীর ছবি
                </span>
              </div>
            )}
          </section>

          {/* Tracking Box */}
          <section className="mt-5 rounded-lg border border-dashed border-[#006A4E]/50 bg-[#F4F9F6] px-4 py-3.5 text-xs">
            <div className="font-extrabold text-[#004D38]">
              আবেদন যাচাই ও ট্র্যাকিং লিংক
            </div>
            <p className="mt-1 text-slate-700">
              নিচের লিংকে প্রবেশ করে আপনার আবেদন আইডি{" "}
              <span className="font-mono font-black text-[#003F2D]">
                {receipt.applicationId}
              </span>{" "}
              দিয়ে যেকোনো সময় আবেদনের সর্বশেষ অবস্থা দেখতে পারবেন:
            </p>
            <div className="mt-1.5 break-all rounded border border-[#D7E4DE] bg-white px-3 py-1.5 font-mono text-[11px] font-bold text-[#004D38]">
              {receipt.trackingUrl}
            </div>
          </section>

          {/* Privacy & Official Footer */}
          <footer className="mt-8 border-t border-slate-300 pt-3 text-center text-[11px] leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-700">
              যাচাই-বাছাই শেষে আপনাকে জানানো হবে। • ব্যক্তিগত তথ্য সুরক্ষিত।
            </p>
            <p className="mt-1 text-[10px] text-slate-500">
              ডিজিটালভাবে প্রস্তুতকৃত নিশ্চিতকরণ কপি — কোনো স্বাক্ষরের প্রয়োজন নেই। • © ২০২৬ জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি।
            </p>
          </footer>
        </article>
      </>
    );
  }

  return (
    <div className="space-y-4">
      {/* Compact Segmented Mode Switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#D7E4DE] bg-white p-1.5 shadow-2xs sm:inline-grid sm:w-auto sm:grid-cols-2">
        <span className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#05513A] px-4 py-2 text-xs font-extrabold text-white sm:text-sm">
          <User className="h-3.5 w-3.5" />
          <span>নতুন আবেদন</span>
        </span>
        <Link
          href="/join/track"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-[#F4F8F6] hover:text-[#044532] sm:text-sm"
        >
          <Search className="h-3.5 w-3.5" />
          <span>আবেদন ট্র্যাক</span>
        </Link>
      </div>

      {/* Main Clean Single-Surface Application Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="overflow-hidden rounded-2xl border border-[#D7E4DE] bg-white shadow-sm sm:rounded-3xl"
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#05513A] via-emerald-500 to-[#C82834]" />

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

        {/* Compact 3-Step Visual Context Strip */}
        <div className="grid grid-cols-3 divide-x divide-[#E7F0EC] border-b border-[#E7F0EC] bg-[#F7FAF8] text-center text-[11px] font-bold text-[#044532] sm:text-xs">
          <div className="flex items-center justify-center gap-1.5 py-2.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#05513A] text-[10px] text-white">
              ১
            </span>
            <span>ব্যক্তিগত ও ছবি</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 py-2.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#05513A] text-[10px] text-white">
              ২
            </span>
            <span>যোগাযোগ ও ওয়ার্ড</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 py-2.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#05513A] text-[10px] text-white">
              ৩
            </span>
            <span>পেশা ও জমা</span>
          </div>
        </div>

        <div className="divide-y divide-[#E7F0EC]">
          {globalError && (
            <div className="px-4 pt-4 sm:px-7">
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#C82834]/30 bg-red-50 p-3 text-xs font-semibold text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C82834]" />
                <span>{globalError}</span>
              </div>
            </div>
          )}

          {/* Step 1: Photo & Personal Info */}
          <section className="space-y-4 p-4 sm:p-7">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#033F2D] sm:text-base">
              <User className="h-4 w-4 text-[#05513A]" />
              <h2>ব্যক্তিগত তথ্য ও ছবি</h2>
            </div>

            {/* Compact Photo Picker */}
            <div
              className={`flex items-center gap-3.5 rounded-2xl border p-3 transition sm:gap-4 sm:p-3.5 ${
                fieldErrors.photo_url || photoError
                  ? "border-[#C82834] bg-red-50/30"
                  : form.photo_url
                    ? "border-emerald-300 bg-emerald-50/40"
                    : "border-dashed border-[#05513A]/35 bg-[#F8FBFA]"
              }`}
            >
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D7E4DE] bg-white sm:h-22 sm:w-22">
                {form.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.photo_url}
                    alt="আবেদনকারীর ছবি"
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <Camera className="h-7 w-7 text-[#05513A]/40" />
                )}
                {photoUploading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                    <Loader2 className="h-5 w-5 animate-spin" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-extrabold text-[#0D1B16] sm:text-sm">
                    ছবি আপলোড <span className="text-[#C82834]">*</span>
                  </span>
                  <span className="text-[11px] text-slate-500">
                    JPG / PNG / WebP
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  id="applicant-photo-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={photoUploading}
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="upload-photo-btn"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#05513A] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#033F2D] disabled:opacity-60"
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
                          {form.photo_url ? "পরিবর্তন করুন" : "ছবি নির্বাচন করুন"}
                        </span>
                      </>
                    )}
                  </button>
                  {form.photo_url && !photoUploading && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>সংযুক্ত</span>
                    </span>
                  )}
                </div>

                {(photoError || fieldErrors.photo_url) && (
                  <p className="text-[11px] font-semibold text-[#C82834]">
                    {photoError || fieldErrors.photo_url}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="full_name"
                  className="mb-1 block text-xs font-bold text-[#0D1B16]"
                >
                  পূর্ণ নাম <span className="text-[#C82834]">*</span>
                </label>
                <input
                  id="full_name"
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => updateField("full_name", e.target.value)}
                  placeholder="আপনার পূর্ণ নাম"
                  className={inputClass(Boolean(fieldErrors.full_name))}
                />
                {fieldErrors.full_name && (
                  <p className="mt-1 text-xs font-semibold text-[#C82834]">
                    {fieldErrors.full_name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="father_name"
                  className="mb-1 flex items-center justify-between text-xs font-bold text-[#0D1B16]"
                >
                  <span>পিতার নাম</span>
                  <span className="font-normal text-slate-400">ঐচ্ছিক</span>
                </label>
                <input
                  id="father_name"
                  type="text"
                  value={form.father_name}
                  onChange={(e) => updateField("father_name", e.target.value)}
                  placeholder="পিতার নাম"
                  className={inputClass(false)}
                />
              </div>

              <div>
                <label
                  htmlFor="mother_name"
                  className="mb-1 flex items-center justify-between text-xs font-bold text-[#0D1B16]"
                >
                  <span>মাতার নাম</span>
                  <span className="font-normal text-slate-400">ঐচ্ছিক</span>
                </label>
                <input
                  id="mother_name"
                  type="text"
                  value={form.mother_name}
                  onChange={(e) => updateField("mother_name", e.target.value)}
                  placeholder="মাতার নাম"
                  className={inputClass(false)}
                />
              </div>

              <div>
                <label
                  htmlFor="date_of_birth"
                  className="mb-1 block text-xs font-bold text-[#0D1B16]"
                >
                  জন্মতারিখ <span className="text-[#C82834]">*</span>
                </label>
                <input
                  id="date_of_birth"
                  type="date"
                  required
                  value={form.date_of_birth}
                  onChange={(e) => updateField("date_of_birth", e.target.value)}
                  className={inputClass(
                    Boolean(fieldErrors.date_of_birth || isUnder18)
                  )}
                />
                {fieldErrors.date_of_birth && (
                  <p className="mt-1 text-xs font-semibold text-[#C82834]">
                    {fieldErrors.date_of_birth}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#0D1B16]">
                  বয়স
                </label>
                <div
                  data-testid="calculated-age-box"
                  className={`flex min-h-[42px] items-center rounded-xl border px-3.5 text-sm font-bold ${
                    computedAge === null
                      ? "border-[#E1ECE7] bg-slate-50 text-slate-400"
                      : isUnder18
                        ? "border-[#C82834]/35 bg-red-50 text-[#B21F2A]"
                        : "border-emerald-200 bg-emerald-50 text-[#033F2D]"
                  }`}
                >
                  {computedAge === null
                    ? "স্বয়ংক্রিয় হিসাব"
                    : `${toBengaliDigits(computedAge)} বছর ${
                        isUnder18 ? "(১৮ বছরের কম)" : "✓"
                      }`}
                </div>
              </div>

              {isUnder18 && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[#C82834]/30 bg-red-50 p-3 text-xs font-semibold text-red-900 sm:col-span-2"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#C82834]" />
                  <span>সদস্যপদের জন্য বয়স কমপক্ষে ১৮ বছর হতে হবে।</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="identity_type"
                  className="mb-1 block text-xs font-bold text-[#0D1B16]"
                >
                  NID / জন্ম নিবন্ধন{" "}
                  <span className="font-normal text-slate-400">(ঐচ্ছিক)</span>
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
                  className={inputClass(false)}
                >
                  <option value="none">নির্বাচন করুন</option>
                  <option value="nid">জাতীয় পরিচয়পত্র (NID)</option>
                  <option value="brc">জন্ম নিবন্ধন (BRC)</option>
                </select>
              </div>

              {form.identity_type !== "none" && (
                <div>
                  <label
                    htmlFor="identity_number"
                    className="mb-1 block text-xs font-bold text-[#0D1B16]"
                  >
                    {form.identity_type === "nid" ? "NID নম্বর" : "BRC নম্বর"}
                  </label>
                  <input
                    id="identity_number"
                    type="text"
                    inputMode="numeric"
                    value={form.identity_number}
                    onChange={(e) =>
                      updateField("identity_number", e.target.value)
                    }
                    placeholder="নম্বর লিখুন"
                    className={inputClass(Boolean(fieldErrors.identity_number))}
                  />
                  {fieldErrors.identity_number && (
                    <p className="mt-1 text-xs font-semibold text-[#C82834]">
                      {fieldErrors.identity_number}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="blood_group"
                  className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#0D1B16]"
                >
                  <Droplets className="h-3.5 w-3.5 text-[#C82834]" />
                  <span>
                    রক্তের গ্রুপ{" "}
                    <span className="font-normal text-slate-400">(ঐচ্ছিক)</span>
                  </span>
                </label>
                <select
                  id="blood_group"
                  value={form.blood_group}
                  onChange={(e) =>
                    updateField("blood_group", e.target.value as BloodGroup | "")
                  }
                  className={inputClass(Boolean(fieldErrors.blood_group))}
                >
                  <option value="">নির্বাচন করুন</option>
                  {BLOOD_GROUP_OPTIONS.map((bg) => (
                    <option key={bg.value} value={bg.value}>
                      {bg.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.blood_group && (
                  <p className="mt-1 text-xs font-semibold text-[#C82834]">
                    {fieldErrors.blood_group}
                  </p>
                )}
              </div>

              {form.blood_group && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 sm:col-span-2">
                  <input
                    id="wants_to_donate_blood"
                    type="checkbox"
                    checked={form.wants_to_donate_blood}
                    onChange={(e) =>
                      updateField("wants_to_donate_blood", e.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#C82834]"
                  />
                  <label
                    htmlFor="wants_to_donate_blood"
                    className="cursor-pointer text-xs leading-snug text-rose-950"
                  >
                    <span className="font-bold">
                      জরুরি রক্তদান নেটওয়ার্কে যুক্ত হতে চাই ({form.blood_group})
                    </span>
                    <span className="mt-0.5 block text-[11px] text-rose-900/75">
                      প্রয়োজনে সমন্বয়ক যোগাযোগ করবেন — নম্বর পাবলিক ওয়েবসাইটে প্রকাশ হবে না।
                    </span>
                  </label>
                </div>
              )}
            </div>
          </section>

          {/* Step 2: Contact & Ward */}
          <section className="space-y-4 p-4 sm:p-7">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#033F2D] sm:text-base">
              <MapPin className="h-4 w-4 text-[#05513A]" />
              <h2>যোগাযোগ ও ওয়ার্ড</h2>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="mobile"
                  className="mb-1 block text-xs font-bold text-[#0D1B16]"
                >
                  মোবাইল নম্বর <span className="text-[#C82834]">*</span>
                </label>
                <input
                  id="mobile"
                  type="tel"
                  inputMode="tel"
                  required
                  value={form.mobile}
                  onChange={(e) => updateField("mobile", e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className={inputClass(Boolean(fieldErrors.mobile))}
                />
                {fieldErrors.mobile && (
                  <p className="mt-1 text-xs font-semibold text-[#C82834]">
                    {fieldErrors.mobile}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-1 flex items-center justify-between text-xs font-bold text-[#0D1B16]"
                >
                  <span>ইমেইল</span>
                  <span className="font-normal text-slate-400">ঐচ্ছিক</span>
                </label>
                <input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="example@email.com"
                  className={inputClass(Boolean(fieldErrors.email))}
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-xs font-semibold text-[#C82834]">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              {/* Compact WhatsApp Segmented Options */}
              <div className="space-y-2 sm:col-span-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0D1B16]">
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                  <span>হোয়াটসঅ্যাপ</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: "same" as const, label: "একই নম্বর" },
                    { value: "other" as const, label: "ভিন্ন নম্বর" },
                    { value: "none" as const, label: "নেই" },
                  ].map((opt) => {
                    const selected = form.whatsapp_mode === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold transition ${
                          selected
                            ? "border-[#05513A] bg-[#05513A]/10 text-[#033F2D]"
                            : "border-[#D7E4DE] bg-[#F8FBFA] text-slate-600 hover:border-[#05513A]/40"
                        }`}
                      >
                        <input
                          type="radio"
                          name="whatsapp_mode"
                          value={opt.value}
                          checked={selected}
                          onChange={() =>
                            updateField("whatsapp_mode", opt.value)
                          }
                          className="h-3.5 w-3.5 accent-[#05513A]"
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>

                {form.whatsapp_mode === "other" && (
                  <div className="pt-1 sm:max-w-xs">
                    <input
                      id="whatsapp_number"
                      type="tel"
                      inputMode="tel"
                      value={form.whatsapp_number}
                      onChange={(e) =>
                        updateField("whatsapp_number", e.target.value)
                      }
                      placeholder="হোয়াটসঅ্যাপ নম্বর (01XXXXXXXXX)"
                      className={inputClass(
                        Boolean(fieldErrors.whatsapp_number)
                      )}
                    />
                    {fieldErrors.whatsapp_number && (
                      <p className="mt-1 text-xs font-semibold text-[#C82834]">
                        {fieldErrors.whatsapp_number}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="ward"
                  className="mb-1 block text-xs font-bold text-[#0D1B16]"
                >
                  ওয়ার্ড <span className="text-[#C82834]">*</span>
                </label>
                <select
                  id="ward"
                  required
                  value={form.ward}
                  onChange={(e) =>
                    updateField("ward", e.target.value as MembershipWard | "")
                  }
                  className={inputClass(Boolean(fieldErrors.ward))}
                >
                  <option value="">ওয়ার্ড নির্বাচন করুন</option>
                  {MEMBERSHIP_WARD_OPTIONS.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.ward && (
                  <p className="mt-1 text-xs font-semibold text-[#C82834]">
                    {fieldErrors.ward}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="area_name"
                  className="mb-1 block text-xs font-bold text-[#0D1B16]"
                >
                  এলাকা <span className="text-[#C82834]">*</span>
                </label>
                <input
                  id="area_name"
                  type="text"
                  required
                  value={form.area_name}
                  onChange={(e) => updateField("area_name", e.target.value)}
                  placeholder="যেমন: কালামিয়ার বাজার"
                  className={inputClass(Boolean(fieldErrors.area_name))}
                />
                {fieldErrors.area_name && (
                  <p className="mt-1 text-xs font-semibold text-[#C82834]">
                    {fieldErrors.area_name}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="present_address"
                  className="mb-1 block text-xs font-bold text-[#0D1B16]"
                >
                  বর্তমান ঠিকানা <span className="text-[#C82834]">*</span>
                </label>
                <textarea
                  id="present_address"
                  rows={2}
                  required
                  value={form.present_address}
                  onChange={(e) =>
                    updateField("present_address", e.target.value)
                  }
                  placeholder="বাসা/রোড, বাকলিয়া, চট্টগ্রাম"
                  className={inputClass(Boolean(fieldErrors.present_address))}
                />
                {fieldErrors.present_address && (
                  <p className="mt-1 text-xs font-semibold text-[#C82834]">
                    {fieldErrors.present_address}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Step 3: Profession & Interest */}
          <section className="space-y-4 p-4 sm:p-7">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#033F2D] sm:text-base">
              <Briefcase className="h-4 w-4 text-[#05513A]" />
              <h2>পেশা ও আগ্রহ</h2>
            </div>

            <div className="sm:max-w-sm">
              <label
                htmlFor="profession"
                className="mb-1 block text-xs font-bold text-[#0D1B16]"
              >
                পেশা <span className="text-[#C82834]">*</span>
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
                className={inputClass(Boolean(fieldErrors.profession))}
              >
                <option value="">পেশা নির্বাচন করুন</option>
                {MEMBERSHIP_PROFESSION_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
              {fieldErrors.profession && (
                <p className="mt-1 text-xs font-semibold text-[#C82834]">
                  {fieldErrors.profession}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#0D1B16]">
                আগ্রহের ক্ষেত্র <span className="text-[#C82834]">*</span>
              </label>
              <div className="grid gap-2 sm:grid-cols-3">
                {MEMBERSHIP_INTEREST_OPTIONS.map((opt) => {
                  const selected = form.interested_in === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition sm:text-sm ${
                        selected
                          ? "border-[#05513A] bg-[#05513A]/10 text-[#033F2D] ring-1 ring-[#05513A]/40"
                          : "border-[#D7E4DE] bg-[#F8FBFA] text-slate-700 hover:border-[#05513A]/40"
                      }`}
                    >
                      <input
                        type="radio"
                        name="interested_in"
                        value={opt.value}
                        checked={selected}
                        onChange={() => updateField("interested_in", opt.value)}
                        className="h-4 w-4 accent-[#05513A]"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
              {fieldErrors.interested_in && (
                <p className="text-xs font-semibold text-[#C82834]">
                  {fieldErrors.interested_in}
                </p>
              )}
            </div>
          </section>

          {/* Compact Consent & Submit Footer */}
          <section className="space-y-4 bg-[#F5F9F7] p-4 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:space-y-0 sm:px-7 sm:py-5">
            <div className="space-y-1">
              <div className="flex items-start gap-2.5">
                <input
                  id="consent_accepted"
                  type="checkbox"
                  checked={form.consent_accepted}
                  onChange={(e) =>
                    updateField("consent_accepted", e.target.checked)
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#05513A]"
                />
                <label
                  htmlFor="consent_accepted"
                  className="text-xs leading-relaxed text-slate-700 sm:text-sm"
                >
                  প্রদত্ত সকল তথ্য সঠিক এবং যাচাইয়ের জন্য সংরক্ষণে সম্মত আছি।{" "}
                  <Link
                    href="/privacy"
                    target="_blank"
                    className="font-bold text-[#05513A] underline underline-offset-2 hover:text-[#C82834]"
                  >
                    গোপনীয়তা নীতি
                  </Link>{" "}
                  <span className="text-[#C82834]">*</span>
                </label>
              </div>
              {fieldErrors.consent_accepted && (
                <p className="pl-6 text-xs font-semibold text-[#C82834]">
                  {fieldErrors.consent_accepted}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || photoUploading || isUnder18}
              data-testid="membership-submit-btn"
              className="inline-flex min-h-[46px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#05513A] px-7 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#033F2D] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>জমা হচ্ছে...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>আবেদন জমা দিন</span>
                </>
              )}
            </button>
          </section>
        </div>
      </form>
    </div>
  );
}
