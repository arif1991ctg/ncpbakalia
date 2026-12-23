import QRCode from "qrcode";
import {
  drawRoundedRect,
  loadCanvasImage,
  resolvePhotocardImageUrl,
} from "@/lib/photocard/render";
import { DEFAULT_SITE_HOST } from "@/lib/seo/site";

export type NcpCardStyle = "id_card" | "visiting_card";
export type NcpCardTheme = "executive_dark" | "pearl_white";

export interface NcpCardPerson {
  fullName: string;
  designation: string;
  unitLabel: string;
  memberId: string;
  photoUrl?: string | null;
  phone?: string | null;
  email?: string | null;
  dateLabel?: string | null;
  badgeLabel: string;
  qrUrl: string;
  qrLabel?: string;
}

export interface NcpCardRenderOptions {
  person: NcpCardPerson;
  style: NcpCardStyle;
  theme?: NcpCardTheme;
  showPhoto?: boolean;
  showPhone?: boolean;
  showEmail?: boolean;
}

const FONT_STACK = '"Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
  const br = w / h;
  let dw = w;
  let dh = h;
  let dx = x;
  let dy = y;
  if (ir > br) {
    dw = h * ir;
    dx = x - (dw - w) / 2;
  } else {
    dh = w / ir;
    dy = y - (dh - h) * 0.18;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawTopRibbon(ctx: CanvasRenderingContext2D, width: number, height = 10) {
  const ribbon = ctx.createLinearGradient(0, 0, width, 0);
  ribbon.addColorStop(0, "#006A4E");
  ribbon.addColorStop(0.45, "#10B981");
  ribbon.addColorStop(0.75, "#FBBF24");
  ribbon.addColorStop(1, "#E63946");
  ctx.fillStyle = ribbon;
  ctx.fillRect(0, 0, width, height);
}

function drawVerifiedCheckBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  grad.addColorStop(0, "#10B981");
  grad.addColorStop(1, "#047857");
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Crisp checkmark stroke
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = Math.max(2.5, r * 0.22);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.42, cy + r * 0.04);
  ctx.lineTo(cx - r * 0.1, cy + r * 0.36);
  ctx.lineTo(cx + r * 0.44, cy - r * 0.28);
  ctx.stroke();
  ctx.restore();
}

function drawPhoneGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  drawRoundedRect(ctx, x, y, 13, 20, 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 6.5, y + 16.5, 1.1, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawMailGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  drawRoundedRect(ctx, x, y + 2, 18, 13, 2.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 1.5, y + 4);
  ctx.lineTo(x + 9, y + 10);
  ctx.lineTo(x + 16.5, y + 4);
  ctx.stroke();
  ctx.restore();
}

function drawPinGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 8, y + 7, 5.5, Math.PI, 0);
  ctx.lineTo(x + 8, y + 17.5);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 8, y + 7, 2, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export async function renderNcpCardToCanvas(
  canvas: HTMLCanvasElement,
  options: NcpCardRenderOptions
): Promise<void> {
  const {
    person,
    style,
    theme = "executive_dark",
    showPhoto = true,
    showPhone = false,
    showEmail = false,
  } = options;
  await document.fonts.ready;

  // High-resolution photo (1000px) & crisp 520px QR so 2x Retina HD PNG exports never blur
  const photoSafeUrl =
    showPhoto && person.photoUrl ? resolvePhotocardImageUrl(person.photoUrl, 1000) : "";

  const [logoImg, photoImg, qrDataUrl] = await Promise.all([
    loadCanvasImage("/images/ncp-logo.png"),
    photoSafeUrl ? loadCanvasImage(photoSafeUrl) : Promise.resolve(null),
    QRCode.toDataURL(person.qrUrl, {
      width: 520,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#003325", light: "#FFFFFF" },
    }).catch(() => ""),
  ]);
  const qrImg = qrDataUrl ? await loadImgFallback(qrDataUrl) : null;

  if (style === "id_card") {
    drawPortraitIdCard(canvas, person, theme, logoImg, photoImg, qrImg);
  } else {
    drawLandscapeVisitingCard(
      canvas,
      person,
      theme,
      logoImg,
      photoImg,
      qrImg,
      showPhone,
      showEmail
    );
  }
}

