"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  Bell,
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles,
} from "lucide-react";
import type {
  NoticeItem,
  NoticePriority,
  ProgramItem,
  ProgramStatus,
} from "@/types/database";
import {
  deleteNoticeAction,
  deleteProgramAction,
  reviewPendingContentAction,
  upsertNoticeAction,
  upsertProgramAction,
} from "@/app/actions/admin";
import { AiContentAssistant } from "@/components/admin/AiContentAssistant";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import {
  PhotocardGeneratorModal,
  type PhotocardPayload,
} from "@/components/admin/PhotocardGeneratorModal";
import {
  SendToTickerButton,
  useActiveTickerUrls,
} from "@/components/admin/SendToTickerButton";
import {
  formatBengaliDate,
  getPriorityMeta,
  getProgramStatusMeta,
} from "@/lib/utils/bengali";

export function NoticesProgramsManagerClient({
  notices,
  programs,
  canPublishDirectly = true,
  activeTickerUrls = [],
}: {
  notices: NoticeItem[];
  programs: ProgramItem[];
  canPublishDirectly?: boolean;
  activeTickerUrls?: string[];
}) {
  const [activeTab, setActiveTab] = useState<"notices" | "programs">("notices");
  const [photocard, setPhotocard] = useState<PhotocardPayload | null>(null);
  const [isPending, startTransition] = useTransition();
  const { isUrlInTicker, applyTickerOverride } =
    useActiveTickerUrls(activeTickerUrls);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  // Notice modal state
  const [noticeModal, setNoticeModal] = useState(false);
  const [noticeForm, setNoticeForm] = useState<{
    id?: string;
    notice_number: string;
    title: string;
    summary: string;
    content: string;
    category: string;
    priority: NoticePriority;
    attachment_url: string;
    is_published: boolean;
  }>({
    notice_number: "",
    title: "",
    summary: "",
    content: "",
    category: "সাংগঠনিক নোটিশ",
    priority: "normal",
    attachment_url: "",
    is_published: true,
  });

  // Program modal state
  const [programModal, setProgramModal] = useState(false);
  const [programForm, setProgramForm] = useState<{
    id?: string;
    title: string;
    description: string;
    program_date: string;
    time_label: string;
    venue: string;
    category: string;
    status: ProgramStatus;
    image_url: string;
    organizer: string;
    is_published: boolean;
  }>({
    title: "",
    description: "",
    program_date: "",
    time_label: "",
    venue: "",
    category: "জনসংযোগ ও কর্মসূচি",
    status: "upcoming",
    image_url: "",
    organizer: "এনসিপি বাকলিয়া থানা কমিটি",
    is_published: true,
  });

  const openNoticeCreate = () => {
    setNoticeForm({
      notice_number: "",
      title: "",
      summary: "",
      content: "",
      category: "সাংগঠনিক নোটিশ",
      priority: "normal",
      attachment_url: "",
      is_published: true,
    });
    setNoticeModal(true);
  };

  const openNoticeEdit = (n: NoticeItem) => {
    setNoticeForm({
      id: n.id,
      notice_number: n.notice_number ?? "",
      title: n.title,
      summary: n.summary ?? "",
      content: n.content,
      category: n.category,
      priority: n.priority,
      attachment_url: n.attachment_url ?? "",
      is_published: n.is_published,
    });
    setNoticeModal(true);
  };

  const openProgramCreate = () => {
    setProgramForm({
      title: "",
      description: "",
      program_date: new Date().toISOString().slice(0, 10),
      time_label: "",
      venue: "",
      category: "সাংগঠনিক কর্মসূচি",
      status: "upcoming",
      image_url: "",
      organizer: "এনসিপি বাকলিয়া থানা কমিটি",
      is_published: true,
    });
    setProgramModal(true);
  };

  const openProgramEdit = (p: ProgramItem) => {
    setProgramForm({
      id: p.id,
      title: p.title,
      description: p.description,
      program_date: p.program_date.slice(0, 10),
      time_label: p.time_label ?? "",
      venue: p.venue,
      category: p.category,
      status: p.status,
      image_url: p.image_url ?? "",
      organizer: p.organizer ?? "এনসিপি বাকলিয়া থানা কমিটি",
      is_published: p.is_published,
    });
    setProgramModal(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid w-full grid-cols-2 rounded-xl border border-[#DBE7E1] bg-white p-1 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab("notices")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition sm:px-4 sm:text-sm ${
              activeTab === "notices"
                ? "bg-[#006A4E] text-white"
                : "text-slate-600 hover:text-[#006A4E]"
            }`}
          >
            <Bell className="h-4 w-4 shrink-0" />
            <span className="truncate">নোটিশ ({notices.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("programs")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition sm:px-4 sm:text-sm ${
              activeTab === "programs"
                ? "bg-[#006A4E] text-white"
                : "text-slate-600 hover:text-[#006A4E]"
            }`}
          >
            <Calendar className="h-4 w-4 shrink-0" />
            <span className="truncate">কর্মসূচি ({programs.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={
            activeTab === "notices" ? openNoticeCreate : openProgramCreate
          }
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#004D38] sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          <span>
            {activeTab === "notices" ? "নতুন নোটিশ প্রকাশ" : "নতুন কর্মসূচি যোগ"}
          </span>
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

      {/* NOTICES TAB */}
      {activeTab === "notices" && (
        <div className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs">
          {notices.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              কোনো নোটিশ প্রকাশিত হয়নি।
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {notices.map((n) => {
                const p = getPriorityMeta(n.priority);
                return (
                  <div
                    key={n.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${p.badgeClass}`}
                        >
                          {p.label}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            n.is_published
                              ? "bg-emerald-100 text-emerald-800"
                              : n.approval_status === "pending"
                                ? "bg-amber-100 text-amber-900"
                                : n.approval_status === "rejected"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {n.is_published
                            ? "প্রকাশিত"
                            : n.approval_status === "pending"
                              ? "অনুমোদনের অপেক্ষায়"
                              : n.approval_status === "rejected"
                                ? "প্রত্যাখ্যাত"
                                : "খসড়া"}
                        </span>
                        {n.submitted_by_name && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                            <Clock className="h-3 w-3 text-slate-500" />
                            প্রেরক: {n.submitted_by_name}
                            {n.submitted_by_designation
                              ? ` (${n.submitted_by_designation})`
                              : ""}
                          </span>
                        )}
                        {n.notice_number && (
                          <span className="text-slate-500">
                            স্মারক: {n.notice_number}
                          </span>
                        )}
                        <span className="text-slate-400">
                          {formatBengaliDate(n.published_at)}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#0D1B16]">
                        {n.title}
                      </h3>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      {canPublishDirectly && n.approval_status === "pending" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const res = await reviewPendingContentAction(
                                "notices",
                                n.id,
                                "approve"
                              );
                              setFeedback({ ok: res.success, msg: res.message });
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>অনুমোদন ও প্রকাশ</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setPhotocard({
                            badge: p.label,
                            title: n.title,
                            subtitle: n.summary || n.content.slice(0, 140),
                            dateText: formatBengaliDate(n.published_at),
                            referenceNo: n.notice_number ? `স্মারক: ${n.notice_number}` : null,
                            imageUrl: n.attachment_url,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>ফটোকার্ড</span>
                      </button>
                      {canPublishDirectly && (
                        <>
                          <SendToTickerButton
                            title={n.title}
                            tag="নোটিশ"
                            linkUrl={`/notices/${n.id}`}
                            isPublished={n.is_published}
                            isActiveInTicker={isUrlInTicker(`/notices/${n.id}`)}
                            onFeedback={setFeedback}
                            onToggled={applyTickerOverride}
                          />
                          <Link
                            href={`/admin/push?tag=${encodeURIComponent("নোটিশ")}&title=${encodeURIComponent(n.title.slice(0, 90))}&body=${encodeURIComponent((n.summary || n.content || n.title).slice(0, 200))}&url=${encodeURIComponent(`/notices/${n.id}`)}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-[#C81E2B] hover:bg-rose-100"
                          >
                            <BellRing className="h-3.5 w-3.5" />
                            <span>Push</span>
                          </Link>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openNoticeEdit(n)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E]/10 px-3 py-1.5 text-xs font-bold text-[#006A4E]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>সম্পাদনা</span>
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          if (!window.confirm("নোটিশটি মুছে ফেলতে চান?")) return;
                          startTransition(async () => {
                            const res = await deleteNoticeAction(n.id);
                            setFeedback({ ok: res.success, msg: res.message });
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-[#E63946]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>মুছুন</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PROGRAMS TAB */}
      {activeTab === "programs" && (
        <div className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs">
          {programs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              কোনো কর্মসূচি যুক্ত করা হয়নি।
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {programs.map((p) => {
                const st = getProgramStatusMeta(p.status);
                return (
                  <div
                    key={p.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${st.badgeClass}`}
                        >
                          {st.label}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            p.is_published
                              ? "bg-emerald-100 text-emerald-800"
                              : p.approval_status === "pending"
                                ? "bg-amber-100 text-amber-900"
                                : p.approval_status === "rejected"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {p.is_published
                            ? "প্রকাশিত"
                            : p.approval_status === "pending"
                              ? "অনুমোদনের অপেক্ষায়"
                              : p.approval_status === "rejected"
                                ? "প্রত্যাখ্যাত"
                                : "খসড়া"}
                        </span>
                        {p.submitted_by_name && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                            <Clock className="h-3 w-3 text-slate-500" />
                            প্রেরক: {p.submitted_by_name}
                            {p.submitted_by_designation
                              ? ` (${p.submitted_by_designation})`
                              : ""}
                          </span>
                        )}
                        <span className="text-slate-500">
                          {formatBengaliDate(p.program_date)}
                        </span>
                        <span className="text-slate-500">• {p.venue}</span>
                      </div>
                      <h3 className="text-base font-bold text-[#0D1B16]">
                        {p.title}
                      </h3>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      {canPublishDirectly && p.approval_status === "pending" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const res = await reviewPendingContentAction(
                                "programs",
                                p.id,
                                "approve"
                              );
                              setFeedback({ ok: res.success, msg: res.message });
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>অনুমোদন ও প্রকাশ</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setPhotocard({
                            badge: st.label,
                            title: p.title,
                            subtitle: `${formatBengaliDate(p.program_date)}${p.venue ? ` • ${p.venue}` : ""}`,
                            dateText: formatBengaliDate(p.program_date),
                            imageUrl: p.image_url,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>ফটোকার্ড</span>
                      </button>
                      {canPublishDirectly && (
                        <>
                          <SendToTickerButton
                            title={p.title}
                            tag="কর্মসূচি"
                            linkUrl={`/programs/${p.id}`}
                            isPublished={p.is_published}
                            isActiveInTicker={isUrlInTicker(`/programs/${p.id}`)}
                            onFeedback={setFeedback}
                            onToggled={applyTickerOverride}
                          />
                          <Link
                            href={`/admin/push?tag=${encodeURIComponent("কর্মসূচি")}&title=${encodeURIComponent(p.title.slice(0, 90))}&body=${encodeURIComponent((p.description || p.title).slice(0, 200))}&url=${encodeURIComponent(`/programs/${p.id}`)}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-[#C81E2B] hover:bg-rose-100"
                          >
                            <BellRing className="h-3.5 w-3.5" />
                            <span>Push</span>
                          </Link>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openProgramEdit(p)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E]/10 px-3 py-1.5 text-xs font-bold text-[#006A4E]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>সম্পাদনা</span>
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          if (!window.confirm("কর্মসূচিটি মুছে ফেলতে চান?")) return;
                          startTransition(async () => {
                            const res = await deleteProgramAction(p.id);
                            setFeedback({ ok: res.success, msg: res.message });
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-[#E63946]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>মুছুন</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Notice Modal */}
      {noticeModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 backdrop-blur-xs sm:p-4"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-[#0D1B16]">
                {noticeForm.id ? "নোটিশ সম্পাদনা" : "নতুন নোটিশ প্রকাশ"}
              </h3>
              <button
                type="button"
                onClick={() => setNoticeModal(false)}
                className="rounded-lg bg-slate-100 p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await upsertNoticeAction(noticeForm);
                  setFeedback({ ok: res.success, msg: res.message });
                  if (res.success) setNoticeModal(false);
                });
              }}
              className="space-y-4"
            >
              <AiContentAssistant
                contentType="notice"
                currentTitle={noticeForm.title}
                currentSummary={noticeForm.summary}
                currentBody={noticeForm.content}
                onApply={(fields) =>
                  setNoticeForm((prev) => ({
                    ...prev,
                    title: fields.title || prev.title,
                    summary: fields.summary || prev.summary,
                    content: fields.body || prev.content,
                  }))
                }
              />

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold">স্মারক নম্বর</label>
                  <input
                    type="text"
                    value={noticeForm.notice_number}
                    onChange={(e) =>
                      setNoticeForm({ ...noticeForm, notice_number: e.target.value })
                    }
                    placeholder="এনসিপি/বাক/২০২৬-০১"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">ধরন</label>
                  <input
                    type="text"
                    value={noticeForm.category}
                    onChange={(e) =>
                      setNoticeForm({ ...noticeForm, category: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">গুরুত্ব</label>
                  <select
                    value={noticeForm.priority}
                    onChange={(e) =>
                      setNoticeForm({
                        ...noticeForm,
                        priority: e.target.value as NoticePriority,
                      })
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-sm"
                  >
                    <option value="normal">সাধারণ নোটিশ</option>
                    <option value="important">গুরুত্বপূর্ণ</option>
                    <option value="urgent">অতি জরুরি</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">
                  শিরোনাম <span className="text-[#E63946]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={noticeForm.title}
                  onChange={(e) =>
                    setNoticeForm({ ...noticeForm, title: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">সংক্ষিপ্ত সারমর্ম</label>
                <input
                  type="text"
                  value={noticeForm.summary}
                  onChange={(e) =>
                    setNoticeForm({ ...noticeForm, summary: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">
                  বিস্তারিত নোটিশ <span className="text-[#E63946]">*</span>
                </label>
                <textarea
                  rows={6}
                  required
                  value={noticeForm.content}
                  onChange={(e) =>
                    setNoticeForm({ ...noticeForm, content: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                />
              </div>

              <ImageUploadField
                label="সংযুক্তি (ছবি বা PDF)"
                folder="notices"
                accept="image/*,application/pdf"
                value={noticeForm.attachment_url}
                onChange={(url) =>
                  setNoticeForm({ ...noticeForm, attachment_url: url })
                }
              />

              {canPublishDirectly ? (
                <label className="inline-flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={noticeForm.is_published}
                    onChange={(e) =>
                      setNoticeForm({ ...noticeForm, is_published: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#006A4E]"
                  />
                  <span>প্রকাশিত</span>
                </label>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                  সংরক্ষণ করলে নোটিশটি এডমিনের অনুমোদনের জন্য পাঠানো হবে।
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setNoticeModal(false)}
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

      {/* Program Modal */}
      {programModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 backdrop-blur-xs sm:p-4"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-[#0D1B16]">
                {programForm.id ? "কর্মসূচি সম্পাদনা" : "নতুন কর্মসূচি যোগ"}
              </h3>
              <button
                type="button"
                onClick={() => setProgramModal(false)}
                className="rounded-lg bg-slate-100 p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await upsertProgramAction(programForm);
                  setFeedback({ ok: res.success, msg: res.message });
                  if (res.success) setProgramModal(false);
                });
              }}
              className="space-y-4"
            >
              <AiContentAssistant
                contentType="program"
                currentTitle={programForm.title}
                currentBody={programForm.description}
                onApply={(fields) =>
                  setProgramForm((prev) => ({
                    ...prev,
                    title: fields.title || prev.title,
                    description: fields.body || prev.description,
                  }))
                }
              />

              <div>
                <label className="mb-1 block text-xs font-bold">
                  কর্মসূচির নাম <span className="text-[#E63946]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={programForm.title}
                  onChange={(e) =>
                    setProgramForm({ ...programForm, title: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold">তারিখ</label>
                  <input
                    type="date"
                    required
                    value={programForm.program_date}
                    onChange={(e) =>
                      setProgramForm({ ...programForm, program_date: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">সময়</label>
                  <input
                    type="text"
                    value={programForm.time_label}
                    onChange={(e) =>
                      setProgramForm({ ...programForm, time_label: e.target.value })
                    }
                    placeholder="বিকাল ৪:০০ টা"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">অবস্থা</label>
                  <select
                    value={programForm.status}
                    onChange={(e) =>
                      setProgramForm({
                        ...programForm,
                        status: e.target.value as ProgramStatus,
                      })
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-sm"
                  >
                    <option value="upcoming">আসন্ন কর্মসূচি</option>
                    <option value="ongoing">চলমান কর্মসূচি</option>
                    <option value="completed">সম্পন্ন হয়েছে</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    স্থান <span className="text-[#E63946]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={programForm.venue}
                    onChange={(e) =>
                      setProgramForm({ ...programForm, venue: e.target.value })
                    }
                    placeholder="বাকলিয়া সরকারি উচ্চ বিদ্যালয় মাঠ"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">ধরন</label>
                  <input
                    type="text"
                    value={programForm.category}
                    onChange={(e) =>
                      setProgramForm({ ...programForm, category: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">বিবরণ</label>
                <textarea
                  rows={4}
                  required
                  value={programForm.description}
                  onChange={(e) =>
                    setProgramForm({ ...programForm, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                />
              </div>

              <ImageUploadField
                label="কর্মসূচির ব্যানার ছবি (ঐচ্ছিক)"
                folder="gallery"
                value={programForm.image_url}
                onChange={(url) =>
                  setProgramForm({ ...programForm, image_url: url })
                }
              />

              {canPublishDirectly ? (
                <label className="inline-flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={programForm.is_published}
                    onChange={(e) =>
                      setProgramForm({
                        ...programForm,
                        is_published: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#006A4E]"
                  />
                  <span>ওয়েবসাইটে প্রকাশ করুন</span>
                </label>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                  সংরক্ষণ করলে কর্মসূচিটি এডমিনের অনুমোদনের জন্য পাঠানো হবে।
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setProgramModal(false)}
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

      <PhotocardGeneratorModal
        payload={photocard}
        onClose={() => setPhotocard(null)}
      />
    </div>
  );
}
