"use client";

import React, { useState, useTransition } from "react";
import { Mail, Phone, CheckCircle2, Trash2, Clock } from "lucide-react";
import type { ContactMessage, ContactMessageStatus } from "@/types/database";
import {
  deleteContactMessageAction,
  updateMessageStatusAction,
} from "@/app/actions/admin";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

export function MessagesManagerClient({
  messages,
  canDelete,
}: {
  messages: ContactMessage[];
  canDelete: boolean;
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? String(n) : toBengaliDigits(n));
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState<string>("all");
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  const filtered = messages.filter(
    (m) => filter === "all" || m.status === filter
  );

  const handleStatus = (id: string, status: ContactMessageStatus) => {
    startTransition(async () => {
      const res = await updateMessageStatusAction(id, status);
      setFeedback({ ok: res.success, msg: res.message });
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0D1B16] sm:text-2xl">
          {isEn
            ? "Citizen Messages & Contact Inbox"
            : "নাগরিক বার্তা ও যোগাযোগ ইনবক্স"}
        </h2>
        <p className="text-xs text-slate-600 sm:text-sm">
          {isEn
            ? "Messages sent by citizens & supporters from the public contact page"
            : "ওয়েবসাইটের যোগাযোগ পাতা থেকে প্রেরিত নাগরিক ও কর্মীদের বার্তাসমূহ"}
        </p>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {[
          {
            id: "all",
            label: isEn
              ? `All (${fmt(messages.length)})`
              : `সকল (${fmt(messages.length)})`,
          },
          {
            id: "unread",
            label: isEn
              ? `Unread (${fmt(messages.filter((m) => m.status === "unread").length)})`
              : `অপঠিত (${fmt(messages.filter((m) => m.status === "unread").length)})`,
          },
          { id: "read", label: isEn ? "Read" : "পঠিত" },
          {
            id: "replied",
            label: isEn ? "Replied" : "উত্তর প্রদান করা হয়েছে",
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              filter === tab.id
                ? "bg-[#006A4E] text-white"
                : "border border-[#DBE7E1] bg-white text-slate-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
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

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#DBE7E1] bg-white p-10 text-center text-sm text-slate-500">
            {isEn ? "No messages found." : "কোনো বার্তা পাওয়া যায়নি।"}
          </div>
        ) : (
          filtered.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-2xl border bg-white p-4 shadow-xs sm:p-5 ${
                msg.status === "unread"
                  ? "border-l-4 border-[#DBE7E1] border-l-[#E63946]"
                  : "border-[#DBE7E1]"
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-[#0D1B16]">
                      {msg.name}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        msg.status === "unread"
                          ? "bg-[#E63946] text-white"
                          : msg.status === "replied"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {msg.status === "unread"
                        ? isEn
                          ? "Unread"
                          : "অপঠিত"
                        : msg.status === "replied"
                        ? isEn
                          ? "Replied"
                          : "উত্তরকৃত"
                        : isEn
                        ? "Read"
                        : "পঠিত"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      {formatBengaliDate(msg.created_at)}
                    </span>
                  </div>

                  <div className="text-sm font-bold text-[#006A4E]">
                    বিষয়: {msg.subject}
                  </div>

                  <div className="flex flex-wrap gap-3 text-xs text-slate-600 sm:gap-4">
                    {msg.phone && (
                      <a
                        href={`tel:${msg.phone.replace(/[^+\d]/g, "")}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#004D38] hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5 shrink-0" />
                        <span>{msg.phone}</span>
                      </a>
                    )}
                    {msg.email && (
                      <a
                        href={`mailto:${msg.email}`}
                        className="inline-flex items-center gap-1 break-all font-medium text-[#004D38] hover:underline"
                      >
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span>{msg.email}</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  {msg.status !== "read" && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleStatus(msg.id, "read")}
                      className="rounded-lg border border-[#DBE7E1] px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      পঠিত চিহ্নিত করুন
                    </button>
                  )}
                  {msg.status !== "replied" && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleStatus(msg.id, "replied")}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E]/10 px-2.5 py-1.5 text-xs font-bold text-[#006A4E]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>উত্তরকৃত</span>
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (!window.confirm("বার্তাটি মুছে ফেলতে চান?")) return;
                        startTransition(async () => {
                          const res = await deleteContactMessageAction(msg.id);
                          setFeedback({ ok: res.success, msg: res.message });
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-bold text-[#E63946]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>মুছুন</span>
                    </button>
                  )}
                </div>
              </div>

              <p className="mt-3 whitespace-pre-line rounded-xl bg-[#F4F8F6] p-3.5 text-sm text-slate-700">
                {msg.message}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
