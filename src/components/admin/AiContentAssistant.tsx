"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  Languages,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import type { AiAssistMode, AiContentType } from "@/lib/ai/gateway";

export interface AiGeneratedFields {
  title: string;
  summary: string;
  body: string;
}

export function AiContentAssistant({
  contentType,
  currentTitle,
  currentSummary = "",
  currentBody,
  onApply,
}: {
  contentType: AiContentType;
  currentTitle: string;
  currentSummary?: string;
  currentBody: string;
  onApply: (fields: AiGeneratedFields) => void;
}) {
  const [notes, setNotes] = useState("");
  const [loadingMode, setLoadingMode] = useState<AiAssistMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    mode: AiAssistMode;
    fields: AiGeneratedFields;
    model: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const runAssist = async (mode: AiAssistMode) => {
    setError(null);
    setCopied(false);

    if (mode === "draft" && notes.trim().length < 5) {
      setError("সংক্ষিপ্ত মূল পয়েন্ট লিখুন (কমপক্ষে ৫ অক্ষর)।");
      return;
    }
    if (
      mode !== "draft" &&
      !`${currentTitle}${currentSummary}${currentBody}`.trim()
    ) {
      setError("অনুবাদের জন্য আগে ফর্মে শিরোনাম বা বিবরণ লিখুন।");
      return;
    }

    setLoadingMode(mode);
    try {
      const res = await fetch("/api/admin/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType,
          mode,
          notes,
          title: currentTitle,
          summary: currentSummary,
          body: currentBody,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
        data?: AiGeneratedFields & { model: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setError(json.message || "AI সহায়তা পাওয়া যায়নি।");
        return;
      }

      if (mode === "draft") {
        onApply({
          title: json.data.title || currentTitle,
          summary: json.data.summary || currentSummary,
          body: json.data.body || currentBody,
        });
        setPreview({
          mode,
          fields: {
            title: json.data.title,
            summary: json.data.summary,
            body: json.data.body,
          },
          model: json.data.model,
        });
      } else {
        setPreview({
          mode,
          fields: {
            title: json.data.title,
            summary: json.data.summary,
            body: json.data.body,
          },
          model: json.data.model,
        });
      }
    } catch {
      setError("নেটওয়ার্ক সমস্যার কারণে AI সংযোগ ব্যর্থ হয়েছে।");
    } finally {
      setLoadingMode(null);
    }
  };

  const handleCopy = async () => {
    if (!preview) return;
    const text = [
      preview.fields.title,
      preview.fields.summary,
      preview.fields.body,
    ]
      .filter(Boolean)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const busy = loadingMode !== null;

  return (
    <div className="space-y-2.5 rounded-2xl border border-[#006A4E]/25 bg-gradient-to-br from-[#F2FAF6] via-white to-[#FFF7F7] p-3.5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#004D38]">
          <Sparkles className="h-4 w-4 text-[#E63946]" />
          <span>AI লেখক ও অনুবাদক (বাংলা ↔ EN)</span>
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => runAssist("translate_en")}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-900 transition hover:bg-sky-100 disabled:opacity-50"
          >
            {loadingMode === "translate_en" ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Languages className="h-3 w-3" />
            )}
            <span>EN অনুবাদ</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => runAssist("translate_bn")}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#004D38] transition hover:bg-emerald-100 disabled:opacity-50"
          >
            {loadingMode === "translate_bn" ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Languages className="h-3 w-3" />
            )}
            <span>বাংলা অনুবাদ</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="মূল পয়েন্ট লিখুন (যেমন: তারিখ, স্থান, বিষয়)..."
          className="min-w-0 flex-1 rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs focus:border-[#006A4E] focus:outline-hidden sm:text-sm"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => runAssist("draft")}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#006A4E] to-[#004D38] px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition active:scale-[0.98] hover:brightness-110 disabled:opacity-50"
        >
          {loadingMode === "draft" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Wand2 className="h-3.5 w-3.5 text-amber-200" />
          )}
          <span>AI খসড়া তৈরি</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-[#E63946]/30 bg-red-50 px-3 py-1.5 text-[11px] font-semibold text-red-900">
          {error}
        </div>
      )}

      {preview && preview.mode !== "draft" && (
        <div className="space-y-2 rounded-xl border border-[#DBE7E1] bg-white p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#004D38]">
              {preview.mode === "translate_en"
                ? "ইংরেজি অনুবাদ প্রিভিউ"
                : "বাংলা অনুবাদ প্রিভিউ"}
            </span>
            <button
              type="button"
              onClick={() => setPreview(null)}
              aria-label="প্রিভিউ বন্ধ করুন"
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {preview.fields.title && (
            <div className="font-bold text-[#0D1B16]">{preview.fields.title}</div>
          )}
          {preview.fields.summary && (
            <p className="text-slate-600">{preview.fields.summary}</p>
          )}
          {preview.fields.body && (
            <p className="max-h-36 overflow-y-auto whitespace-pre-line text-slate-700">
              {preview.fields.body}
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onApply({
                  title: preview.fields.title || currentTitle,
                  summary: preview.fields.summary || currentSummary,
                  body: preview.fields.body || currentBody,
                });
                setPreview(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#004D38]"
            >
              <Check className="h-3 w-3" />
              <span>ফর্মে বসান</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
            >
              {copied ? (
                <Check className="h-3 w-3 text-[#006A4E]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              <span>{copied ? "কপি হয়েছে" : "কপি করুন"}</span>
            </button>
          </div>
        </div>
      )}

      {preview && preview.mode === "draft" && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-900">
          <span>খসড়া ফর্মে বসানো হয়েছে — যাচাই করে সংরক্ষণ করুন।</span>
          <button
            type="button"
            onClick={() => setPreview(null)}
            className="text-emerald-700 hover:underline"
          >
            ঠিক আছে
          </button>
        </div>
      )}
    </div>
  );
}
