"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  QrCode,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

interface BarcodeDetectionResult {
  rawValue?: string;
}

interface NativeBarcodeDetector {
  detect: (source: ImageBitmapSource) => Promise<BarcodeDetectionResult[]>;
}

type BarcodeDetectorCtor = new (opts?: { formats?: string[] }) => NativeBarcodeDetector;

function getBarcodeDetector(): BarcodeDetectorCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { BarcodeDetector?: BarcodeDetectorCtor };
  return typeof w.BarcodeDetector === "function" ? w.BarcodeDetector : null;
}

function parseScannedQrTarget(rawValue: string): string | null {
  const clean = rawValue.trim();
  if (!clean) return null;

  // Accept direct NCP Card IDs
  const upper = clean.toUpperCase();
  if (/^NCP-BKL-(\d{4}-[A-Z0-9]{4,10}|L-\d+)$/.test(upper)) {
    return `/verify/${encodeURIComponent(upper)}`;
  }

  // Accept our own /verify/<code> URLs or legacy /join/track?id=<code> URLs
  try {
    const parsed = new URL(clean);
    if (parsed.pathname.startsWith("/verify/")) {
      const code = parsed.pathname.slice("/verify/".length).split("/")[0] ?? "";
      const ref = parsed.searchParams.get("ref");
      if (code) {
        return ref
          ? `/verify/${encodeURIComponent(code)}?ref=${encodeURIComponent(ref)}`
          : `/verify/${encodeURIComponent(code)}`;
      }
    }
    if (parsed.pathname.startsWith("/join/track")) {
      const id = parsed.searchParams.get("id");
      if (id) return `/verify/${encodeURIComponent(id.trim().toUpperCase())}`;
    }
  } catch {
    // Not a URL
  }

  return null;
}

