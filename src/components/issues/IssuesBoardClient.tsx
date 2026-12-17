"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import {
  CITIZEN_ISSUE_CATEGORIES,
  CITIZEN_ISSUE_STATUS_META,
  getIssueWardLabelBn,
  ISSUE_WARD_OPTIONS,
  type PublicCitizenIssue,
} from "@/lib/issues/constants";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";
import { EmptyStateCard } from "@/components/ui/StateBlocks";

export function IssuesBoardClient({
  issues,
}: {
  issues: PublicCitizenIssue[];
}) {
  const [wardFilter, setWardFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [activeIssue, setActiveIssue] = useState<PublicCitizenIssue | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  // Submission state
  const [form, setForm] = useState({
    ward: "ward_17",
    category: CITIZEN_ISSUE_CATEGORIES[0] as string,
    title: "",
    area_name: "",
    description: "",
    before_photo_url: "",
    reporter_name: "",
    reporter_phone: "",
  });
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedTrackingId, setSubmittedTrackingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (!activeIssue && !reportOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveIssue(null);
        setReportOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [activeIssue, reportOpen]);

  const stats = useMemo(() => {
    const received = issues.filter((i) => i.status === "received").length;
    const inProgress = issues.filter((i) => i.status === "in_progress").length;
    const resolved = issues.filter((i) => i.status === "resolved").length;
    return { total: issues.length, received, inProgress, resolved };
  }, [issues]);

  const filtered = useMemo(() => {
    return issues.filter((item) => {
      if (wardFilter !== "all" && item.ward !== wardFilter) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      return true;
    });
  }, [issues, wardFilter, statusFilter]);

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setFormError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/issues/upload-photo", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        url?: string;
        message?: string;
      } | null;
      if (!res.ok || !json?.success || !json.url) {
        setFormError(json?.message || "ছবি আপলোড করা যায়নি।");
        return;
      }
      setForm((prev) => ({ ...prev, before_photo_url: json.url! }));
    } catch {
      setFormError("ছবি আপলোডে নেটওয়ার্ক সমস্যা হয়েছে।");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/issues/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        tracking_id?: string;
        message?: string;
      } | null;
      if (!res.ok || !json?.success || !json.tracking_id) {
        setFormError(json?.message || "অভিযোগ জমা দেওয়া যায়নি।");
        return;
      }
      setSubmittedTrackingId(json.tracking_id);
      setForm({
        ward: "ward_17",
        category: CITIZEN_ISSUE_CATEGORIES[0],
        title: "",
        area_name: "",
        description: "",
        before_photo_url: "",
        reporter_name: "",
        reporter_phone: "",
      });
    } catch {
      setFormError("সার্ভার সংযোগে সমস্যা হয়েছে। পরে আবার চেষ্টা করুন।");
    } finally {
      setSubmitting(false);
    }
  };

  const openReportModal = () => {
    setFormError(null);
    setSubmittedTrackingId(null);
    setCopiedId(false);
    setReportOpen(true);
  };

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Top CTA + Compact Civic Stats */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3 lg:col-span-8">
          {[
            { label: "মোট প্রকাশিত", value: stats.total, tone: "border-[#DBE7E1] bg-white text-[#003B2A]" },
            { label: "গৃহীত", value: stats.received, tone: "border-amber-200 bg-amber-50/70 text-amber-800" },
            { label: "উদ্যোগ চলছে", value: stats.inProgress, tone: "border-sky-200 bg-sky-50/70 text-sky-800" },
            { label: "সমাধান হয়েছে", value: stats.resolved, tone: "border-emerald-200 bg-emerald-50/80 text-emerald-800" },
          ].map((item) => (
            <div
              key={item.label}
              className={`rounded-2xl border p-3.5 shadow-2xs sm:p-4 ${item.tone}`}
            >
              <div className="text-2xl font-extrabold tabular-nums sm:text-3xl">
                {toBengaliDigits(item.value)}
              </div>
              <div className="mt-0.5 text-[11px] font-bold opacity-85 sm:text-xs">
                {item.label}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-2xl bg-gradient-to-br from-[#003325] to-[#005941] p-4 text-white shadow-md sm:p-5 lg:col-span-4">
          <p className="text-xs leading-relaxed text-emerald-50/95 sm:text-sm">
            জলাবদ্ধতা, ভাঙা সড়ক, বর্জ্য বা সড়কবাতির সমস্যা আমাদের জানান—আপনার পরিচয়
            গোপন রেখে সমাধানের উদ্যোগ নেওয়া হবে।
          </p>
          <button
            type="button"
            onClick={openReportModal}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E63946] to-[#C81E2B] px-4 py-2.5 text-xs font-extrabold text-white shadow-md transition hover:brightness-110 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>আপনার এলাকার সমস্যা জানান</span>
          </button>
        </div>
      </div>

      {/* Ward & Status Filters */}
      <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-3.5 sm:p-4">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          <button
            type="button"
            onClick={() => setWardFilter("all")}
            className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              wardFilter === "all"
                ? "bg-[#004D38] text-white"
                : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E]"
            }`}
          >
            সব ওয়ার্ড
          </button>
          {ISSUE_WARD_OPTIONS.map((w) => (
            <button
              key={w.value}
              type="button"
              onClick={() => setWardFilter(w.value)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                wardFilter === w.value
                  ? "bg-[#004D38] text-white"
                  : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E]"
              }`}
            >
              {w.labelBn}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-[#DBE7E1]/80 pt-3">
          {(
            [
              { id: "all", label: "সব অবস্থা" },
              { id: "received", label: "গৃহীত" },
              { id: "in_progress", label: "উদ্যোগ নেওয়া হয়েছে" },
              { id: "resolved", label: "সমাধান হয়েছে" },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                statusFilter === st.id
                  ? "bg-[#E63946] text-white"
                  : "bg-white text-slate-600 hover:bg-emerald-50"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Issue Cards Grid */}
      {filtered.length === 0 ? (
        <EmptyStateCard
          icon={<Wrench className="h-6 w-6" />}
          title="এই মুহূর্তে কোনো প্রকাশিত নাগরিক সমস্যা নেই"
          description="বাকলিয়া থানার ১৭, ১৮, ১৯ বা ৩৫ নং ওয়ার্ডের যেকোনো জনদুর্ভোগ জানাতে ওপরের 'আপনার এলাকার সমস্যা জানান' বাটনে ক্লিক করুন।"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((issue) => {
            const st = CITIZEN_ISSUE_STATUS_META[issue.status] ?? CITIZEN_ISSUE_STATUS_META.received;
            const thumb = issue.after_photo_url || issue.before_photo_url;
            return (
              <article
                key={issue.id}
                role="button"
                tabIndex={0}
                onClick={() => setActiveIssue(issue)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveIssue(issue);
                  }
                }}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-2xs transition hover:-translate-y-1 hover:border-[#006A4E]/50 hover:shadow-lg"
              >
                {thumb && (
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={optimizeCloudinaryUrl(thumb, 640)}
                      alt={issue.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    {issue.before_photo_url && issue.after_photo_url && (
                      <span className="absolute right-2.5 top-2.5 rounded-full bg-emerald-600/95 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                        আগে/পরে ছবি আছে
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-1 flex-col gap-2.5 p-4">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-bold ${st.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${st.dotClass}`} />
                      {st.labelBn}
                    </span>
                    <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 font-bold text-[#004D38]">
                      {getIssueWardLabelBn(issue.ward)}
                    </span>
                  </div>

                  <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-[#0D1B16] group-hover:text-[#006A4E]">
                    {issue.title}
                  </h3>

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E63946]" />
                    <span className="truncate">{issue.area_name}</span>
                  </div>

                  {issue.resolution_note && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs leading-relaxed text-[#003B2A]">
                      <strong className="font-bold">উদ্যোগ:</strong>{" "}
                      <span className="line-clamp-2">{issue.resolution_note}</span>
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                    <span>{issue.category}</span>
                    <span className="font-mono font-bold text-[#004D38]">
                      {issue.tracking_id}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Report Issue Modal */}
      {reportOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-2.5 backdrop-blur-xs sm:p-5"
            onClick={() => setReportOpen(false)}
          >
            <div
              className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[#DBE7E1] bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#003325] to-[#005941] px-5 py-4 text-white">
                <div>
                  <h3 className="text-base font-extrabold sm:text-lg">
                    আপনার এলাকার সমস্যা জানান
                  </h3>
                  <p className="text-[11px] text-emerald-100">
                    ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫ • পরিচয় সম্পূর্ণ গোপন থাকবে
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  aria-label="বন্ধ করুন"
                  className="rounded-full bg-white/15 p-1.5 text-white hover:bg-[#E63946]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                {submittedTrackingId ? (
                  <div className="space-y-4 py-4 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-[#006A4E]">
                      <CheckCircle2 className="h-8 w-8" />
                    </div>
                    <h4 className="text-lg font-extrabold text-[#003B2A]">
                      ধন্যবাদ! অভিযোগটি গৃহীত হয়েছে
                    </h4>
                    <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                      যাচাই-বাছাই শেষে সমাধান উদ্যোগসহ এটি পাবলিক বোর্ডে প্রকাশ করা হবে।
                      ট্র্যাকিং নম্বরটি সংরক্ষণ করে রাখুন:
                    </p>
                    <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-[#F4F8F6] px-4 py-2.5">
                      <span className="font-mono text-base font-extrabold text-[#004D38]">
                        {submittedTrackingId}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyId(submittedTrackingId)}
                        className="rounded-lg bg-[#006A4E] p-1.5 text-white"
                      >
                        {copiedId ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </button>
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => setReportOpen(false)}
                        className="rounded-xl bg-[#004D38] px-6 py-2.5 text-xs font-bold text-white"
                      >
                        বন্ধ করুন
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-3.5 text-xs sm:text-sm">
                    {formError && (
                      <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-900">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
                        <span>{formError}</span>
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-bold">ওয়ার্ড *</label>
                        <select
                          value={form.ward}
                          onChange={(e) => setForm({ ...form, ward: e.target.value })}
                          className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2"
                        >
                          {ISSUE_WARD_OPTIONS.map((w) => (
                            <option key={w.value} value={w.value}>
                              {w.labelBn}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-bold">সমস্যার ধরন *</label>
                        <select
                          value={form.category}
                          onChange={(e) => setForm({ ...form, category: e.target.value })}
                          className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2"
                        >
                          {CITIZEN_ISSUE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block font-bold">সংক্ষিপ্ত শিরোনাম *</label>
                      <input
                        type="text"
                        required
                        minLength={5}
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        placeholder="যেমন: কেবি আমান আলী রোডে জলাবদ্ধতা"
                        className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-bold">এলাকা / সড়ক / লেনের নাম *</label>
                      <input
                        type="text"
                        required
                        value={form.area_name}
                        onChange={(e) => setForm({ ...form, area_name: e.target.value })}
                        placeholder="যেমন: মিঞাখান নগর, স্কুলের পাশে"
                        className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-bold">বিস্তারিত বিবরণ *</label>
                      <textarea
                        rows={3}
                        required
                        minLength={10}
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        placeholder="সমস্যাটি কতদিন ধরে আছে এবং সাধারণ মানুষের কী ভোগান্তি হচ্ছে..."
                        className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2"
                      />
                    </div>

                    {/* Optional Issue Photo */}
                    <div>
                      <label className="mb-1 block font-bold">
                        সমস্যার ছবি (ঐচ্ছিক, সর্বোচ্চ ৩ MB)
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#006A4E]/30 bg-[#F4F8F6] px-3.5 py-2 text-xs font-bold text-[#004D38] hover:bg-emerald-50">
                          {uploading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Camera className="h-4 w-4" />
                          )}
                          <span>{uploading ? "আপলোড হচ্ছে..." : "ছবি নির্বাচন করুন"}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            disabled={uploading}
                            onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
                          />
                        </label>
                        {form.before_photo_url && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#006A4E]">
                            <CheckCircle2 className="h-4 w-4" /> ছবি যুক্ত হয়েছে
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Optional Private Contact */}
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#004D38]">
                        <ShieldCheck className="h-4 w-4 shrink-0 text-[#006A4E]" />
                        <span>ঐচ্ছিক যোগাযোগ (পাবলিক বোর্ডে কখনোই দেখানো হবে না)</span>
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <input
                          type="text"
                          value={form.reporter_name}
                          onChange={(e) => setForm({ ...form, reporter_name: e.target.value })}
                          placeholder="আপনার নাম (ঐচ্ছিক)"
                          className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs"
                        />
                        <input
                          type="tel"
                          inputMode="tel"
                          value={form.reporter_phone}
                          onChange={(e) => setForm({ ...form, reporter_phone: e.target.value })}
                          placeholder="মোবাইল 01XXXXXXXXX (ঐচ্ছিক)"
                          className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setReportOpen(false)}
                        className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                      >
                        বাতিল
                      </button>
                      <button
                        type="submit"
                        disabled={submitting || uploading}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-5 py-2 text-xs font-bold text-white hover:bg-[#004D38] disabled:opacity-60"
                      >
                        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                        <span>জমা দিন</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Issue Details Modal (with Before/After photos!) */}
      {activeIssue &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-2.5 backdrop-blur-xs sm:p-5"
            onClick={() => setActiveIssue(null)}
          >
            <div
              className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#DBE7E1] bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 bg-[#F4F8F6] px-5 py-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-bold ${
                        (CITIZEN_ISSUE_STATUS_META[activeIssue.status] ??
                          CITIZEN_ISSUE_STATUS_META.received).badgeClass
                      }`}
                    >
                      {(CITIZEN_ISSUE_STATUS_META[activeIssue.status] ??
                        CITIZEN_ISSUE_STATUS_META.received).labelBn}
                    </span>
                    <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 font-bold text-[#004D38]">
                      {getIssueWardLabelBn(activeIssue.ward)}
                    </span>
                    <span className="font-mono text-slate-500">{activeIssue.tracking_id}</span>
                  </div>
                  <h3 className="text-base font-extrabold text-[#0D1B16] sm:text-xl">
                    {activeIssue.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveIssue(null)}
                  aria-label="বন্ধ করুন"
                  className="shrink-0 rounded-full bg-white p-1.5 text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#004D38]">
                    <MapPin className="h-3.5 w-3.5 text-[#E63946]" />
                    {activeIssue.area_name}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#006A4E]" />
                    {formatBengaliDate(activeIssue.created_at)}
                  </span>
                  <span>{activeIssue.category}</span>
                </div>

                <p className="whitespace-pre-line leading-relaxed text-slate-700">
                  {activeIssue.description}
                </p>

                {(activeIssue.before_photo_url || activeIssue.after_photo_url) && (
                  <div className={`grid gap-3 ${activeIssue.before_photo_url && activeIssue.after_photo_url ? "sm:grid-cols-2" : ""}`}>
                    {activeIssue.before_photo_url && (
                      <div className="overflow-hidden rounded-2xl border border-[#DBE7E1]">
                        <div className="bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800">
                          পূর্বের অবস্থা
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={optimizeCloudinaryUrl(activeIssue.before_photo_url, 900)}
                          alt="পূর্বের অবস্থা"
                          className="max-h-72 w-full object-cover"
                        />
                      </div>
                    )}
                    {activeIssue.after_photo_url && (
                      <div className="overflow-hidden rounded-2xl border border-emerald-200">
                        <div className="bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
                          উদ্যোগ / সমাধানের পর
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={optimizeCloudinaryUrl(activeIssue.after_photo_url, 900)}
                          alt="সমাধানের পর"
                          className="max-h-72 w-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                )}

                {activeIssue.resolution_note && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs leading-relaxed text-[#003B2A] sm:text-sm">
                    <div className="mb-1 font-extrabold text-[#006A4E]">
                      এনসিপি বাকলিয়া থানা কমিটির উদ্যোগ / আপডেট
                    </div>
                    <p className="whitespace-pre-line">{activeIssue.resolution_note}</p>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
