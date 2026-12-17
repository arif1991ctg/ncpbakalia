"use client";

import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Award, Check, Copy, Download, Loader2, ShieldCheck } from "lucide-react";
import { getInterestLabelBn, getWardLabelBn } from "@/lib/membership/validation";
import { formatBengaliDate } from "@/lib/utils/bengali";

export interface ApprovedMemberCardData {
  application_id: string;
  full_name: string;
  ward: string;
  interested_in: string;
  photo_url?: string | null;
  approved_at: string;
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getCorsPhotoUrl(raw?: string | null): string {
  const clean = raw?.trim() ?? "";
  if (!clean) return "";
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
      return `${prefix}f_jpg,q_auto:good,w_480,h_480,c_fill,g_face/${norm}`;
    }
  }
  return clean;
}

function roundRect(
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

export function MemberDigitalCard({ member }: { member: ApprovedMemberCardData }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendering, setRendering] = useState(true);
  const [copiedCaption, setCopiedCaption] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const drawCard = async () => {
      setRendering(true);
      await document.fonts.ready;
      if (cancelled) return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const W = 1080;
      const H = 680;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const fontStack = '"Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
      const verifyOrigin =
        typeof window !== "undefined" ? window.location.origin : "https://ncpbakalia.vercel.app";
      const verifyUrl = `${verifyOrigin}/join/track?id=${encodeURIComponent(member.application_id)}`;

      const [logoImg, photoImg, qrDataUrl] = await Promise.all([
        loadImg("/images/ncp-logo.png"),
        member.photo_url ? loadImg(getCorsPhotoUrl(member.photo_url)) : Promise.resolve(null),
        QRCode.toDataURL(verifyUrl, {
          width: 240,
          margin: 1,
          color: { dark: "#003325", light: "#FFFFFF" },
        }).catch(() => ""),
      ]);
      const qrImg = qrDataUrl ? await loadImg(qrDataUrl) : null;
      if (cancelled) return;

      // Background card
      drawCardBackground(ctx, W, H);

      // Header
      if (logoImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(92, 86, 44, 0, Math.PI * 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#FCD34D";
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(92, 86, 38, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(logoImg, 54, 48, 76, 76);
        ctx.restore();
      }

      ctx.textBaseline = "top";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 32px ${fontStack}`;
      ctx.fillText("জাতীয় নাগরিক পার্টি (এনসিপি)", 154, 52);

      ctx.fillStyle = "#FDE68A";
      ctx.font = `600 20px ${fontStack}`;
      ctx.fillText("বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর", 154, 96);

      // Verified member pill (top-right)
      drawChip(ctx, W - 266, 58, 212, 48, "#E63946", "অনুমোদিত সদস্য", fontStack, "#FFFFFF");

      // Divider
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(54, 158, W - 108, 2);

      // Member Photo
      const px = 58;
      const py = 198;
      const pw = 230;
      const ph = 270;
      ctx.save();
      roundRect(ctx, px, py, pw, ph, 24);
      ctx.fillStyle = "#003B2A";
      ctx.fill();
      ctx.clip();
      if (photoImg) {
        const ir = photoImg.naturalWidth / Math.max(1, photoImg.naturalHeight);
        const br = pw / ph;
        let dw = pw;
        let dh = ph;
        let dx = px;
        let dy = py;
        if (ir > br) {
          dw = ph * ir;
          dx = px - (dw - pw) / 2;
        } else {
          dh = pw / ir;
          dy = py - (dh - ph) * 0.2;
        }
        ctx.drawImage(photoImg, dx, dy, dw, dh);
      } else {
        ctx.fillStyle = "#FDE68A";
        ctx.font = `700 84px ${fontStack}`;
        ctx.textAlign = "center";
        ctx.fillText(member.full_name.trim().charAt(0) || "ন", px + pw / 2, py + 82);
        ctx.textAlign = "left";
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(252,211,77,0.85)";
      ctx.lineWidth = 4;
      roundRect(ctx, px, py, pw, ph, 24);
      ctx.stroke();

      // Member Info Column
      const ix = 326;
      ctx.fillStyle = "#A7F3D0";
      ctx.font = `600 18px ${fontStack}`;
      ctx.fillText("সদস্যের নাম", ix, 206);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 ${member.full_name.length > 26 ? 34 : 42}px ${fontStack}`;
      ctx.fillText(member.full_name, ix, 236, 460);

      // Ward & Role Pills
      const wardLabel = getWardLabelBn(member.ward);
      const roleLabel = getInterestLabelBn(member.interested_in);

      ctx.fillStyle = "#A7F3D0";
      ctx.font = `600 18px ${fontStack}`;
      ctx.fillText("ওয়ার্ড ও সম্পৃক্ততা", ix, 318);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 26px ${fontStack}`;
      ctx.fillText(`${wardLabel}  •  ${roleLabel}`, ix, 348, 470);

      ctx.fillStyle = "#A7F3D0";
      ctx.font = `600 18px ${fontStack}`;
      ctx.fillText("সদস্য / আবেদন আইডি", ix, 412);

      ctx.fillStyle = "#FDE68A";
      ctx.font = `700 28px "Plus Jakarta Sans", monospace`;
      ctx.fillText(member.application_id, ix, 442);

      // QR Code Block (Right)
      const qx = W - 238;
      const qy = 228;
      ctx.fillStyle = "#FFFFFF";
      roundRect(ctx, qx, qy, 184, 214, 20);
      ctx.fill();
      if (qrImg) {
        ctx.drawImage(qrImg, qx + 12, qy + 12, 160, 160);
      }
      ctx.fillStyle = "#003325";
      ctx.textAlign = "center";
      ctx.font = `700 15px ${fontStack}`;
      ctx.fillText("স্ক্যান করে যাচাই করুন", qx + 92, qy + 180);
      ctx.textAlign = "left";

      // Footer
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.fillRect(0, H - 96, W, 96);
      ctx.fillStyle = "#E63946";
      ctx.fillRect(0, H - 96, W, 4);

      ctx.fillStyle = "#ECFDF5";
      ctx.font = `600 20px ${fontStack}`;
      ctx.fillText(
        `অনুমোদনের তারিখ: ${formatBengaliDate(member.approved_at)}`,
        58,
        H - 58
      );

      ctx.textAlign = "right";
      ctx.fillStyle = "#FDE68A";
      ctx.font = `700 21px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(
        typeof window !== "undefined" ? window.location.host : "ncpbakalia.vercel.app",
        W - 58,
        H - 58
      );
      ctx.textAlign = "left";

      setRendering(false);
    };

    void drawCard();
    return () => {
      cancelled = true;
    };
  }, [member]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `NCP-Member-Card-${member.application_id}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  const handleCopyShareText = async () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://ncpbakalia.vercel.app";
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
          <span>আপনার ডিজিটাল সদস্য কার্ড প্রস্তুত!</span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-[#004D38]">
          <ShieldCheck className="h-3.5 w-3.5" />
          QR যাচাইযোগ্য
        </span>
      </div>

      <div className="relative flex justify-center overflow-hidden rounded-2xl border border-[#DBE7E1] bg-[#00281d] p-2 shadow-inner">
        {rendering && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/40">
            <Loader2 className="h-6 w-6 animate-spin text-white" />
          </div>
        )}
        <canvas ref={canvasRef} className="h-auto w-full rounded-xl" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleDownload}
          disabled={rendering}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#004D38] disabled:opacity-60 sm:flex-none sm:text-sm"
        >
          <Download className="h-4 w-4" />
          <span>কার্ড ডাউনলোড (PNG)</span>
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

function drawCardBackground(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#002B1F");
  grad.addColorStop(0.55, "#004D38");
  grad.addColorStop(1, "#012117");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W - 140, 120, 20, W - 140, 120, 360);
  glow.addColorStop(0, "rgba(252,211,77,0.18)");
  glow.addColorStop(1, "rgba(252,211,77,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const ribbon = ctx.createLinearGradient(0, 0, W, 0);
  ribbon.addColorStop(0, "#006A4E");
  ribbon.addColorStop(0.5, "#10B981");
  ribbon.addColorStop(0.8, "#F59E0B");
  ribbon.addColorStop(1, "#E63946");
  ctx.fillStyle = ribbon;
  ctx.fillRect(0, 0, W, 12);
}

function drawChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bg: string,
  text: string,
  fontStack: string,
  fg: string
) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.font = `700 20px ${fontStack}`;
  ctx.fillText(text, x + w / 2, y + 12);
  ctx.textAlign = "left";
}