async function loadImgFallback(dataUrl: string): Promise<HTMLImageElement | null> {
  return loadCanvasImage(dataUrl);
}

function drawPortraitIdCard(
  canvas: HTMLCanvasElement,
  person: NcpCardPerson,
  theme: NcpCardTheme,
  logoImg: HTMLImageElement | null,
  photoImg: HTMLImageElement | null,
  qrImg: HTMLImageElement | null
) {
  // 2x Retina HD Portrait ID Card (1360x2160 PNG using 680x1080 logical layout)
  const SCALE = 2;
  const W = 680;
  const H = 1080;
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.save();
  ctx.scale(SCALE, SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const isDarkBody = theme === "executive_dark";

  // Card Base
  ctx.fillStyle = isDarkBody ? "#02251B" : "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  // Header Backdrop
  const headerH = 296;
  const headerGrad = ctx.createLinearGradient(0, 0, W, headerH);
  headerGrad.addColorStop(0, "#002B1F");
  headerGrad.addColorStop(0.6, "#004D38");
  headerGrad.addColorStop(1, "#006A4E");
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, W, headerH);

  // Architectural diagonal sheen
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1.5;
  for (let i = -100; i < W + 150; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 120, headerH);
    ctx.stroke();
  }
  ctx.restore();

  const glow = ctx.createRadialGradient(W - 60, 40, 10, W - 60, 40, 260);
  glow.addColorStop(0, "rgba(230,57,70,0.28)");
  glow.addColorStop(1, "rgba(230,57,70,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, headerH);

  drawTopRibbon(ctx, W, 12);

  // Lanyard Slot Cutout
  drawRoundedRect(ctx, W / 2 - 48, 28, 96, 14, 7);
  ctx.fillStyle = "rgba(255,255,255,0.32)";
  ctx.fill();

  // Logo + Organization Name
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(96, 118, 42, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#FCD34D";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(96, 118, 37, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImg, 59, 81, 74, 74);
    ctx.restore();
  }

  ctx.textBaseline = "top";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 28px ${FONT_STACK}`;
  ctx.fillText("জাতীয় নাগরিক পার্টি (এনসিপি)", 152, 86);

  ctx.fillStyle = "#FDE68A";
  ctx.font = `600 18px ${FONT_STACK}`;
  ctx.fillText("বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর", 152, 124);

  // Portrait Frame
  const pw = 252;
  const ph = 282;
  const px = (W - pw) / 2;
  const py = 188;

  ctx.save();
  drawRoundedRect(ctx, px - 6, py - 6, pw + 12, ph + 12, 32);
  ctx.fillStyle = isDarkBody ? "#033B2B" : "#FFFFFF";
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, px, py, pw, ph, 26);
  ctx.fillStyle = isDarkBody ? "#004D38" : "#EAF2EE";
  ctx.fill();
  ctx.clip();
  if (photoImg) {
    drawCoverImage(ctx, photoImg, px, py, pw, ph);
  } else {
    ctx.fillStyle = isDarkBody ? "#FDE68A" : "#004D38";
    ctx.font = `700 96px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.fillText(person.fullName.trim().charAt(0) || "ন", W / 2, py + 82);
    ctx.textAlign = "left";
  }
  ctx.restore();

  ctx.strokeStyle = isDarkBody ? "#FCD34D" : "#006A4E";
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, px, py, pw, ph, 26);
  ctx.stroke();

  // Status / Role Pill centered under Photo
  ctx.font = `700 19px ${FONT_STACK}`;
  const badgeText = person.badgeLabel || "সদস্য";
  const badgeW = Math.min(W - 120, ctx.measureText(badgeText).width + 54);
  drawRoundedRect(ctx, (W - badgeW) / 2, py + ph - 20, badgeW, 42, 21);
  ctx.fillStyle = "#E63946";
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.fillText(badgeText, W / 2, py + ph - 10, badgeW - 24);

  // Person Name & Designation
  let y = py + ph + 40;
  ctx.fillStyle = isDarkBody ? "#FFFFFF" : "#0D1B16";
  ctx.font = `700 ${person.fullName.length > 22 ? 32 : 38}px ${FONT_STACK}`;
  ctx.fillText(person.fullName, W / 2, y, W - 80);

  y += 52;
  ctx.fillStyle = isDarkBody ? "#FDE68A" : "#006A4E";
  ctx.font = `700 24px ${FONT_STACK}`;
  ctx.fillText(person.designation, W / 2, y, W - 90);

  y += 38;
  ctx.fillStyle = isDarkBody ? "#A7F3D0" : "#475569";
  ctx.font = `600 20px ${FONT_STACK}`;
  ctx.fillText(person.unitLabel, W / 2, y, W - 90);

  // ID Chip
  y += 42;
  const idW = 360;
  drawRoundedRect(ctx, (W - idW) / 2, y, idW, 48, 14);
  ctx.fillStyle = isDarkBody ? "rgba(255,255,255,0.08)" : "#F4F8F6";
  ctx.fill();
  ctx.strokeStyle = isDarkBody ? "rgba(252,211,77,0.45)" : "#DBE7E1";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = isDarkBody ? "#FDE68A" : "#004D38";
  ctx.font = `700 22px "Plus Jakarta Sans", monospace`;
  ctx.fillText(`ID: ${person.memberId}`, W / 2, y + 12, idW - 24);

  // QR + Info Row near Bottom
  const qrBoxY = H - 270;
  ctx.textAlign = "left";

  ctx.fillStyle = isDarkBody ? "rgba(255,255,255,0.14)" : "#E2ECE7";
  ctx.fillRect(48, qrBoxY - 22, W - 96, 2);

  if (qrImg) {
    drawRoundedRect(ctx, 56, qrBoxY, 152, 152, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = isDarkBody ? "rgba(252,211,77,0.65)" : "#DBE7E1";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.drawImage(qrImg, 66, qrBoxY + 10, 132, 132);
  }

  const infoX = 232;
  ctx.fillStyle = isDarkBody ? "#A7F3D0" : "#004D38";
  ctx.font = `700 20px ${FONT_STACK}`;
  ctx.fillText(person.qrLabel || "QR স্ক্যান করে যাচাই করুন", infoX, qrBoxY + 12);

  ctx.fillStyle = isDarkBody ? "#E2E8F0" : "#475569";
  ctx.font = `600 18px ${FONT_STACK}`;
  let detailY = qrBoxY + 46;
  if (person.dateLabel) {
    ctx.fillText(person.dateLabel, infoX, detailY, W - infoX - 48);
    detailY += 32;
  }
  ctx.fillText("বাকলিয়া থানা (ওয়ার্ড ১৭, ১৮, ১৯, ৩৫)", infoX, detailY, W - infoX - 48);
  detailY += 32;
  ctx.fillStyle = isDarkBody ? "#FDE68A" : "#64748B";
  ctx.font = `600 17px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(
    typeof window !== "undefined" ? window.location.host : DEFAULT_SITE_HOST,
    infoX,
    detailY
  );

  // Bottom Authorized Footer Strip
  ctx.fillStyle = "#001C14";
  ctx.fillRect(0, H - 82, W, 82);
  ctx.fillStyle = "#E63946";
  ctx.fillRect(0, H - 82, W, 4);

  ctx.fillStyle = "#FDE68A";
  ctx.textAlign = "center";
  ctx.font = `700 19px ${FONT_STACK}`;
  ctx.fillText("অফিসিয়াল ডিজিটাল পরিচয়পত্র • এনসিপি বাকলিয়া", W / 2, H - 52);

  ctx.restore();
}

function drawLandscapeVisitingCard(
  canvas: HTMLCanvasElement,
  person: NcpCardPerson,
  theme: NcpCardTheme,
  logoImg: HTMLImageElement | null,
  photoImg: HTMLImageElement | null,
  qrImg: HTMLImageElement | null,
  showPhone: boolean,
  showEmail: boolean
) {
  // 2x Retina HD Visiting Card (2160x1280 PNG rendered on 1080x640 logical coordinates)
  const SCALE = 2;
  const W = 1080;
  const H = 640;
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.save();
  ctx.scale(SCALE, SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.textBaseline = "top";

  const isDark = theme === "executive_dark";

  if (isDark) {
    // ── LUXURY EXECUTIVE DARK EMERALD & GOLD VISITING CARD ──────────────────
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#001C14");
    bg.addColorStop(0.45, "#003D2C");
    bg.addColorStop(1, "#011A13");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric executive arcs + diagonal lattice
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.035)";
    ctx.lineWidth = 1.5;
    for (let i = -200; i < W + 240; i += 52) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - 180, H);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(W - 80, H + 60, 420, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(252,211,77,0.08)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Soft studio radial lighting
    const goldGlow = ctx.createRadialGradient(210, 260, 30, 210, 260, 420);
    goldGlow.addColorStop(0, "rgba(16,185,129,0.22)");
    goldGlow.addColorStop(1, "rgba(16,185,129,0)");
    ctx.fillStyle = goldGlow;
    ctx.fillRect(0, 0, W, H);

    const crimsonGlow = ctx.createRadialGradient(W - 100, 70, 15, W - 100, 70, 340);
    crimsonGlow.addColorStop(0, "rgba(230,57,70,0.24)");
    crimsonGlow.addColorStop(1, "rgba(230,57,70,0)");
    ctx.fillStyle = crimsonGlow;
    ctx.fillRect(0, 0, W, H);

    // Subtle Glass Card Surface on Right Info Area
    ctx.save();
    drawRoundedRect(ctx, 326, 132, W - 368, H - 224, 28);
    ctx.fillStyle = "rgba(255,255,255,0.055)";
    ctx.fill();
    ctx.strokeStyle = "rgba(252,211,77,0.22)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  } else {
    // ── VIP PEARL WHITE & EMERALD SPINE VISITING CARD ───────────────────────
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, W, H);

    // Subtle light geometric watermark accents
    const lightGlow = ctx.createRadialGradient(W - 120, 120, 20, W - 120, 120, 420);
    lightGlow.addColorStop(0, "rgba(0,106,78,0.06)");
    lightGlow.addColorStop(1, "rgba(0,106,78,0)");
    ctx.fillStyle = lightGlow;
    ctx.fillRect(0, 0, W, H);

    // Left Emerald Spine Panel
    const spineW = 310;
    const spineGrad = ctx.createLinearGradient(0, 0, spineW, H);
    spineGrad.addColorStop(0, "#002A1F");
    spineGrad.addColorStop(0.55, "#004D38");
    spineGrad.addColorStop(1, "#003325");
    ctx.fillStyle = spineGrad;
    ctx.fillRect(0, 0, spineW, H);

    // Gold vertical accent line separating Spine and Pearl Paper
    const goldEdge = ctx.createLinearGradient(0, 0, 0, H);
    goldEdge.addColorStop(0, "#FBBF24");
    goldEdge.addColorStop(0.5, "#10B981");
    goldEdge.addColorStop(1, "#E63946");
    ctx.fillStyle = goldEdge;
    ctx.fillRect(spineW, 0, 5, H);
  }

  drawTopRibbon(ctx, W, 10);

  if (isDark) {
    // Top Brand Header (Full Width on Dark)
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(82, 72, 36, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#FCD34D";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(82, 72, 31, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logoImg, 51, 41, 62, 62);
      ctx.restore();
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 28px ${FONT_STACK}`;
    ctx.fillText("জাতীয় নাগরিক পার্টি (এনসিপি)", 134, 43);

    ctx.fillStyle = "#FDE68A";
    ctx.font = `600 18px ${FONT_STACK}`;
    ctx.fillText("বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর", 134, 80);

    // Top-right Designation Badge
    ctx.font = `700 18px ${FONT_STACK}`;
    const pillText = person.badgeLabel || "ভিজিটিং কার্ড";
    const pillW = Math.min(270, ctx.measureText(pillText).width + 44);
    const pillGrad = ctx.createLinearGradient(W - pillW - 44, 46, W - 44, 88);
    pillGrad.addColorStop(0, "#E63946");
    pillGrad.addColorStop(1, "#B91C1C");
    drawRoundedRect(ctx, W - pillW - 44, 48, pillW, 40, 20);
    ctx.fillStyle = pillGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(253,224,71,0.55)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.fillText(pillText, W - pillW / 2 - 44, 57, pillW - 20);
    ctx.textAlign = "left";

    // Left Portrait Column
    const px = 54;
    const py = 148;
    const pw = 236;
    const ph = 286;

    ctx.save();
    drawRoundedRect(ctx, px - 4, py - 4, pw + 8, ph + 8, 28);
    ctx.fillStyle = "rgba(252,211,77,0.3)";
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, px, py, pw, ph, 24);
    ctx.fillStyle = "#003B2A";
    ctx.fill();
    ctx.clip();
    if (photoImg) {
      drawCoverImage(ctx, photoImg, px, py, pw, ph);
    } else {
      ctx.fillStyle = "#FDE68A";
      ctx.font = `700 88px ${FONT_STACK}`;
      ctx.textAlign = "center";
      ctx.fillText(person.fullName.trim().charAt(0) || "ন", px + pw / 2, py + 86);
      ctx.textAlign = "left";
    }
    ctx.restore();

    ctx.strokeStyle = "#FCD34D";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, px, py, pw, ph, 24);
    ctx.stroke();

    // Verified green seal overlapping corner of portrait
    drawVerifiedCheckBadge(ctx, px + pw - 16, py + ph - 16, 20);

    // Location & ID pill neatly beneath portrait
    ctx.fillStyle = "#A7F3D0";
    ctx.font = `600 16px "Plus Jakarta Sans", monospace`;
    ctx.textAlign = "center";
    ctx.fillText(person.memberId, px + pw / 2, py + ph + 24);
    ctx.textAlign = "left";

    // Right Glass Panel Text
    const ix = 358;
    const maxMidW = 456;

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${person.fullName.length > 22 ? 32 : 39}px ${FONT_STACK}`;
    ctx.fillText(person.fullName, ix, 160, maxMidW);

    // Golden Accent Bar under Name
    const barGrad = ctx.createLinearGradient(ix, 214, ix + 130, 214);
    barGrad.addColorStop(0, "#FBBF24");
    barGrad.addColorStop(1, "#E63946");
    drawRoundedRect(ctx, ix, 216, 120, 4, 2);
    ctx.fillStyle = barGrad;
    ctx.fill();

    ctx.fillStyle = "#FDE68A";
    ctx.font = `700 24px ${FONT_STACK}`;
    ctx.fillText(person.designation, ix, 236, maxMidW);

    ctx.fillStyle = "#A7F3D0";
    ctx.font = `600 18px ${FONT_STACK}`;
    ctx.fillText(person.unitLabel, ix, 274, maxMidW);

    // Contact Details with Vector Glyphs
    let cy = 324;
    if (showPhone && person.phone) {
      drawPhoneGlyph(ctx, ix + 2, cy + 2, "#FDE68A");
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 22px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(person.phone, ix + 28, cy, maxMidW - 30);
      cy += 38;
    }

    if (showEmail && person.email) {
      drawMailGlyph(ctx, ix, cy + 2, "#A7F3D0");
      ctx.fillStyle = "#E2E8F0";
      ctx.font = `600 18px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(person.email, ix + 28, cy, maxMidW - 30);
      cy += 34;
    }

    drawPinGlyph(ctx, ix, cy + 2, "#FF6B74");
    ctx.fillStyle = "#D1FAE5";
    ctx.font = `600 17px ${FONT_STACK}`;
    ctx.fillText("বাকলিয়া থানা, চট্টগ্রাম মহানগর, বাংলাদেশ", ix + 26, cy, maxMidW - 30);

    // Right QR Verification Box
    const qx = W - 238;
    const qy = 178;
    drawRoundedRect(ctx, qx, qy, 174, 212, 22);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(252,211,77,0.7)";
    ctx.lineWidth = 2;
    ctx.stroke();

    if (qrImg) {
      ctx.drawImage(qrImg, qx + 12, qy + 12, 150, 150);
    }
    ctx.fillStyle = "#003325";
    ctx.textAlign = "center";
    ctx.font = `700 14px ${FONT_STACK}`;
    ctx.fillText(person.qrLabel || "QR স্ক্যান যাচাই", qx + 87, qy + 170);
    ctx.fillStyle = "#047857";
    ctx.font = `700 11px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText("SCAN TO VERIFY", qx + 87, qy + 190);
    ctx.textAlign = "left";

    // Executive Bottom Bar
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.fillRect(0, H - 72, W, 72);
    ctx.fillStyle = "#E63946";
    ctx.fillRect(0, H - 72, W, 3);

    ctx.fillStyle = "#ECFDF5";
    ctx.font = `600 17px ${FONT_STACK}`;
    ctx.fillText(
      person.dateLabel || "বাকলিয়া থানা • ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫",
      54,
      H - 44,
      620
    );

    ctx.textAlign = "right";
    ctx.fillStyle = "#FDE68A";
    ctx.font = `700 19px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      typeof window !== "undefined" ? window.location.host : DEFAULT_SITE_HOST,
      W - 54,
      H - 45
    );
    ctx.textAlign = "left";
  } else {
    // ── PEARL WHITE VIP PRINT VISITING CARD ─────────────────────────────────
    // Left Spine Content (Logo + Portrait + Committee Seal)
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(155, 86, 40, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#FCD34D";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(155, 86, 35, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logoImg, 120, 51, 70, 70);
      ctx.restore();
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 20px ${FONT_STACK}`;
    ctx.fillText("জাতীয় নাগরিক পার্টি (এনসিপি)", 155, 138);
    ctx.fillStyle = "#FDE68A";
    ctx.font = `600 15px ${FONT_STACK}`;
    ctx.fillText("বাকলিয়া থানা কমিটি", 155, 168);

    // Portrait centered on Left Spine
    const px = 47;
    const py = 212;
    const pw = 216;
    const ph = 256;
    ctx.save();
    drawRoundedRect(ctx, px, py, pw, ph, 24);
    ctx.fillStyle = "#003B2A";
    ctx.fill();
    ctx.clip();
    if (photoImg) {
      drawCoverImage(ctx, photoImg, px, py, pw, ph);
    } else {
      ctx.fillStyle = "#FDE68A";
      ctx.font = `700 80px ${FONT_STACK}`;
      ctx.fillText(person.fullName.trim().charAt(0) || "ন", 155, py + 76);
    }
    ctx.restore();

    ctx.strokeStyle = "#FCD34D";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, px, py, pw, ph, 24);
    ctx.stroke();
    drawVerifiedCheckBadge(ctx, px + pw - 14, py + ph - 14, 19);

    ctx.fillStyle = "#A7F3D0";
    ctx.font = `700 15px "Plus Jakarta Sans", monospace`;
    ctx.fillText(person.memberId, 155, 492);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = `600 14px ${FONT_STACK}`;
    ctx.fillText("চট্টগ্রাম মহানগর, বাংলাদেশ", 155, 524);
    ctx.textAlign = "left";

    // Right Crisp White Executive Paper Area
    const ix = 356;
    const maxRightW = 468;

    // Top-right Crimson Pill
    ctx.font = `700 18px ${FONT_STACK}`;
    const pillText = person.badgeLabel || "ভিজিটিং কার্ড";
    const pillW = Math.min(260, ctx.measureText(pillText).width + 44);
    drawRoundedRect(ctx, ix, 48, pillW, 38, 19);
    ctx.fillStyle = "#E63946";
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.fillText(pillText, ix + pillW / 2, 57, pillW - 20);
    ctx.textAlign = "left";

    ctx.fillStyle = "#0D1B16";
    ctx.font = `700 ${person.fullName.length > 22 ? 32 : 40}px ${FONT_STACK}`;
    ctx.fillText(person.fullName, ix, 118, maxRightW);

    drawRoundedRect(ctx, ix, 174, 130, 4.5, 2);
    ctx.fillStyle = "#006A4E";
    ctx.fill();

    ctx.fillStyle = "#C81E2B";
    ctx.font = `700 25px ${FONT_STACK}`;
    ctx.fillText(person.designation, ix, 196, maxRightW);

    ctx.fillStyle = "#004D38";
    ctx.font = `600 19px ${FONT_STACK}`;
    ctx.fillText(person.unitLabel, ix, 236, maxRightW);

    // Subtle divider
    ctx.fillStyle = "#E2ECE7";
    ctx.fillRect(ix, 282, maxRightW, 2);

    let cy = 306;
    if (showPhone && person.phone) {
      drawPhoneGlyph(ctx, ix + 2, cy + 2, "#006A4E");
      ctx.fillStyle = "#0D1B16";
      ctx.font = `700 22px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(person.phone, ix + 28, cy, maxRightW - 30);
      cy += 40;
    }

    if (showEmail && person.email) {
      drawMailGlyph(ctx, ix, cy + 2, "#006A4E");
      ctx.fillStyle = "#334155";
      ctx.font = `600 18px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(person.email, ix + 28, cy, maxRightW - 30);
      cy += 36;
    }

    drawPinGlyph(ctx, ix, cy + 2, "#E63946");
    ctx.fillStyle = "#475569";
    ctx.font = `600 17px ${FONT_STACK}`;
    ctx.fillText("বাকলিয়া থানা, চট্টগ্রাম মহানগর, বাংলাদেশ", ix + 26, cy, maxRightW - 30);

    // Right QR Verification Box
    const qx = W - 226;
    const qy = 196;
    drawRoundedRect(ctx, qx, qy, 178, 218, 22);
    ctx.fillStyle = "#F4F8F6";
    ctx.fill();
    ctx.strokeStyle = "#CBE0D6";
    ctx.lineWidth = 2;
    ctx.stroke();

    if (qrImg) {
      ctx.drawImage(qrImg, qx + 14, qy + 14, 150, 150);
    }
    ctx.fillStyle = "#003325";
    ctx.textAlign = "center";
    ctx.font = `700 14px ${FONT_STACK}`;
    ctx.fillText(person.qrLabel || "QR স্ক্যান যাচাই", qx + 89, qy + 174);
    ctx.fillStyle = "#047857";
    ctx.font = `700 11px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText("SCAN TO VERIFY", qx + 89, qy + 194);
    ctx.textAlign = "left";

    // Crisp Bottom Accent Strip on White Side
    ctx.fillStyle = "#F4F8F6";
    ctx.fillRect(315, H - 68, W - 315, 68);
    ctx.fillStyle = "#DBE7E1";
    ctx.fillRect(315, H - 68, W - 315, 2);

    ctx.fillStyle = "#475569";
    ctx.font = `600 16px ${FONT_STACK}`;
    ctx.fillText(
      person.dateLabel || "অফিসিয়াল ডিজিটাল ভিজিটিং কার্ড",
      356,
      H - 42,
      440
    );

    ctx.textAlign = "right";
    ctx.fillStyle = "#004D38";
    ctx.font = `700 18px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      typeof window !== "undefined" ? window.location.host : DEFAULT_SITE_HOST,
      W - 48,
      H - 43
    );
    ctx.textAlign = "left";
  }

  ctx.restore();
}
