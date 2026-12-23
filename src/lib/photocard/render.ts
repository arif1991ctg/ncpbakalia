import { DEFAULT_SITE_HOST } from "@/lib/seo/site";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";

export interface PhotocardPayload {
  badge: string;
  title: string;
  subtitle?: string;
  dateText?: string;
  referenceNo?: string | null;
  imageUrl?: string | null;
}

export type PhotocardFormat = "square" | "portrait";
export type PhotocardTheme = "emerald" | "crimson" | "light";

export function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function resolvePhotocardImageUrl(url: string, width = 1080): string {
  const clean = url.split("#")[0]?.trim() ?? "";
  if (!clean) return "";
  if (clean.startsWith("data:") || clean.startsWith("blob:")) {
    return clean;
  }
  if (clean.toLowerCase().includes(".pdf")) return "";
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

export function drawRoundedRect(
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

export async function renderPhotocardToCanvas(
  canvas: HTMLCanvasElement,
  options: {
    payload: PhotocardPayload;
    format: PhotocardFormat;
    theme: PhotocardTheme;
    includePhoto: boolean;
  }
): Promise<void> {
  const { payload, format, theme, includePhoto } = options;
  await document.fonts.ready;

  const W = 1080;
  const H = format === "square" ? 1080 : 1350;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const isLight = theme === "light";
  const isCrimson = theme === "crimson";
  const fontStack = '"Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';

  // Background
  if (isLight) {
    ctx.fillStyle = "#F4F8F6";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#DBE7E1";
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 40);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.stroke();
  } else if (isCrimson) {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#3B0A12");
    bg.addColorStop(0.55, "#5C101B");
    bg.addColorStop(1, "#1F060A");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow1 = ctx.createRadialGradient(W - 120, 120, 20, W - 120, 120, 380);
    glow1.addColorStop(0, "rgba(251,191,36,0.22)");
    glow1.addColorStop(1, "rgba(251,191,36,0)");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, W, H);

    const glow2 = ctx.createRadialGradient(140, H - 180, 20, 140, H - 180, 420);
    glow2.addColorStop(0, "rgba(0,106,78,0.28)");
    glow2.addColorStop(1, "rgba(0,106,78,0)");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);
  } else {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#002B1F");
    bg.addColorStop(0.55, "#004D38");
    bg.addColorStop(1, "#01241A");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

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
  }

  // Top tricolor ribbon
  const ribbon = ctx.createLinearGradient(0, 0, W, 0);
  ribbon.addColorStop(0, "#006A4E");
  ribbon.addColorStop(0.5, "#10B981");
  ribbon.addColorStop(0.8, "#F59E0B");
  ribbon.addColorStop(1, "#E63946");
  ctx.fillStyle = ribbon;
  ctx.fillRect(0, 0, W, 16);

  const safeImageUrl = payload.imageUrl
    ? resolvePhotocardImageUrl(payload.imageUrl, 1080)
    : "";

  const [logoImg, photoImg] = await Promise.all([
    loadCanvasImage("/images/ncp-logo.png"),
    includePhoto && safeImageUrl ? loadCanvasImage(safeImageUrl) : Promise.resolve(null),
  ]);

  const padX = 72;
  let cursorY = 74;

  // Brand Header
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(padX + 46, cursorY + 46, 48, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = !isLight ? "rgba(252,211,77,0.75)" : "#006A4E";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(padX + 46, cursorY + 46, 42, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImg, padX + 4, cursorY + 4, 84, 84);
    ctx.restore();
  }

  ctx.textBaseline = "top";
  ctx.fillStyle = !isLight ? "#FFFFFF" : "#003B2A";
  ctx.font = `700 34px ${fontStack}`;
  ctx.fillText("জাতীয় নাগরিক পার্টি (এনসিপি)", padX + 118, cursorY + 10);

  ctx.fillStyle = !isLight ? "#FDE68A" : "#C81E2B";
  ctx.font = `600 22px ${fontStack}`;
  ctx.fillText("বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর", padX + 118, cursorY + 56);

  cursorY += 132;

  // Badge & Date Row
  ctx.font = `700 22px ${fontStack}`;
  const badgeText = (payload.badge || "সংবাদ").trim();
  const badgeW = ctx.measureText(badgeText).width + 44;
  drawRoundedRect(ctx, padX, cursorY, badgeW, 46, 23);
  ctx.fillStyle = isCrimson ? "#FBBF24" : "#E63946";
  ctx.fill();
  ctx.fillStyle = isCrimson ? "#1F060A" : "#FFFFFF";
  ctx.fillText(badgeText, padX + 22, cursorY + 10);

  if (payload.dateText?.trim()) {
    ctx.fillStyle = !isLight ? "rgba(236,253,245,0.88)" : "#475569";
    ctx.font = `600 22px ${fontStack}`;
    ctx.fillText(payload.dateText.trim(), padX + badgeW + 24, cursorY + 10);
  }

  cursorY += 74;

  // Photo Block (when provided)
  if (photoImg) {
    const photoH = format === "square" ? 410 : 540;
    const photoW = W - padX * 2;
    ctx.save();
    drawRoundedRect(ctx, padX, cursorY, photoW, photoH, 28);
    ctx.clip();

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
      dy = cursorY - (dh - photoH) * 0.25;
    }
    ctx.drawImage(photoImg, dx, dy, dw, dh);
    ctx.restore();

    ctx.strokeStyle = !isLight ? "rgba(255,255,255,0.22)" : "#DBE7E1";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, padX, cursorY, photoW, photoH, 28);
    ctx.stroke();

    cursorY += photoH + 38;
  }

  // Headline
  const displayTitle = payload.title.trim() || "শিরোনাম লিখুন...";
  const availableForText = H - cursorY - 145;
  const headlineSize = photoImg
    ? displayTitle.length > 75
      ? 42
      : 50
    : displayTitle.length > 85
      ? 50
      : 60;
  ctx.font = `700 ${headlineSize}px ${fontStack}`;
  ctx.fillStyle = !isLight ? "#FFFFFF" : "#0D1B16";
  const maxHeadLines = photoImg ? (format === "square" ? 3 : 4) : 5;
  const headLines = wrapText(ctx, displayTitle, W - padX * 2, maxHeadLines);
  const lineH = headlineSize * 1.38;

  headLines.forEach((line, i) => {
    ctx.fillText(line, padX, cursorY + i * lineH);
  });
  cursorY += headLines.length * lineH + 18;

  // Subtitle / Quote
  if (payload.subtitle?.trim() && availableForText > headLines.length * lineH + 75) {
    ctx.font = `400 25px ${fontStack}`;
    ctx.fillStyle = !isLight ? "rgba(236,253,245,0.9)" : "#334155";
    const subLines = wrapText(
      ctx,
      payload.subtitle.trim(),
      W - padX * 2,
      photoImg ? 2 : 3
    );
    subLines.forEach((line, i) => {
      ctx.fillText(line, padX, cursorY + i * 38);
    });
  }

  // Footer Bar
  const footerY = H - 108;
  ctx.fillStyle = !isLight ? "rgba(0,0,0,0.34)" : "#004D38";
  ctx.fillRect(0, footerY, W, 108);

  ctx.fillStyle = isCrimson ? "#FBBF24" : "#E63946";
  ctx.fillRect(0, footerY, W, 4);

  const host =
    typeof window !== "undefined" ? window.location.host : DEFAULT_SITE_HOST;
  ctx.fillStyle = "#FDE68A";
  ctx.font = `700 24px ${fontStack}`;
  ctx.fillText(
    payload.referenceNo?.trim() || "অফিসিয়াল প্রকাশনা",
    padX,
    footerY + 38
  );

  ctx.textAlign = "right";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 24px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(host, W - padX, footerY + 38);
  ctx.textAlign = "left";
}
