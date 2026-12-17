"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Image as ImageIcon, Loader2, Sparkles, X } from "lucide-react";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";

export interface PhotocardPayload {
  badge: string;
  title: string;
  subtitle?: string;
  dateText?: string;
  referenceNo?: string | null;
  imageUrl?: string | null;
}

type CardFormat = "square" | "portrait";
type CardTheme = "emerald" | "light";

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getCorsSafeCloudinaryJpg(url: string, width = 1080): string {
  const clean = url.split("#")[0]?.trim() ?? "";
  if (!clean || clean.toLowerCase().includes(".pdf")) return "";
  if (clean.includes("res.cloudinary.com") && clean.includes("/image/upload/")) {
    const marker = "/image/upload/";
    const idx = clean.indexOf(marker);
    if (idx !== -1) {
      const prefix = clean.slice(0, idx + marker.length);
      let after = clean.slice(idx + marker.length);
      const firstSeg = after.split("/")[0] || "";
      if (firstSeg.includes("_") && !/^v\d+$/.test(firstSeg)) {
        after = after.slice(firstSeg.length + 1);
      }
      const norm = after.replace(/\.(webp|avif|png|jpeg|gif)$/i, ".jpg");
      return `${prefix}f_jpg,q_auto:good,w_${width},c_limit/${norm}`;
    }
  }
  return optimizeCloudinaryUrl(clean, width);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  // If words were truncated, append ellipsis cleanly
  const consumedWords = lines.join(" ").split(/\s+/).length;
  if (consumedWords < words.length && lines.length > 0) {
    let last = lines[lines.length - 1]!;
    while (last.length > 4 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function PhotocardGeneratorModal({
  payload,
  onClose,
}: {
  payload: PhotocardPayload | null;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [format, setFormat] = useState<CardFormat>("square");
  const [theme, setTheme] = useState<CardTheme>("emerald");
  const [includePhoto, setIncludePhoto] = useState(true);
  const [rendering, setRendering] = useState(false);

  const safeImageUrl = payload?.imageUrl
    ? getCorsSafeCloudinaryJpg(payload.imageUrl, 1080)
    : "";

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

    const render = async () => {
      setRendering(true);
      await document.fonts.ready;
      if (cancelled) return;

      const canvas = canvasRef.current;
      if (!canvas) {
        setRendering(false);
        return;
      }

      const W = 1080;
      const H = format === "square" ? 1080 : 1350;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setRendering(false);
        return;
      }

      const isDark = theme === "emerald";
      const fontStack = '"Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';

      // Background
      if (isDark) {
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, "#002B1F");
        bg.addColorStop(0.55, "#004D38");
        bg.addColorStop(1, "#01241A");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Subtle glows
        const glow1 = ctx.createRadialGradient(W - 120, 120, 20, W - 120, 120, 380);
        glow1.addColorStop(0, "rgba(230,57,70,0.22)");
        glow1.addColorStop(1, "rgba(230,57,70,0)");
        ctx.fillStyle = glow1;
        ctx.fillRect(0, 0, W, H);

        const glow2 = ctx.createRadialGradient(140, H - 180, 20, 140, H - 180, 420);
        glow2.addColorStop(0, "rgba(16,185,129,0.20)");
        glow2.addColorStop(1, "rgba(16,185,129,0)");
        ctx.fillStyle = glow2;
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = "#F4F8F6";
        ctx.fillRect(0, 0, W, H);
        // Subtle card inset border
        ctx.strokeStyle = "#DBE7E1";
        ctx.lineWidth = 4;
        drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 40);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
        ctx.stroke();
      }

      // Top tricolor ribbon
      const ribbon = ctx.createLinearGradient(0, 0, W, 0);
      ribbon.addColorStop(0, "#006A4E");
      ribbon.addColorStop(0.5, "#10B981");
      ribbon.addColorStop(0.8, "#F59E0B");
      ribbon.addColorStop(1, "#E63946");
      ctx.fillStyle = ribbon;
      ctx.fillRect(0, 0, W, 16);

      // Load Logo & Optional Photo in parallel
      const [logoImg, photoImg] = await Promise.all([
        loadCanvasImage("/images/ncp-logo.png"),
        includePhoto && safeImageUrl ? loadCanvasImage(safeImageUrl) : Promise.resolve(null),
      ]);
      if (cancelled) return;

      const padX = 72;
      let cursorY = 74;

      // Brand Header
      if (logoImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(padX + 46, cursorY + 46, 48, 0, Math.PI * 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
        ctx.strokeStyle = isDark ? "rgba(252,211,77,0.7)" : "#006A4E";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(padX + 46, cursorY + 46, 42, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(logoImg, padX + 4, cursorY + 4, 84, 84);
        ctx.restore();
      }

      ctx.textBaseline = "top";
      ctx.fillStyle = isDark ? "#FFFFFF" : "#003B2A";
      ctx.font = `700 34px ${fontStack}`;
      ctx.fillText("জাতীয় নাগরিক পার্টি (এনসিপি)", padX + 118, cursorY + 10);

      ctx.fillStyle = isDark ? "#FDE68A" : "#C81E2B";
      ctx.font = `600 22px ${fontStack}`;
      ctx.fillText("বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর", padX + 118, cursorY + 56);

      cursorY += 132;

      // Badge & Date Row
      ctx.font = `700 22px ${fontStack}`;
      const badgeText = payload.badge || "সংবাদ";
      const badgeW = ctx.measureText(badgeText).width + 44;
      drawRoundedRect(ctx, padX, cursorY, badgeW, 46, 23);
      ctx.fillStyle = "#E63946";
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(badgeText, padX + 22, cursorY + 10);

      if (payload.dateText) {
        ctx.fillStyle = isDark ? "rgba(236,253,245,0.85)" : "#475569";
        ctx.font = `600 22px ${fontStack}`;
        ctx.fillText(payload.dateText, padX + badgeW + 24, cursorY + 10);
      }

      cursorY += 74;

      // Photo Block (if present and toggled on)
      if (photoImg) {
        const photoH = format === "square" ? 410 : 540;
        const photoW = W - padX * 2;
        ctx.save();
        drawRoundedRect(ctx, padX, cursorY, photoW, photoH, 28);
        ctx.clip();

        // Cover fit math
        const imgRatio = photoImg.naturalWidth / Math.max(1, photoImg.naturalHeight);
        const boxRatio = photoW / photoH;
        let dw = photoW;
        let dh = photoH;
        let dx = padX;
        let dy = cursorY;
        if (imgRatio > boxRatio) {
          dw = photoH * imgRatio;
          dx = padX - (dw - photoW) / 2;
        } else {
          dh = photoW / imgRatio;
          dy = cursorY - (dh - photoH) * 0.25; // keep heads nicely framed
        }
        ctx.drawImage(photoImg, dx, dy, dw, dh);
        ctx.restore();

        // Subtle photo frame border
        ctx.strokeStyle = isDark ? "rgba(255,255,255,0.22)" : "#DBE7E1";
        ctx.lineWidth = 3;
        drawRoundedRect(ctx, padX, cursorY, photoW, photoH, 28);
        ctx.stroke();

        cursorY += photoH + 38;
      }

      // Headline
      const availableForText = H - cursorY - 145;
      const headlineSize = photoImg
        ? payload.title.length > 75
          ? 42
          : 50
        : payload.title.length > 85
          ? 50
          : 60;
      ctx.font = `700 ${headlineSize}px ${fontStack}`;
      ctx.fillStyle = isDark ? "#FFFFFF" : "#0D1B16";
      const maxHeadLines = photoImg ? (format === "square" ? 3 : 4) : 5;
      const headLines = wrapText(ctx, payload.title, W - padX * 2, maxHeadLines);
      const lineH = headlineSize * 1.38;

      headLines.forEach((line, i) => {
        ctx.fillText(line, padX, cursorY + i * lineH);
      });
      cursorY += headLines.length * lineH + 18;

      // Optional Subtitle / Summary
      if (payload.subtitle && availableForText > headLines.length * lineH + 75) {
        ctx.font = `400 25px ${fontStack}`;
        ctx.fillStyle = isDark ? "rgba(209,250,229,0.9)" : "#334155";
        const subLines = wrapText(
          ctx,
          payload.subtitle,
          W - padX * 2,
          photoImg ? 2 : 3
        );
        subLines.forEach((line, i) => {
          ctx.fillText(line, padX, cursorY + i * 38);
        });
      }

      // Footer Bar
      const footerY = H - 108;
      ctx.fillStyle = isDark ? "rgba(0,0,0,0.32)" : "#004D38";
      ctx.fillRect(0, footerY, W, 108);

      ctx.fillStyle = "#E63946";
      ctx.fillRect(0, footerY, W, 4);

      const host =
        typeof window !== "undefined" ? window.location.host : "ncpbakalia.vercel.app";
      ctx.fillStyle = "#FDE68A";
      ctx.font = `700 24px ${fontStack}`;
      ctx.fillText(
        payload.referenceNo ? `স্মারক: ${payload.referenceNo}` : "অফিসিয়াল প্রকাশনা",
        padX,
        footerY + 38
      );

      ctx.textAlign = "right";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 24px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(host, W - padX, footerY + 38);
      ctx.textAlign = "left";

      setRendering(false);
    };

    void render();
    return () => {
      cancelled = true;
    };
  }, [payload, format, theme, includePhoto, safeImageUrl]);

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

            {safeImageUrl && (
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
