"use client";

import React, { useMemo, useState, useTransition } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import type { ContactMessage, ContactMessageStatus } from "@/types/database";
import {
  deleteContactMessageAction,
  replyToContactMessageAction,
  updateMessageStatusAction,
} from "@/app/actions/admin";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

function formatWhatsappHref(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, "");
  const intl = digits.startsWith("880")
    ? digits
    : digits.startsWith("0")
      ? `88${digits}`
      : digits.length === 10
        ? `880${digits}`
        : digits;
  const q = text.trim() ? `?text=${encodeURIComponent(text.trim())}` : "";
  return `https://wa.me/${intl}${q}`;
}

export function MessagesManagerClient({
  messages,
  canDelete,
  emailConfigured = false,
}: {
  messages: ContactMessage[];
  canDelete: boolean;
  emailConfigured?: boolean;
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? String(n) : toBengaliDigits(n));
  const [isPending, startTransition] = useTransition();

  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, ContactMessageStatus>
  >({});
  const [replyOverrides, setReplyOverrides] = useState<
    Record<
      string,
      { note: string; channel: "email" | "phone" | "whatsapp" | "note"; at: string }
    >
  >({});
  const [activeChannels, setActiveChannels] = useState<
    Record<string, "email" | "whatsapp" | "note">
  >({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  const normalizedMessages = useMemo(
    () =>
      messages.map((m) => {
        const localReply = replyOverrides[m.id];
        return {
          ...m,
          status: statusOverrides[m.id] ?? m.status,
          reply_note: localReply ? localReply.note : m.reply_note,
          reply_channel: localReply ? localReply.channel : m.reply_channel,
          replied_at: localReply ? localReply.at : m.replied_at,
        };
      }),
    [messages, statusOverrides, replyOverrides]
  );

  const unreadCount = normalizedMessages.filter(
    (m) => m.status === "unread"
  ).length;
  const repliedCount = normalizedMessages.filter(
    (m) => m.status === "replied"
  ).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return normalizedMessages.filter((m) => {
      const statusOk = filter === "all" || m.status === filter;
      if (!statusOk) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.message.toLowerCase().includes(q) ||
        (m.phone ?? "").toLowerCase().includes(q) ||
        (m.email ?? "").toLowerCase().includes(q)
      );
    });
  }, [normalizedMessages, filter, query]);

  const toggleExpand = (msg: ContactMessage & { status: ContactMessageStatus }) => {
    setFeedback(null);
    const willOpen = expandedId !== msg.id;
    setExpandedId(willOpen ? msg.id : null);

    if (willOpen && msg.status === "unread") {
      setStatusOverrides((prev) => ({ ...prev, [msg.id]: "read" }));
      startTransition(async () => {
        await updateMessageStatusAction(msg.id, "read");
      });
    }
  };

  const handleReply = (
    msg: ContactMessage,
    channel: "email" | "phone" | "whatsapp" | "note"
  ) => {
    const text = (replyDrafts[msg.id] ?? "").trim();
    if (text.length < 2) {
      setFeedback({
        ok: false,
        msg: isEn ? "Write a reply first." : "আগে উত্তর লিখুন।",
      });
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      const res = await replyToContactMessageAction({
        id: msg.id,
        reply_message: text,
        channel,
      });
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        setStatusOverrides((prev) => ({ ...prev, [msg.id]: "replied" }));
        setReplyOverrides((prev) => ({
          ...prev,
          [msg.id]: {
            note: text,
            channel,
            at: new Date().toISOString(),
          },
        }));
        setReplyDrafts((prev) => ({ ...prev, [msg.id]: "" }));
      }
    });
  };

  const getStatusBadge = (status: ContactMessageStatus) => {
    if (status === "unread") {
      return {
        cls: "bg-[#E63946] text-white",
        label: isEn ? "Unread" : "অপঠিত",
      };
    }
    if (status === "replied") {
      return {
        cls: "bg-emerald-100 text-emerald-800",
        label: isEn ? "Replied" : "উত্তরকৃত",
      };
    }
    return {
      cls: "bg-slate-100 text-slate-700",
      label: isEn ? "Read" : "পঠিত",
    };
  };

  return (
    <div className="space-y-4">
      {/* Compact Header + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-extrabold text-[#0D1B16] sm:text-xl">
            {isEn ? "Citizen Inbox" : "নাগরিক বার্তা ইনবক্স"}
          </h2>
          <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 text-xs font-bold text-[#004D38]">
            {isEn
              ? `Total ${fmt(normalizedMessages.length)}`
              : `মোট ${fmt(normalizedMessages.length)}`}
          </span>
          {unreadCount > 0 && (
            <span className="rounded-full bg-[#E63946] px-2.5 py-0.5 text-xs font-bold text-white">
              {isEn
                ? `${fmt(unreadCount)} Unread`
                : `অপঠিত ${fmt(unreadCount)}`}
            </span>
          )}
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#006A4E]">
            {isEn
              ? `Replied ${fmt(repliedCount)}`
              : `উত্তরকৃত ${fmt(repliedCount)}`}
          </span>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isEn ? "Search name, phone, subject..." : "নাম, ফোন, বিষয়..."
            }
            className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2 pl-9 pr-3 text-xs font-medium text-[#0D1B16] focus:border-[#006A4E] focus:outline-hidden sm:text-sm"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {[
          {
            id: "all",
            label: isEn
              ? `All (${fmt(normalizedMessages.length)})`
              : `সকল (${fmt(normalizedMessages.length)})`,
          },
          {
            id: "unread",
            label: isEn
              ? `Unread (${fmt(unreadCount)})`
              : `অপঠিত (${fmt(unreadCount)})`,
          },
          { id: "read", label: isEn ? "Read" : "পঠিত" },
          {
            id: "replied",
            label: isEn
              ? `Replied (${fmt(repliedCount)})`
              : `উত্তরকৃত (${fmt(repliedCount)})`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              filter === tab.id
                ? "bg-[#006A4E] text-white"
                : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E]/40"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold sm:text-sm ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/30 bg-red-50 text-red-900"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* Collapsible Accordion Inbox */}
      <div className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {isEn ? "No messages found." : "কোনো বার্তা পাওয়া যায়নি।"}
          </div>
        ) : (
          <div className="divide-y divide-[#DBE7E1]/80">
            {filtered.map((msg) => {
              const isExpanded = expandedId === msg.id;
              const badge = getStatusBadge(msg.status);
              const draft = replyDrafts[msg.id] ?? "";

              return (
                <div
                  key={msg.id}
                  data-testid={`message-row-${msg.id}`}
                  className={
                    msg.status === "unread"
                      ? "border-l-4 border-l-[#E63946] bg-red-50/20"
                      : ""
                  }
                >
                  {/* Collapsed Compact Summary Row */}
                  <button
                    type="button"
                    onClick={() => toggleExpand(msg)}
                    aria-expanded={isExpanded}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-3 text-left transition sm:px-5 sm:py-3.5 ${
                      isExpanded ? "bg-[#F4F8F6]" : "hover:bg-[#F9FBFA]"
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`truncate text-sm sm:text-[15px] ${
                            msg.status === "unread"
                              ? "font-extrabold text-[#0D1B16]"
                              : "font-bold text-[#0D1B16]"
                          }`}
                        >
                          {msg.name}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {msg.phone && (
                          <Phone className="h-3 w-3 shrink-0 text-[#006A4E]" />
                        )}
                        {msg.email && (
                          <Mail className="h-3 w-3 shrink-0 text-sky-600" />
                        )}
                        <span className="ml-auto hidden items-center gap-1 text-[11px] text-slate-500 sm:inline-flex">
                          <Clock className="h-3 w-3" />
                          {formatBengaliDate(msg.created_at)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-[#006A4E]">
                          {msg.subject}
                        </span>
                        <span className="shrink-0 text-[10.5px] text-slate-400 sm:hidden">
                          {formatBengaliDate(msg.created_at)}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DBE7E1] bg-white text-[#006A4E] transition ${
                        isExpanded ? "rotate-180 bg-[#006A4E] text-white" : ""
                      }`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>

                  {/* Expanded Thread + Smart Reply */}
                  {isExpanded && (
                    <div className="space-y-3.5 border-t border-[#DBE7E1]/80 bg-[#F9FBFA] px-3.5 py-4 sm:px-5">
                      {/* Contact Chips + Quick Status/Delete */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {msg.phone && (
                            <a
                              href={`tel:${msg.phone.replace(/[^+\d]/g, "")}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBE7E1] bg-white px-2.5 py-1 font-bold text-[#004D38] hover:border-[#006A4E]"
                            >
                              <Phone className="h-3.5 w-3.5 text-[#006A4E]" />
                              <span>{msg.phone}</span>
                            </a>
                          )}
                          {msg.email && (
                            <a
                              href={`mailto:${msg.email}`}
                              className="inline-flex items-center gap-1.5 break-all rounded-lg border border-[#DBE7E1] bg-white px-2.5 py-1 font-semibold text-sky-800 hover:border-sky-400"
                            >
                              <Mail className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                              <span>{msg.email}</span>
                            </a>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {msg.status !== "unread" && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => {
                                setStatusOverrides((prev) => ({
                                  ...prev,
                                  [msg.id]: "unread",
                                }));
                                startTransition(async () => {
                                  await updateMessageStatusAction(
                                    msg.id,
                                    "unread"
                                  );
                                });
                              }}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              {isEn ? "Mark Unread" : "অপঠিত রাখুন"}
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => {
                                if (
                                  !window.confirm(
                                    isEn
                                      ? "Delete this message?"
                                      : "বার্তাটি মুছে ফেলতে চান?"
                                  )
                                )
                                  return;
                                startTransition(async () => {
                                  const res = await deleteContactMessageAction(
                                    msg.id
                                  );
                                  setFeedback({
                                    ok: res.success,
                                    msg: res.message,
                                  });
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-[#E63946] hover:bg-red-100"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>{isEn ? "Delete" : "মুছুন"}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Citizen Message Body */}
                      <div className="whitespace-pre-line rounded-xl border border-[#DBE7E1] bg-white p-3.5 text-sm leading-relaxed text-[#0D1B16]">
                        {msg.message}
                      </div>

                      {/* Saved Reply History (if replied) */}
                      {msg.reply_note && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
                          <div className="mb-1 flex flex-wrap items-center justify-between gap-1 font-bold text-[#004D38]">
                            <span className="inline-flex items-center gap-1">
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#006A4E]" />
                              <span>
                                {msg.replied_by_name
                                  ? `${msg.replied_by_name} (${msg.reply_channel || "reply"})`
                                  : isEn
                                    ? "Replied"
                                    : "উত্তর দেওয়া হয়েছে"}
                              </span>
                            </span>
                            {msg.replied_at && (
                              <span className="font-normal text-emerald-800/80">
                                {formatBengaliDate(msg.replied_at)}
                              </span>
                            )}
                          </div>
                          <p className="whitespace-pre-line text-sm text-emerald-900">
                            {msg.reply_note}
                          </p>
                        </div>
                      )}

                      {/* Smart Channel-Aware Reply Composer */}
                      {(() => {
                        const defaultChan: "email" | "whatsapp" | "note" =
                          msg.email
                            ? "email"
                            : msg.phone
                              ? "whatsapp"
                              : "note";
                        const activeChan =
                          activeChannels[msg.id] ?? defaultChan;
                        const citizenIsBn = /[\u0980-\u09FF]/.test(
                          `${msg.subject} ${msg.message}`
                        );
                        const presets = citizenIsBn
                          ? [
                              {
                                label: "প্রাপ্তি স্বীকার",
                                text: "আপনার বার্তার জন্য ধন্যবাদ। বিষয়টি আমরা গুরুত্বসহকারে পর্যালোচনা করছি।",
                              },
                              {
                                label: "সরাসরি যোগাযোগ",
                                text: "অনুগ্রহ করে বিস্তারিত আলোচনার জন্য অফিস সময়ে ফোনে যোগাযোগ করুন।",
                              },
                              {
                                label: "সমাধান",
                                text: "আপনার প্রদত্ত বিষয়টি সমাধান করা হয়েছে। পাশে থাকার জন্য ধন্যবাদ।",
                              },
                            ]
                          : [
                              {
                                label: "Acknowledge",
                                text: "Thank you for contacting us. We have received your message and are reviewing it.",
                              },
                              {
                                label: "Follow-up",
                                text: "Thank you for reaching out. Please feel free to call our office during working hours for further discussion.",
                              },
                              {
                                label: "Resolved",
                                text: "We are glad to let you know that your request has been addressed. Thank you.",
                              },
                            ];

                        return (
                          <div className="space-y-2.5 rounded-xl border border-[#DBE7E1] bg-white p-3">
                            {/* Method Selector + Quick Presets */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="inline-flex rounded-lg border border-[#DBE7E1] bg-[#F4F8F6] p-0.5 text-[11px] font-bold">
                                {msg.email && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveChannels((prev) => ({
                                        ...prev,
                                        [msg.id]: "email",
                                      }))
                                    }
                                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                                      activeChan === "email"
                                        ? "bg-[#006A4E] text-white shadow-2xs"
                                        : "text-slate-600 hover:text-[#0D1B16]"
                                    }`}
                                  >
                                    <Mail className="h-3 w-3" />
                                    <span>{isEn ? "Email" : "ইমেইল"}</span>
                                  </button>
                                )}
                                {msg.phone && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveChannels((prev) => ({
                                        ...prev,
                                        [msg.id]: "whatsapp",
                                      }))
                                    }
                                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                                      activeChan === "whatsapp"
                                        ? "bg-emerald-700 text-white shadow-2xs"
                                        : "text-slate-600 hover:text-[#0D1B16]"
                                    }`}
                                  >
                                    <MessageCircle className="h-3 w-3" />
                                    <span>WhatsApp</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveChannels((prev) => ({
                                      ...prev,
                                      [msg.id]: "note",
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                                    activeChan === "note"
                                      ? "bg-slate-700 text-white shadow-2xs"
                                      : "text-slate-600 hover:text-[#0D1B16]"
                                  }`}
                                >
                                  <FileText className="h-3 w-3" />
                                  <span>{isEn ? "Note" : "নোট"}</span>
                                </button>
                              </div>

                              <div className="flex flex-wrap gap-1">
                                {presets.map((p) => (
                                  <button
                                    key={p.label}
                                    type="button"
                                    onClick={() =>
                                      setReplyDrafts((prev) => ({
                                        ...prev,
                                        [msg.id]: p.text,
                                      }))
                                    }
                                    className="rounded-full border border-[#DBE7E1] bg-[#F4F8F6] px-2.5 py-0.5 text-[10.5px] font-bold text-[#004D38] hover:border-[#006A4E] hover:bg-emerald-50"
                                  >
                                    + {p.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <textarea
                              rows={2}
                              value={draft}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [msg.id]: e.target.value,
                                }))
                              }
                              placeholder={
                                activeChan === "email"
                                  ? `${isEn ? "Reply to" : "ইমেইল উত্তর"} (${msg.email})...`
                                  : isEn
                                    ? "Write reply..."
                                    : "উত্তর লিখুন..."
                              }
                              className="w-full resize-y rounded-lg border border-[#DBE7E1] bg-[#F9FBFA] px-3 py-2 text-sm text-[#0D1B16] focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
                            />

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                {activeChan === "email" && msg.email ? (
                                  <button
                                    type="button"
                                    disabled={isPending || !emailConfigured}
                                    onClick={() => handleReply(msg, "email")}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#006A4E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#004D38] disabled:opacity-50"
                                  >
                                    {isPending ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Send className="h-3.5 w-3.5" />
                                    )}
                                    <span>
                                      {isEn ? "Send Email" : "ইমেইলে পাঠান"}
                                    </span>
                                  </button>
                                ) : activeChan === "whatsapp" && msg.phone ? (
                                  <a
                                    href={formatWhatsappHref(msg.phone, draft)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => {
                                      if (draft.trim().length >= 2) {
                                        handleReply(msg, "whatsapp");
                                      }
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    <span>
                                      {isEn
                                        ? "Send on WhatsApp"
                                        : "WhatsApp-এ পাঠান"}
                                    </span>
                                  </a>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={
                                      isPending || draft.trim().length < 2
                                    }
                                    onClick={() => handleReply(msg, "note")}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#006A4E] px-4 py-2 text-xs font-bold text-white hover:bg-[#004D38] disabled:opacity-50"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>
                                      {isEn ? "Save Reply" : "উত্তর সেভ করুন"}
                                    </span>
                                  </button>
                                )}
                              </div>

                              {msg.phone && (
                                <a
                                  href={`tel:${msg.phone.replace(/[^+\d]/g, "")}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#DBE7E1] bg-white px-3 py-1.5 text-xs font-bold text-[#004D38] hover:bg-slate-50"
                                >
                                  <Phone className="h-3.5 w-3.5" />
                                  <span>{isEn ? "Call" : "কল"}</span>
                                </a>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
