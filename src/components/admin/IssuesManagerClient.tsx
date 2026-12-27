"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Search,
  Trash2,
  User,
  Wrench,
  X,
} from "lucide-react";
import {
  CITIZEN_ISSUE_STATUS_META,
  getIssueWardLabelBn,
  type AdminCitizenIssue,
  type CitizenIssueStatus,
} from "@/lib/issues/constants";
import {
  deleteCitizenIssueAction,
  updateCitizenIssueAction,
} from "@/app/actions/issues";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

export function IssuesManagerClient({
  issues,
  isSuperAdmin,
}: {
  issues: AdminCitizenIssue[];
  isSuperAdmin: boolean;
}) {
  const router = useRouter();
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? String(n) : toBengaliDigits(n));
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState<"all" | "pending_review" | "public" | "resolved">("all");
  const [query, setQuery] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [editing, setEditing] = useState<AdminCitizenIssue | null>(null);
  const [form, setForm] = useState<{
    status: CitizenIssueStatus;
    is_public: boolean;
    resolution_note: string;
    after_photo_url: string;
    admin_note: string;
  }>({
    status: "received",
    is_public: false,
    resolution_note: "",
    after_photo_url: "",
    admin_note: "",
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return issues.filter((item) => {
      if (filter === "pending_review" && item.is_public) return false;
      if (filter === "public" && !item.is_public) return false;
      if (filter === "resolved" && item.status !== "resolved") return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.tracking_id.toLowerCase().includes(q) ||
        item.area_name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.reporter_name ?? "").toLowerCase().includes(q) ||
        (item.reporter_phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [issues, filter, query]);

  const openEdit = (item: AdminCitizenIssue) => {
    setEditing(item);
    setForm({
      status: item.status,
      is_public: item.is_public,
      resolution_note: item.resolution_note ?? "",
      after_photo_url: item.after_photo_url ?? "",
      admin_note: item.admin_note ?? "",
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    startTransition(async () => {
      const res = await updateCitizenIssueAction({
        id: editing.id,
        ...form,
      });
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        setEditing(null);
        router.refresh();
      }
    });
  };

  const handleDelete = (item: AdminCitizenIssue) => {
    if (!window.confirm(`"${item.title}" অভিযোগটি স্থায়ীভাবে মুছে ফেলবেন?`)) return;
    startTransition(async () => {
      const res = await deleteCitizenIssueAction(item.id);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      {/* Compact Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#004D38] text-white">
            <Wrench className="h-4 w-4" />
          </span>
          <h2 className="text-base font-extrabold text-[#0D1B16] sm:text-lg">
            {isEn
              ? `Citizen Issues Board (${fmt(issues.length)})`
              : `নাগরিক সমস্যা বোর্ড (${fmt(issues.length)})`}
          </h2>
        </div>

        <a
          href="/issues"
          target="_blank"
          rel="noreferrer"
          className="rounded-xl border border-[#DBE7E1] bg-white px-3 py-1.5 text-xs font-bold text-[#004D38] hover:border-[#006A4E]"
        >
          {isEn ? "View Public Board →" : "পাবলিক বোর্ড দেখুন →"}
        </a>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <span>{feedback.msg}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2 rounded-2xl border border-[#DBE7E1] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: isEn ? "All" : "সব" },
              { id: "pending_review", label: isEn ? "Unpublished" : "অপ্রকাশিত" },
              { id: "public", label: isEn ? "Public" : "পাবলিক" },
              { id: "resolved", label: isEn ? "Resolved" : "সমাধান হয়েছে" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                filter === tab.id
                  ? "bg-[#004D38] text-white"
                  : "border border-[#DBE7E1] bg-[#F4F8F6] text-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isEn
                ? "Tracking ID, area, or name..."
                : "ট্র্যাকিং, এলাকা বা নাম..."
            }
            className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] py-1.5 pl-8 pr-3 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
          />
        </div>
      </div>

      {/* Issue List */}
      <div className="divide-y divide-slate-100 rounded-2xl border border-[#DBE7E1] bg-white shadow-2xs">
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            {isEn
              ? "No citizen issues found."
              : "কোনো নাগরিক সমস্যা পাওয়া যায়নি।"}
          </div>
        ) : (
          filtered.map((item) => {
            const st = CITIZEN_ISSUE_STATUS_META[item.status] ?? CITIZEN_ISSUE_STATUS_META.received;
            return (
              <div
                key={item.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className={`rounded-full border px-2 py-0.5 font-bold ${st.badgeClass}`}>
                      {st.labelBn}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${
                        item.is_public
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {item.is_public ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      {item.is_public
                        ? isEn
                          ? "Public"
                          : "পাবলিক"
                        : isEn
                          ? "Hidden"
                          : "অপ্রকাশিত"}
                    </span>
                    <span className="rounded-full bg-[#006A4E]/10 px-2 py-0.5 font-bold text-[#004D38]">
                      {getIssueWardLabelBn(item.ward)}
                    </span>
                    <span className="font-mono text-slate-500">{item.tracking_id}</span>
                  </div>

                  <h3 className="text-sm font-extrabold text-[#0D1B16] sm:text-base">
                    {item.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-[#E63946]" />
                      {item.area_name}
                    </span>
                    {item.reporter_name && (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                        <User className="h-3 w-3 text-[#006A4E]" />
                        {item.reporter_name}
                      </span>
                    )}
                    {item.reporter_phone && (
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#004D38]">
                        <Phone className="h-3 w-3" />
                        {item.reporter_phone}
                      </span>
                    )}
                    <span>{formatBengaliDate(item.created_at)}</span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#006A4E]/10 px-3 py-1.5 text-xs font-bold text-[#004D38] hover:bg-[#006A4E] hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>ব্যবস্থাপনা</span>
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(item)}
                      className="rounded-xl bg-red-50 p-2 text-[#E63946] hover:bg-[#E63946] hover:text-white"
                      aria-label="মুছুন"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Edit Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs"
          onClick={() => setEditing(null)}
        >
          <div
            className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="font-mono text-[11px] text-slate-500">
                  {editing.tracking_id} • {getIssueWardLabelBn(editing.ward)}
                </div>
                <h3 className="text-base font-extrabold text-[#0D1B16]">
                  {editing.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg bg-slate-100 p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 rounded-xl bg-[#F4F8F6] p-3 text-xs leading-relaxed text-slate-700">
              <p>{editing.description}</p>
              {(editing.reporter_name || editing.reporter_phone) && (
                <div className="mt-2 border-t border-[#DBE7E1] pt-2 font-semibold text-[#004D38]">
                  প্রেরক (গোপনীয়): {editing.reporter_name || "অজানা"} •{" "}
                  {editing.reporter_phone || "নম্বর নেই"}
                </div>
              )}
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs sm:text-sm">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold">সমাধানের অবস্থা</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as CitizenIssueStatus })
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2"
                  >
                    <option value="received">গৃহীত</option>
                    <option value="in_progress">উদ্যোগ নেওয়া হয়েছে</option>
                    <option value="resolved">সমাধান হয়েছে</option>
                  </select>
                </div>

                <label className="flex cursor-pointer items-center gap-2 self-end rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3 py-2.5 font-bold text-[#004D38]">
                  <input
                    type="checkbox"
                    checked={form.is_public}
                    onChange={(e) => setForm({ ...form, is_public: e.target.checked })}
                    className="h-4 w-4 accent-[#006A4E]"
                  />
                  <span>পাবলিক বোর্ডে দেখান</span>
                </label>
              </div>

              <div>
                <label className="mb-1 block font-bold">
                  পাবলিক আপডেট / গৃহীত উদ্যোগ (ওয়েবসাইটে দেখাবে)
                </label>
                <textarea
                  rows={3}
                  value={form.resolution_note}
                  onChange={(e) => setForm({ ...form, resolution_note: e.target.value })}
                  placeholder="যেমন: সিটি করপোরেশন ও স্থানীয় স্বেচ্ছাসেবীদের সহায়তায় ড্রেন পরিষ্কার করা হয়েছে..."
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2"
                />
              </div>

              <ImageUploadField
                label="সমাধানের পরের ছবি (ঐচ্ছিক)"
                folder="issues"
                value={form.after_photo_url}
                onChange={(url) => setForm({ ...form, after_photo_url: url })}
              />

              <div>
                <label className="mb-1 block font-bold">
                  অভ্যন্তরীণ এডমিন নোট (গোপনীয়)
                </label>
                <textarea
                  rows={2}
                  value={form.admin_note}
                  onChange={(e) => setForm({ ...form, admin_note: e.target.value })}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-slate-50 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-5 py-2 font-bold text-white"
                >
                  {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  <span>সংরক্ষণ</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
