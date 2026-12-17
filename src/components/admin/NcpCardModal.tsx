"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CreditCard,
  Download,
  IdCard,
  Image as ImageIcon,
  Loader2,
  Mail,
  Phone,
  X,
} from "lucide-react";
import {
  renderNcpCardToCanvas,
  type NcpCardPerson,
  type NcpCardStyle,
  type NcpCardTheme,
} from "@/lib/cards/render-ncp-card";

export interface AdminCardSubject {
  kind: "leader" | "applicant";
  person: NcpCardPerson;
  defaultStyle?: NcpCardStyle;
  isApproved?: boolean;
}

function NcpCardModalInner({
  subject,
  onClose,
}: {
  subject: AdminCardSubject;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [style, setStyle] = useState<NcpCardStyle>(
    () => subject.defaultStyle ?? (subject.kind === "leader" ? "visiting_card" : "id_card")
  );
  const [theme, setTheme] = useState<NcpCardTheme>("executive_dark");
  const [showPhoto, setShowPhoto] = useState(() => Boolean(subject.person.photoUrl));
  const [showPhone, setShowPhone] = useState(() => Boolean(subject.person.phone));
  const [showEmail, setShowEmail] = useState(() => Boolean(subject.person.email));
  const [overrideBadge, setOverrideBadge] = useState(() => subject.person.badgeLabel);
  const [rendering, setRendering] = useState(true);

  useEffect(() => {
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
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      await renderNcpCardToCanvas(canvas, {
        style,
        theme,
        showPhoto,
        showPhone,
        showEmail,
        person: {
          ...subject.person,
          badgeLabel: overrideBadge.trim() || subject.person.badgeLabel,
        },
      });
      if (!cancelled) setRendering(false);
    };

    void draw();
    return () => {
      cancelled = true;
    };
  }, [subject, style, theme, showPhoto, showPhone, showEmail, overrideBadge]);

  const handleStyleSwitch = (nextStyle: NcpCardStyle) => {
    setRendering(true);
    setStyle(nextStyle);
  };

  const handleThemeSwitch = (nextTheme: NcpCardTheme) => {
    setRendering(true);
    setTheme(nextTheme);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const prefix = style === "id_card" ? "NCP-ID" : "NCP-Visiting";
      a.download = `${prefix}-${subject.person.memberId}.png`;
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
          <div className="min-w-0">
            <h3 className="truncate text-sm font-extrabold text-[#003B2A] sm:text-base">
              {subject.person.fullName} — কার্ড জেনারেটর
            </h3>
            <p className="truncate text-[11px] text-slate-500">
              {subject.person.designation} • আইডি: {subject.person.memberId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="shrink-0 rounded-full bg-white p-1.5 text-slate-600 shadow-xs hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-4 sm:p-5">
          {/* Style Tabs */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-1.5">
            <button
              type="button"
              onClick={() => handleStyleSwitch("visiting_card")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                style === "visiting_card"
                  ? "bg-[#004D38] text-white shadow-xs"
                  : "text-slate-700 hover:bg-white"
              }`}
            >
              <CreditCard className="h-4 w-4" />
              <span>ভিজিটিং কার্ড</span>
            </button>
            <button
              type="button"
              onClick={() => handleStyleSwitch("id_card")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                style === "id_card"
                  ? "bg-[#004D38] text-white shadow-xs"
                  : "text-slate-700 hover:bg-white"
              }`}
            >
              <IdCard className="h-4 w-4" />
              <span>আইডি কার্ড</span>
            </button>
          </div>

          {/* Theme Tabs */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-1.5">
            <button
              type="button"
              onClick={() => handleThemeSwitch("executive_dark")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                theme === "executive_dark"
                  ? "bg-[#06291E] text-[#FDE047] shadow-xs"
                  : "text-slate-700 hover:bg-white"
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full border border-[#FDE047]/70 bg-[#06291E]" />
              <span>এক্সিকিউটিভ ডার্ক</span>
            </button>
            <button
              type="button"
              onClick={() => handleThemeSwitch("pearl_white")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                theme === "pearl_white"
                  ? "border border-[#005B3F]/20 bg-white text-[#004D38] shadow-xs"
                  : "text-slate-700 hover:bg-white"
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full border border-slate-300 bg-white" />
              <span>প্রিমিয়াম হোয়াইট</span>
            </button>
          </div>

          {/* Toggles + Badge Customization */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#DBE7E1] bg-[#FAFDFB] p-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              {subject.person.photoUrl && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-[#004D38]">
                  <input
                    type="checkbox"
                    checked={showPhoto}
                    onChange={(e) => {
                      setRendering(true);
                      setShowPhoto(e.target.checked);
                    }}
                    className="h-3.5 w-3.5 accent-[#006A4E]"
                  />
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>ছবি</span>
                </label>
              )}
              {style === "visiting_card" && subject.person.phone && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-[#004D38]">
                  <input
                    type="checkbox"
                    checked={showPhone}
                    onChange={(e) => {
                      setRendering(true);
                      setShowPhone(e.target.checked);
                    }}
                    className="h-3.5 w-3.5 accent-[#006A4E]"
                  />
                  <Phone className="h-3.5 w-3.5" />
                  <span>মোবাইল</span>
                </label>
              )}
              {style === "visiting_card" && subject.person.email && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-[#004D38]">
                  <input
                    type="checkbox"
                    checked={showEmail}
                    onChange={(e) => {
                      setRendering(true);
                      setShowEmail(e.target.checked);
                    }}
                    className="h-3.5 w-3.5 accent-[#006A4E]"
                  />
                  <Mail className="h-3.5 w-3.5" />
                  <span>ইমেইল</span>
                </label>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500">ব্যাজ:</span>
              <input
                type="text"
                value={overrideBadge}
                onChange={(e) => {
                  setRendering(true);
                  setOverrideBadge(e.target.value);
                }}
                className="w-40 rounded-lg border border-[#DBE7E1] bg-white px-2 py-1 text-xs font-semibold"
              />
            </div>
          </div>

          {/* Live Canvas Preview */}
          <div className="relative flex justify-center overflow-hidden rounded-2xl border border-[#DBE7E1] bg-slate-900/5 p-3">
            {rendering && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70">
                <Loader2 className="h-6 w-6 animate-spin text-[#006A4E]" />
              </div>
            )}
            <canvas
              ref={canvasRef}
              className={
                style === "id_card"
                  ? "max-h-[460px] w-auto max-w-full rounded-2xl shadow-lg"
                  : "h-auto w-full rounded-xl shadow-lg"
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3 sm:px-6">
          <span className="text-[11px] text-slate-500">
            যেকোনো সময় ব্রাউজারে HD PNG ডাউনলোড (০ কোটা খরচ)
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

export function NcpCardModal({
  subject,
  onClose,
}: {
  subject: AdminCardSubject | null;
  onClose: () => void;
}) {
  if (!subject || typeof document === "undefined") return null;
  return (
    <NcpCardModalInner
      key={`${subject.kind}:${subject.person.memberId}:${subject.person.fullName}`}
      subject={subject}
      onClose={onClose}
    />
  );
}