export function VerifyPortalClient() {
  const router = useRouter();
  const [cardId, setCardId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = cardId.trim().toUpperCase().replace(/\s+/g, "");
    if (!cleaned || cleaned.length < 5) {
      setError("অনুগ্রহ করে সঠিক সদস্য বা নেতার কার্ড আইডি লিখুন।");
      return;
    }
    router.push(`/verify/${encodeURIComponent(cleaned)}`);
  };

  const startCameraScan = async () => {
    setError(null);
    const Detector = getBarcodeDetector();
    if (!Detector) {
      setError(
        "এই ব্রাউজারে ইন-পেজ QR স্ক্যানার সাপোর্ট নেই — ফোনের সাধারণ ক্যামেরা অ্যাপ দিয়ে কার্ডের QR স্ক্যান করুন অথবা নিচে কার্ড আইডি লিখে যাচাই করুন।"
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("ক্যামেরা অ্যাক্সেস পাওয়া যায়নি। নিচের বক্সে কার্ড আইডি লিখে যাচাই করুন।");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setScanning(true);

      const detector = new Detector({ formats: ["qr_code"] });

      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);

      let busy = false;
      const tick = () => {
        if (!streamRef.current) return;
        const video = videoRef.current;
        if (video && video.readyState >= 2 && !busy) {
          busy = true;
          void detector
            .detect(video)
            .then((codes) => {
              const raw = codes[0]?.rawValue;
              if (raw) {
                const target = parseScannedQrTarget(raw);
                stopCamera();
                if (target) {
                  router.push(target);
                } else {
                  setError("এই QR কোডটি এনসিপি বাকলিয়ার বৈধ কার্ড কোড নয়।");
                }
                return;
              }
            })
            .catch(() => {})
            .finally(() => {
              busy = false;
            });
        }
        rafRef.current = window.requestAnimationFrame(tick);
      };
      rafRef.current = window.requestAnimationFrame(tick);
    } catch {
      stopCamera();
      setError("ক্যামেরা চালু করা যায়নি (অনুমতি নাও থাকতে পারে)। কার্ড আইডি লিখে যাচাই করুন।");
    }
  };

  const handleImageScan = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const Detector = getBarcodeDetector();
    if (!Detector) {
      setError(
        "এই ব্রাউজারে ছবি থেকে QR স্ক্যান সাপোর্ট নেই — ফোনের ক্যামেরা বা Google Lens ব্যবহার করুন অথবা আইডি লিখুন।"
      );
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const detector = new Detector({ formats: ["qr_code"] });
      const codes = await detector.detect(bitmap);
      bitmap.close?.();
      const raw = codes[0]?.rawValue;
      if (!raw) {
        setError("ছবিতে কোনো স্পষ্ট QR কোড খুঁজে পাওয়া যায়নি।");
        return;
      }
      const target = parseScannedQrTarget(raw);
      if (!target) {
        setError("এই QR কোডটি এনসিপি বাকলিয়ার বৈধ কার্ড কোড নয়।");
        return;
      }
      router.push(target);
    } catch {
      setError("QR ছবি পড়া যায়নি। অনুগ্রহ করে স্পষ্ট ছবি দিন অথবা আইডি লিখুন।");
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-3xl border border-[#DBE7E1] bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-5 flex items-start gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#004D38] text-white shadow-xs">
            <QrCode className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#0D1B16] sm:text-xl">
              স্মার্ট QR ও কার্ড আইডি যাচাই
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
              যেকোনো সদস্য বা কমিটি নেতার ডিজিটাল আইডি কার্ড অথবা ভিজিটিং কার্ডের
              QR কোড স্ক্যান করে বা কার্ড আইডি লিখে তাৎক্ষণিক বৈধতা যাচাই করুন।
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-900 sm:text-sm"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
            <span>{error}</span>
          </div>
        )}

        {/* Camera & Upload QR Scan Buttons */}
        <div className="mb-5 grid gap-2.5 sm:grid-cols-2">
          {!scanning ? (
            <button
              type="button"
              onClick={() => void startCameraScan()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#004D38] to-[#006A4E] px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:brightness-110 sm:text-sm"
            >
              <Camera className="h-4 w-4 text-amber-300" />
              <span>ক্যামেরা দিয়ে QR স্ক্যান করুন</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#E63946] px-4 py-3 text-xs font-extrabold text-white shadow-sm sm:text-sm"
            >
              <X className="h-4 w-4" />
              <span>ক্যামেরা বন্ধ করুন</span>
            </button>
          )}

          <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#006A4E]/30 bg-[#F4F8F6] px-4 py-3 text-xs font-bold text-[#004D38] transition hover:bg-emerald-50 sm:text-sm">
            <ImageIcon className="h-4 w-4 text-[#006A4E]" />
            <span>কার্ডের ছবি থেকে QR স্ক্যান</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleImageScan(e.target.files?.[0])}
            />
          </label>
        </div>

        {/* Live Camera Video View */}
        {scanning && (
          <div className="relative mb-5 overflow-hidden rounded-2xl border-2 border-[#006A4E] bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              className="aspect-[4/3] w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-44 w-44 rounded-2xl border-2 border-amber-300/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
            </div>
            <div className="bg-[#003325] px-3 py-1.5 text-center text-[11px] font-bold text-amber-200">
              কার্ডের QR কোডটি ফ্রেমের ভেতর ধরুন...
            </div>
          </div>
        )}

        {/* Manual Card ID Lookup */}
        <form onSubmit={handleManualSubmit} className="space-y-3 border-t border-slate-100 pt-4">
          <label htmlFor="verify-card-id" className="block text-xs font-bold text-[#0D1B16] sm:text-sm">
            অথবা কার্ড আইডি (Member / Leader ID) লিখে যাচাই করুন
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="verify-card-id"
              type="text"
              required
              value={cardId}
              onChange={(e) => setCardId(e.target.value)}
              placeholder="NCP-BKL-2026-XXXXXX বা NCP-BKL-L-01"
              className="flex-1 rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3.5 py-2.5 font-mono text-sm uppercase focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
            />
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#006A4E] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#004D38] sm:text-sm"
            >
              <Search className="h-4 w-4" />
              <span>যাচাই করুন</span>
            </button>
          </div>
        </form>
      </div>

      {/* Verification Legend */}
      <div className="grid gap-3 text-xs sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <div className="flex items-center gap-1.5 font-extrabold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-[#006A4E]" />
            <span>সবুজ ব্যাজ = বৈধ</span>
          </div>
          <p className="mt-1 text-slate-600">
            অনুমোদিত সদস্য বা সক্রিয় কমিটি নেতার আসল ডিজিটাল কার্ড।
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
          <div className="flex items-center gap-1.5 font-extrabold text-amber-900">
            <ShieldCheck className="h-4 w-4 text-amber-700" />
            <span>হলুদ ব্যাজ = অপেক্ষমাণ</span>
          </div>
          <p className="mt-1 text-slate-600">
            আবেদন প্রক্রিয়াধীন; এখনো চূড়ান্তভাবে অনুমোদিত সদস্য নন।
          </p>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-3.5">
          <div className="flex items-center gap-1.5 font-extrabold text-red-900">
            <AlertCircle className="h-4 w-4 text-[#E63946]" />
            <span>লাল ব্যাজ = অবৈধ</span>
          </div>
          <p className="mt-1 text-slate-600">
            বাতিলকৃত, নিষ্ক্রিয় অথবা ভুয়া/অজানা কার্ড আইডি।
          </p>
        </div>
      </div>
    </div>
  );
}
