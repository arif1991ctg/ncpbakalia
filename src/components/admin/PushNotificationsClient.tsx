"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ExternalLink,
  Laptop,
  Loader2,
  Megaphone,
  Newspaper,
  Send,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

export interface PushTemplateItem {
  id: string;
  tag: "ঘোষণা" | "সংবাদ" | "নোটিশ" | "কর্মসূচি" | "জরুরি";
  title: string;
  body: string;
  url: string;
}

export interface PushLogItem {
  id: string;
  tag: string;
  title: string;
  body: string;
  url: string;
  sent_count: number;
  failed_count: number;
  removed_count: number;
  total_targeted: number;
  sent_by_name: string;
  sent_at: string;
}

export interface PushStats {
  total: number;
  android: number;
  ios: number;
  desktop: number;
  other: number;
}

const TAG_OPTIONS: Array<"ঘোষণা" | "সংবাদ" | "নোটিশ" | "কর্মসূচি" | "জরুরি"> = [
  "ঘোষণা",
  "সংবাদ",
  "নোটিশ",
  "কর্মসূচি",
  "জরুরি",
];

export function PushNotificationsClient({
  vapidConfigured,
  stats,
  templates,
  logs,
  initialDraft,
}: {
  vapidConfigured: boolean;
  stats: PushStats;
  templates: PushTemplateItem[];
  logs: PushLogItem[];
  initialDraft?: {
    tag?: string;
    title?: string;
    body?: string;
    url?: string;
  };
}) {
  const router = useRouter();
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? String(n) : toBengaliDigits(n));
  const safeInitialTag = TAG_OPTIONS.includes(
    initialDraft?.tag as (typeof TAG_OPTIONS)[number]
  )
    ? (initialDraft?.tag as (typeof TAG_OPTIONS)[number])
    : "ঘোষণা";

  const [tag, setTag] = useState<(typeof TAG_OPTIONS)[number]>(safeInitialTag);
  const [title, setTitle] = useState(initialDraft?.title ?? "");
  const [body, setBody] = useState(initialDraft?.body ?? "");
  const [url, setUrl] = useState(initialDraft?.url ?? "/");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
    detail?: string;
  } | null>(null);
  const [templateFilter, setTemplateFilter] = useState<"all" | "সংবাদ" | "নোটিশ" | "ঘোষণা">("all");

  const filteredTemplates = useMemo(() => {
    if (templateFilter === "all") return templates;
    return templates.filter((t) => t.tag === templateFilter);
  }, [templates, templateFilter]);

  const applyTemplate = (item: PushTemplateItem) => {
    setTag(item.tag);
    setTitle(item.title.slice(0, 90));
    setBody(item.body.slice(0, 220));
    setUrl(item.url || "/");
    setFeedback(null);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!vapidConfigured) {
      setFeedback({
        ok: false,
        message: "VAPID কী কনফিগার করা হয়নি। Environment Variables সেট করে আবার চেষ্টা করুন।",
      });
      return;
    }

    if (stats.total === 0) {
      setFeedback({
        ok: false,
        message: "এখনো কোনো ব্রাউজার সাবস্ক্রাইবার নেই। সাইটের বেল আইকনে ক্লিক করে প্রথমে একটি ডিভাইস সাবস্ক্রাইব করুন।",
      });
      return;
    }

    const ok = window.confirm(
      `মোট ${toBengaliDigits(stats.total)}টি সাবস্ক্রাইবকৃত ব্রাউজারে এই পুশ নোটিফিকেশনটি এখনই পাঠাবেন?\n\n[${tag}] ${title}`
    );
    if (!ok) return;

    setSending(true);
    try {
      const res = await fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tag, title, body, url }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        sent?: number;
        failed?: number;
        removed?: number;
      };

      if (!res.ok || !data.ok) {
        setFeedback({
          ok: false,
          message: data.message || "পুশ নোটিফিকেশন পাঠানো যায়নি।",
        });
        return;
      }

      setFeedback({
        ok: true,
        message: data.message || "সফলভাবে পাঠানো হয়েছে!",
        detail: `সফল: ${toBengaliDigits(data.sent ?? 0)} • ব্যর্থ: ${toBengaliDigits(data.failed ?? 0)} • মেয়াদোত্তীর্ণ পরিষ্কার: ${toBengaliDigits(data.removed ?? 0)}`,
      });
      router.refresh();
    } catch {
      setFeedback({
        ok: false,
        message: "সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#004D38] text-white shadow-sm">
            <BellRing className="h-5 w-5 text-amber-300" />
          </span>
          <div>
            <h1 className="text-lg font-extrabold text-[#0D1B16] sm:text-xl">
              {isEn
                ? "Browser Push Notifications"
                : "ব্রাউজার পুশ নোটিফিকেশন"}
            </h1>
            <p className="text-xs text-slate-600">
              {isEn
                ? "Broadcast announcements, news, or notices to all subscribed browsers in one click (Super Admin)."
                : "যেকোনো ঘোষণা, সংবাদ বা নোটিশ এক ক্লিকে সাবস্ক্রাইবকৃত সকল ব্রাউজারে পাঠান (সুপার এডমিন)।"}
            </p>
          </div>
        </div>
      </div>

      {/* VAPID Missing Warning */}
      {!vapidConfigured && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 sm:text-sm">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-extrabold">
              {isEn ? "VAPID Keys Not Configured" : "VAPID কী এখনো সেট করা হয়নি"}
            </p>
            <p className="mt-1">
              {isEn ? "Set " : "Vercel → Settings → Environment Variables-এ "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
                NEXT_PUBLIC_VAPID_PUBLIC_KEY
              </code>
              ,{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
                VAPID_PRIVATE_KEY
              </code>{" "}
              {isEn ? "and " : "এবং "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
                VAPID_SUBJECT
              </code>{" "}
              {isEn ? "in Vercel Environment Variables." : "যুক্ত করুন।"}
            </p>
          </div>
        </div>
      )}

      {/* Compact Subscriber KPIs */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{isEn ? "Total Subscribers" : "মোট সাবস্ক্রাইবার"}</span>
            <BellRing className="h-4 w-4 text-[#006A4E]" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-[#004D38] tabular-nums">
            {fmt(stats.total)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Android</span>
            <Smartphone className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-[#0D1B16] tabular-nums">
            {fmt(stats.android)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Desktop</span>
            <Laptop className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-[#0D1B16] tabular-nums">
            {fmt(stats.desktop)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{isEn ? "iOS / Other" : "iOS / অন্যান্য"}</span>
            <Sparkles className="h-4 w-4 text-purple-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-[#0D1B16] tabular-nums">
            {fmt(stats.ios + stats.other)}
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Compose Form */}
        <form
          onSubmit={(e) => void handleSend(e)}
          className="space-y-4 rounded-3xl border border-[#DBE7E1] bg-white p-5 shadow-xs lg:col-span-7"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-extrabold text-[#003B2A] sm:text-base">
              নতুন পুশ নোটিফিকেশন পাঠান
            </h2>
            <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-[#C81E2B]">
              সুপার এডমিন
            </span>
          </div>

          {feedback && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold sm:text-sm ${
                feedback.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-red-200 bg-red-50 text-red-900"
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              )}
              <div>
                <p>{feedback.message}</p>
                {feedback.detail && (
                  <p className="mt-0.5 text-[11px] font-normal opacity-90">
                    {feedback.detail}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Category Tag */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              ধরন (Tag)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {TAG_OPTIONS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTag(t)}
                  className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                    tag === t
                      ? t === "জরুরি"
                        ? "border-[#C81E2B] bg-[#C81E2B] text-white"
                        : "border-[#004D38] bg-[#004D38] text-white"
                      : "border-[#DBE7E1] bg-[#F4F8F6] text-slate-700 hover:border-[#006A4E]"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-bold text-slate-700">
              <label htmlFor="push-title">শিরোনাম *</label>
              <span className="font-mono text-[10px] text-slate-400">
                {toBengaliDigits(title.length)}/৯০
              </span>
            </div>
            <input
              id="push-title"
              type="text"
              required
              maxLength={90}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="যেমন: আগামীকাল বিকাল ৪টায় বাকলিয়া থানা সভা"
              className="w-full rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            />
          </div>

          {/* Body */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-bold text-slate-700">
              <label htmlFor="push-body">সংক্ষিপ্ত বার্তা *</label>
              <span className="font-mono text-[10px] text-slate-400">
                {toBengaliDigits(body.length)}/২২০
              </span>
            </div>
            <textarea
              id="push-body"
              required
              rows={3}
              maxLength={220}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="বিস্তারিত বার্তা লিখুন যা ফোনের ও ব্রাউজারের নোটিফিকেশনে দেখাবে..."
              className="w-full resize-none rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            />
          </div>

          {/* Target URL */}
          <div>
            <label
              htmlFor="push-url"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              ক্লিক করলে যে পেজে যাবে (লিংক)
            </label>
            <input
              id="push-url"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="/ অথবা /news/... অথবা /notices/..."
              className="w-full rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3.5 py-2.5 font-mono text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            />
          </div>

          {/* Live Preview */}
          {(title || body) && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="mb-1.5 text-[10px] font-bold text-slate-400">
                প্রিভিউ (ব্রাউজারে যেমন দেখাবে)
              </div>
              <div className="flex items-start gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icon.png"
                  alt="NCP icon"
                  className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 bg-white object-cover"
                />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#0D1B16]">
                    [{tag}] {title || "শিরোনাম"}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-600">
                    {body || "বার্তা এখানে দেখাবে..."}
                  </div>
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={sending || !vapidConfigured}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#B91C1C] to-[#DC2626] px-5 py-3 text-sm font-extrabold text-white shadow-md transition hover:brightness-110 disabled:opacity-60"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>
              {sending
                ? "নোটিফিকেশন পাঠানো হচ্ছে..."
                : `Push Notification পাঠান (${toBengaliDigits(stats.total)} জন)`}
            </span>
          </button>
        </form>

        {/* One-Click Picker from Recent News / Notices / Ticker */}
        <div className="space-y-3 rounded-3xl border border-[#DBE7E1] bg-white p-5 shadow-xs lg:col-span-5">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-extrabold text-[#003B2A] sm:text-base">
              সাম্প্রতিক পোস্ট থেকে এক ক্লিকে নিন
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              ক্লিক করলেই শিরোনাম, বার্তা ও লিংক ফর্মে বসে যাবে
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {(["all", "সংবাদ", "নোটিশ", "ঘোষণা"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTemplateFilter(f)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    templateFilter === f
                      ? "bg-[#006A4E] text-white"
                      : "bg-[#F4F8F6] text-slate-600"
                  }`}
                >
                  {f === "all" ? "সব" : f}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {filteredTemplates.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                কোনো পোস্ট পাওয়া যায়নি।
              </p>
            ) : (
              filteredTemplates.map((item) => (
                <button
                  key={`${item.tag}-${item.id}`}
                  type="button"
                  onClick={() => applyTemplate(item)}
                  className="block w-full rounded-2xl border border-[#DBE7E1] bg-[#FAFDFB] p-3 text-left transition hover:border-[#006A4E] hover:bg-emerald-50/50"
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#006A4E]">
                    {item.tag === "সংবাদ" ? (
                      <Newspaper className="h-3 w-3" />
                    ) : (
                      <Megaphone className="h-3 w-3" />
                    )}
                    <span>{item.tag}</span>
                  </div>
                  <div className="mt-1 line-clamp-1 text-xs font-extrabold text-[#0D1B16]">
                    {item.title}
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                    {item.body}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Sent Push History */}
      <div className="rounded-3xl border border-[#DBE7E1] bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-sm font-extrabold text-[#003B2A] sm:text-base">
          পাঠানো নোটিফিকেশনের ইতিহাস ({toBengaliDigits(logs.length)})
        </h2>

        {logs.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            এখনো কোনো পুশ নোটিফিকেশন পাঠানো হয়নি।
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#006A4E]/10 px-2 py-0.5 text-[10px] font-bold text-[#004D38]">
                      {log.tag}
                    </span>
                    <span className="text-xs font-extrabold text-[#0D1B16] sm:text-sm">
                      {log.title}
                    </span>
                    {log.url && (
                      <Link
                        href={log.url}
                        target="_blank"
                        className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#006A4E] hover:underline"
                      >
                        <ExternalLink className="h-2.5 w-2.5" />
                        <span>{log.url}</span>
                      </Link>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600">{log.body}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {formatBengaliDate(log.sent_at, { includeTime: true })} • প্রেরক:{" "}
                    {log.sent_by_name}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 text-[10px] font-bold">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">
                    সফল {toBengaliDigits(log.sent_count)}
                  </span>
                  {log.removed_count > 0 && (
                    <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-800">
                      মুছে গেছে {toBengaliDigits(log.removed_count)}
                    </span>
                  )}
                  {log.failed_count > 0 && (
                    <span className="rounded-full bg-red-50 px-2 py-1 text-red-700">
                      ব্যর্থ {toBengaliDigits(log.failed_count)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
