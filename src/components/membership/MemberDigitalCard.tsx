"use client";

import React, { useEffect, useRef, useState } from "react";
import { Award, Check, Copy, CreditCard, Download, IdCard, Loader2, ShieldCheck } from "lucide-react";
import { getInterestLabelBn, getWardLabelBn } from "@/lib/membership/validation";
import { DEFAULT_SITE_URL } from "@/lib/seo/site";
import { formatBengaliDate } from "@/lib/utils/bengali";
import {
  renderNcpCardToCanvas,
  type NcpCardStyle,
  type NcpCardTheme,
} from "@/lib/cards/render-ncp-card";

export interface ApprovedMemberCardData {
  application_id: string;
  full_name: string;
  ward: string;
  interested_in: string;
  photo_url?: string | null;
  approved_at: string;
}

export function MemberDigitalCard({ member }: { member: ApprovedMemberCardData }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [style, setStyle] = useState<NcpCardStyle>("id_card");
  const [theme, setTheme] = useState<NcpCardTheme>("executive_dark");
  const [rendering, setRendering] = useState(true);
  const [copiedCaption, setCopiedCaption] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const verifyOrigin =
        typeof window !== "undefined" ? window.location.origin : DEFAULT_SITE_URL;
      const verifyUrl = `${verifyOrigin}/verify/${encodeURIComponent(member.application_id)}`;

      await renderNcpCardToCanvas(canvas, {
        style,
        theme,
        showPhoto: true,
        person: {
          fullName: member.full_name,
          designation: getInterestLabelBn(member.interested_in),
          unitLabel: getWardLabelBn(member.ward),
          memberId: member.application_id,
          photoUrl: member.photo_url,
          badgeLabel: "অনুমোদিত সদস্য",
          dateLabel: `অনুমোদিত: ${formatBengaliDate(member.approved_at)}`,
          qrUrl: verifyUrl,
          qrLabel: "স্ক্যান করে যাচাই",
        },
      });
      if (!cancelled) setRendering(false);
    };

    void draw();
    return () => {
      cancelled = true;
    };
  }, [member, style, theme]);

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
      a.download = `NCP-${style === "id_card" ? "ID" : "Visiting"}-${member.application_id}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  const handleCopyShareText = async () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : DEFAULT_SITE_URL;
    const text = `আমি জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি (${getWardLabelBn(member.ward)})-এ অনুমোদিত সদস্য হিসেবে যুক্ত হয়েছি!\nসদস্য আইডি: ${member.application_id}\n${origin}/join`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-4 rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 via-white to-amber-50/40 p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#003B2A]">
          <Award className="h-5 w-5 text-[#E63946]" />
          <span>আপনার এনসিপি ডিজিটাল কার্ড প্রস্তুত!</span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-[#004D38]">
          <ShieldCheck className="h-3.5 w-3.5" />
          QR যাচাইযোগ্য
        </span>
      </div>

      {/* Switch between ID Card and Visiting Card */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#DBE7E1] bg-white p-1.5">
        <button
          type="button"
          onClick={() => handleStyleSwitch("id_card")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
            style === "id_card"
              ? "bg-[#004D38] text-white shadow-xs"
              : "text-slate-600 hover:bg-[#F4F8F6]"
          }`}
        >
          <IdCard className="h-4 w-4" />
          <span>আইডি কার্ড</span>
        </button>
        <button
          type="button"
          onClick={() => handleStyleSwitch("visiting_card")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
            style === "visiting_card"
              ? "bg-[#004D38] text-white shadow-xs"
              : "text-slate-600 hover:bg-[#F4F8F6]"
          }`}
        >
          <CreditCard className="h-4 w-4" />
          <span>ভিজিটিং কার্ড</span>
        </button>
      </div>

      {/* Card Theme Selector */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#DBE7E1] bg-white p-1.5">
        <button
          type="button"
          onClick={() => handleThemeSwitch("executive_dark")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
            theme === "executive_dark"
              ? "bg-[#06291E] text-[#FDE047] shadow-xs"
              : "text-slate-600 hover:bg-[#F4F8F6]"
          }`}
        >
          <span className="h-2.5 w-2.5 rounded-full border border-[#FDE047]/70 bg-[#06291E]" />
          <span>এক্সিকিউটিভ ডার্ক</span>
        </button>
        <button
          type="button"
          onClick={() => handleThemeSwitch("pearl_white")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
            theme === "pearl_white"
              ? "border border-[#005B3F]/25 bg-[#F4F8F6] text-[#004D38] shadow-xs"
              : "text-slate-600 hover:bg-[#F4F8F6]"
          }`}
        >
          <span className="h-2.5 w-2.5 rounded-full border border-slate-300 bg-white" />
          <span>প্রিমিয়াম হোয়াইট</span>
        </button>
      </div>

      <div className="relative flex justify-center overflow-hidden rounded-2xl border border-[#DBE7E1] bg-slate-900/5 p-2.5 shadow-inner sm:p-4">
        {rendering && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60">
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

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleDownload}
          disabled={rendering}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#004D38] disabled:opacity-60 sm:flex-none sm:text-sm"
        >
          <Download className="h-4 w-4" />
          <span>
            {style === "id_card" ? "আইডি কার্ড ডাউনলোড" : "ভিজিটিং কার্ড ডাউনলোড"}
          </span>
        </button>

        <button
          type="button"
          onClick={handleCopyShareText}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#006A4E]/30 bg-white px-4 py-2.5 text-xs font-bold text-[#004D38] transition hover:bg-emerald-50 sm:flex-none sm:text-sm"
        >
          {copiedCaption ? (
            <>
              <Check className="h-4 w-4 text-[#006A4E]" />
              <span>শেয়ার টেক্সট কপি হয়েছে</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              <span>শেয়ার বার্তা কপি</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
