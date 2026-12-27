"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  X,
  Megaphone,
  CheckCircle2,
  Clock,
  BellRing,
} from "lucide-react";
import type { TickerMessage } from "@/types/database";
import {
  deleteTickerAction,
  reviewPendingContentAction,
  toggleTickerAction,
  upsertTickerAction,
} from "@/app/actions/admin";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

export function TickerManagerClient({
  messages,
  canPublishDirectly = true,
}: {
  messages: TickerMessage[];
  canPublishDirectly?: boolean;
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );
  const [form, setForm] = useState<{
    id?: string;
    text: string;
    tag: string;
    link_url: string;
    is_active: boolean;
    display_order: number;
  }>({
    text: "",
    tag: "জরুরি ঘোষণা",
    link_url: "",
    is_active: true,
    display_order: messages.length + 1,
  });

  const openCreate = () => {
    setForm({
      text: "",
      tag: "জরুরি ঘোষণা",
      link_url: "",
      is_active: true,
      display_order: messages.length + 1,
    });
    setModalOpen(true);
  };

  const openEdit = (m: TickerMessage) => {
    setForm({
      id: m.id,
      text: m.text,
      tag: m.tag,
      link_url: m.link_url ?? "",
      is_active: m.is_active,
      display_order: m.display_order,
    });
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0D1B16] sm:text-2xl">
            {isEn
              ? "Scrolling Announcement Ticker"
              : "চলমান ঘোষণা বার (বাম থেকে ডানে স্ক্রল)"}
          </h2>
          <p className="text-xs text-slate-600 sm:text-sm">
            {isEn
              ? "Control breaking announcements scrolling across the top of public pages"
              : "হোমপেজ ও সকল পাতার শীর্ষে বাম থেকে ডানে চলমান ঘোষণা বার্তা নিয়ন্ত্রণ করুন"}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#004D38] sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          <span>{isEn ? "Add Announcement" : "নতুন ঘোষণা যোগ করুন"}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/30 bg-red-50 text-red-900"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs">
        {messages.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {isEn
              ? "No ticker announcements yet. Add a new announcement."
              : "কোনো টিকার ঘোষণা নেই। নতুন ঘোষণা যোগ করুন।"}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {messages.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 font-bold text-[#006A4E]">
                      <Megaphone className="h-3 w-3" />
                      {item.tag}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-bold ${
                        item.is_active
                          ? "bg-emerald-100 text-emerald-800"
                          : item.approval_status === "pending"
                            ? "bg-amber-100 text-amber-900"
                            : item.approval_status === "rejected"
                              ? "bg-red-100 text-red-800"
                              : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {item.is_active
                        ? "সক্রিয়"
                        : item.approval_status === "pending"
                          ? "অনুমোদনের অপেক্ষায়"
                          : item.approval_status === "rejected"
                            ? "প্রত্যাখ্যাত"
                            : "নিষ্ক্রিয়"}
                    </span>
                    {item.submitted_by_name && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                        <Clock className="h-3 w-3 text-slate-500" />
                        প্রেরক: {item.submitted_by_name}
                        {item.submitted_by_designation
                          ? ` (${item.submitted_by_designation})`
                          : ""}
                      </span>
                    )}
                    <span className="text-slate-400">
                      ক্রম: {item.display_order}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#0D1B16] sm:text-base">
                    {item.text}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {canPublishDirectly && item.approval_status === "pending" && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await reviewPendingContentAction(
                            "ticker_messages",
                            item.id,
                            "approve"
                          );
                          setFeedback({ ok: res.success, msg: res.message });
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>অনুমোদন ও প্রকাশ</span>
                    </button>
                  )}
                  {canPublishDirectly && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await toggleTickerAction(
                            item.id,
                            !item.is_active
                          );
                          setFeedback({ ok: res.success, msg: res.message });
                        })
                      }
                      className="rounded-lg border border-[#DBE7E1] px-2.5 py-1.5 text-xs font-semibold text-[#004D38]"
                    >
                      {item.is_active ? "বন্ধ করুন" : "চালু করুন"}
                    </button>
                  )}
                  {canPublishDirectly && (
                    <Link
                      href={`/admin/push?tag=${encodeURIComponent("ঘোষণা")}&title=${encodeURIComponent(item.tag || "সাংগঠনিক ঘোষণা")}&body=${encodeURIComponent(item.text.slice(0, 200))}&url=${encodeURIComponent(item.link_url || "/")}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-[#C81E2B] hover:bg-rose-100"
                    >
                      <BellRing className="h-3.5 w-3.5" />
                      <span>Push</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E]/10 px-2.5 py-1.5 text-xs font-bold text-[#006A4E]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>সম্পাদনা</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      if (!window.confirm("ঘোষণাটি মুছে ফেলতে চান?")) return;
                      startTransition(async () => {
                        const res = await deleteTickerAction(item.id);
                        setFeedback({ ok: res.success, msg: res.message });
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-bold text-[#E63946]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>মুছুন</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 backdrop-blur-xs sm:p-4"
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-[#0D1B16]">
                {form.id ? "ঘোষণা সম্পাদনা" : "নতুন ঘোষণা"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg bg-slate-100 p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await upsertTickerAction(form);
                  setFeedback({ ok: res.success, msg: res.message });
                  if (res.success) setModalOpen(false);
                });
              }}
              className="space-y-4"
            >
              <div>
                <label className="mb-1 block text-xs font-bold">
                  ঘোষণার বার্তা <span className="text-[#E63946]">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.text}
                  onChange={(e) => setForm({ ...form, text: e.target.value })}
                  placeholder="যেমন: আগামী শুক্রবার বিকাল ৪টায় বাকলিয়া থানা কর্মী সভা অনুষ্ঠিত হবে।"
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">ট্যাগ / ধরন</label>
                  <input
                    type="text"
                    value={form.tag}
                    onChange={(e) => setForm({ ...form, tag: e.target.value })}
                    placeholder="জরুরি / সভা / কর্মসূচি"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">ক্রম নম্বর</label>
                  <input
                    type="number"
                    value={form.display_order}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        display_order: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">
                  লিঙ্ক URL (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={form.link_url}
                  onChange={(e) =>
                    setForm({ ...form, link_url: e.target.value })
                  }
                  placeholder="/notices অথবা /programs"
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                />
              </div>

              {canPublishDirectly ? (
                <label className="inline-flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) =>
                      setForm({ ...form, is_active: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#006A4E]"
                  />
                  <span>সক্রিয় রাখুন</span>
                </label>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                  সংরক্ষণ করলে বার্তাটি এডমিনের অনুমোদনের পর ওয়েবসাইটে চালু হবে।
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2 text-sm font-bold text-white"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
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
