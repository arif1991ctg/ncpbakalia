"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Image as ImageIcon, Loader2, Sparkles, X } from "lucide-react";
import {
  renderPhotocardToCanvas,
  resolvePhotocardImageUrl,
  type PhotocardFormat,
  type PhotocardPayload,
  type PhotocardTheme,
} from "@/lib/photocard/render";

export type { PhotocardPayload };

export function PhotocardGeneratorModal({
  payload,
  onClose,
}: {
  payload: PhotocardPayload | null;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [format, setFormat] = useState<PhotocardFormat>("square");
  const [theme, setTheme] = useState<PhotocardTheme>("emerald");
  const [includePhoto, setIncludePhoto] = useState(true);
  const [rendering, setRendering] = useState(false);

  const hasPhoto = Boolean(
    payload?.imageUrl && resolvePhotocardImageUrl(payload.imageUrl, 1080)
  );

  useEffect(() => {
    if (!payload) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [payload, onClose]);

  useEffect(() => {
    if (!payload) return;
    let cancelled = false;

    const run = async () => {
      setRendering(true);
      const canvas = canvasRef.current;
      if (!canvas) {
        setRendering(false);
        return;
      }
      await renderPhotocardToCanvas(canvas, {
        payload,
        format,
        theme,
        includePhoto,
      });
      if (!cancelled) setRendering(false);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [payload, format, theme, includePhoto]);

  if (!payload || typeof document === "undefined") return null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ncp-bakalia-photocard-${format}-${Date.now()}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-2.5 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#DBE7E1] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-[#F4F8F6] px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#003B2A]">
            <Sparkles className="h-4 w-4 text-[#E63946]" />
            <span>১-ক্লিক ফটোকার্ড জেনারেটর</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="rounded-full bg-white p-1.5 text-slate-600 shadow-xs hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DBE7E1] bg-[#FAFDFB] p-3 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "square", label: "স্কয়ার (১:১)" },
                  { id: "portrait", label: "পোর্ট্রেট (৪:৫)" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFormat(f.id)}
                  className={`rounded-full px-3 py-1 font-bold transition ${
                    format === f.id
                      ? "bg-[#004D38] text-white"
                      : "border border-[#DBE7E1] bg-white text-slate-700"
                  }`}
                >
                  {f.label}
                </button>
              ))}
              {(
                [
                  { id: "emerald", label: "ডার্ক এমারেল্ড" },
                  { id: "crimson", label: "জরুরি লাল" },
                  { id: "light", label: "লাইট এডিটোরিয়াল" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  className={`rounded-full px-3 py-1 font-bold transition ${
                    theme === t.id
                      ? "bg-[#E63946] text-white"
                      : "border border-[#DBE7E1] bg-white text-slate-700"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {hasPhoto && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-[#004D38]">
                <input
                  type="checkbox"
                  checked={includePhoto}
                  onChange={(e) => setIncludePhoto(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#006A4E]"
                />
                <ImageIcon className="h-3.5 w-3.5" />
                <span>ছবি দেখান</span>
              </label>
            )}
          </div>

          {/* Live Canvas Preview */}
          <div className="relative flex justify-center overflow-hidden rounded-2xl border border-[#DBE7E1] bg-slate-900/5 p-2 sm:p-4">
            {rendering && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70">
                <Loader2 className="h-6 w-6 animate-spin text-[#006A4E]" />
              </div>
            )}
            <canvas
              ref={canvasRef}
              className="max-h-[55dvh] w-auto max-w-full rounded-xl shadow-lg"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3 sm:px-6">
          <span className="text-[11px] text-slate-500">
            সম্পূর্ণ ব্রাউজারে তৈরি (০ সার্ভার/Firestore খরচ)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600"
            >
              বন্ধ
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={rendering}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#004D38] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>PNG ডাউনলোড</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
