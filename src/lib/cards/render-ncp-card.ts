import QRCode from "qrcode";
import {
  drawRoundedRect,
  loadCanvasImage,
  resolvePhotocardImageUrl,
} from "@/lib/photocard/render";

export type NcpCardStyle = "id_card" | "visiting_card";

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
    dy = y - (dh - h) * 0.2;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawTopRibbon(ctx: CanvasRenderingContext2D, width: number, height = 12) {
  const ribbon = ctx.createLinearGradient(0, 0, width, 0);
  ribbon.addColorStop(0, "#006A4E");
  ribbon.addColorStop(0.5, "#10B981");
  ribbon.addColorStop(0.8, "#F59E0B");
  ribbon.addColorStop(1, "#E63946");
  ctx.fillStyle = ribbon;
  ctx.fillRect(0, 0, width, height);
}

export async function renderNcpCardToCanvas(
  canvas: HTMLCanvasElement,
  options: NcpCardRenderOptions
): Promise<void> {
  const { person, style, showPhoto = true, showPhone = false, showEmail = false } = options;
  await document.fonts.ready;

  const photoSafeUrl =
    showPhoto && person.photoUrl ? resolvePhotocardImageUrl(person.photoUrl, 600) : "";

  const [logoImg, photoImg, qrDataUrl] = await Promise.all([
    loadCanvasImage("/images/ncp-logo.png"),
    photoSafeUrl ? loadCanvasImage(photoSafeUrl) : Promise.resolve(null),
    QRCode.toDataURL(person.qrUrl, {
      width: 260,
      margin: 1,
      color: { dark: "#003325", light: "#FFFFFF" },
    }).catch(() => ""),
  ]);
  const qrImg = qrDataUrl ? await loadCanvasImage(qrDataUrl) : null;

  if (style === "id_card") {
    drawPortraitIdCard(canvas, person, logoImg, photoImg, qrImg);
  } else {
    drawLandscapeVisitingCard(
      canvas,
      person,
      logoImg,
      photoImg,
      qrImg,
      showPhone,
      showEmail
    );
  }
}

function drawPortraitIdCard(
  canvas: HTMLCanvasElement,
  person: NcpCardPerson,
  logoImg: HTMLImageElement | null,
  photoImg: HTMLImageElement | null,
  qrImg: HTMLImageElement | null
) {
  const W = 680;
  const H = 1080;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Clean White ID Body
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  // Header Emerald Curve Backdrop
  const headerH = 300;
  const headerGrad = ctx.createLinearGradient(0, 0, W, headerH);
  headerGrad.addColorStop(0, "#002B1F");
  headerGrad.addColorStop(0.6, "#004D38");
  headerGrad.addColorStop(1, "#006A4E");
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, W, headerH);

  // Subtle decorative glow in header
  const glow = ctx.createRadialGradient(W - 60, 40, 10, W - 60, 40, 260);
  glow.addColorStop(0, "rgba(230,57,70,0.28)");
  glow.addColorStop(1, "rgba(230,57,70,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, headerH);

  drawTopRibbon(ctx, W, 12);

  // Lanyard Slot Cutout Visual
  drawRoundedRect(ctx, W / 2 - 48, 28, 96, 14, 7);
  ctx.fillStyle = "rgba(255,255,255,0.28)";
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

  // Centered Portrait Frame overlapping Header
  const pw = 250;
  const ph = 280;
  const px = (W - pw) / 2;
  const py = 192;

  ctx.save();
  drawRoundedRect(ctx, px - 6, py - 6, pw + 12, ph + 12, 32);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, px, py, pw, ph, 26);
  ctx.fillStyle = "#EAF2EE";
  ctx.fill();
  ctx.clip();
  if (photoImg) {
    drawCoverImage(ctx, photoImg, px, py, pw, ph);
  } else {
    ctx.fillStyle = "#004D38";
    ctx.font = `700 96px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.fillText(person.fullName.trim().charAt(0) || "ন", W / 2, py + 82);
    ctx.textAlign = "left";
  }
  ctx.restore();

  ctx.strokeStyle = "#006A4E";
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, px, py, pw, ph, 26);
  ctx.stroke();

  // Status / Role Pill centered under Photo
  ctx.font = `700 20px ${FONT_STACK}`;
  const badgeText = person.badgeLabel || "সদস্য";
  const badgeW = Math.min(W - 120, ctx.measureText(badgeText).width + 52);
  drawRoundedRect(ctx, (W - badgeW) / 2, py + ph - 20, badgeW, 42, 21);
  ctx.fillStyle = "#E63946";
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.fillText(badgeText, W / 2, py + ph - 10, badgeW - 24);

  // Person Name & Designation
  let y = py + ph + 42;
  ctx.fillStyle = "#0D1B16";
  ctx.font = `700 ${person.fullName.length > 22 ? 32 : 38}px ${FONT_STACK}`;
  ctx.fillText(person.fullName, W / 2, y, W - 80);

  y += 52;
  ctx.fillStyle = "#006A4E";
  ctx.font = `700 24px ${FONT_STACK}`;
  ctx.fillText(person.designation, W / 2, y, W - 90);

  y += 38;
  ctx.fillStyle = "#475569";
  ctx.font = `600 20px ${FONT_STACK}`;
  ctx.fillText(person.unitLabel, W / 2, y, W - 90);

  // ID Chip
  y += 42;
  const idW = 360;
  drawRoundedRect(ctx, (W - idW) / 2, y, idW, 48, 14);
  ctx.fillStyle = "#F4F8F6";
  ctx.fill();
  ctx.strokeStyle = "#DBE7E1";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#004D38";
  ctx.font = `700 22px "Plus Jakarta Sans", monospace`;
  ctx.fillText(`ID: ${person.memberId}`, W / 2, y + 12, idW - 24);

  // QR + Info Row near Bottom
  const qrBoxY = H - 270;
  ctx.textAlign = "left";

  // Soft divider
  ctx.fillStyle = "#E2ECE7";
  ctx.fillRect(48, qrBoxY - 22, W - 96, 2);

  if (qrImg) {
    drawRoundedRect(ctx, 56, qrBoxY, 152, 152, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#DBE7E1";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.drawImage(qrImg, 66, qrBoxY + 10, 132, 132);
  }

  const infoX = 232;
  ctx.fillStyle = "#004D38";
  ctx.font = `700 20px ${FONT_STACK}`;
  ctx.fillText(person.qrLabel || "QR স্ক্যান করে যাচাই করুন", infoX, qrBoxY + 12);

  ctx.fillStyle = "#475569";
  ctx.font = `600 18px ${FONT_STACK}`;
  let detailY = qrBoxY + 46;
  if (person.dateLabel) {
    ctx.fillText(person.dateLabel, infoX, detailY, W - infoX - 48);
    detailY += 32;
  }
  ctx.fillText("বাকলিয়া থানা (ওয়ার্ড ১৭, ১৮, ১৯, ৩৫)", infoX, detailY, W - infoX - 48);
  detailY += 32;
  ctx.fillStyle = "#64748B";
  ctx.font = `600 17px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(
    typeof window !== "undefined" ? window.location.host : "ncpbakalia.vercel.app",
    infoX,
    detailY
  );

  // Bottom Authorized Footer Strip
  ctx.fillStyle = "#003325";
  ctx.fillRect(0, H - 82, W, 82);
  ctx.fillStyle = "#E63946";
  ctx.fillRect(0, H - 82, W, 4);

  ctx.fillStyle = "#FDE68A";
  ctx.textAlign = "center";
  ctx.font = `700 19px ${FONT_STACK}`;
  ctx.fillText("অফিসিয়াল ডিজিটাল পরিচয়পত্র • এনসিপি বাকলিয়া", W / 2, H - 52);
  ctx.textAlign = "left";
}

function drawLandscapeVisitingCard(
  canvas: HTMLCanvasElement,
  person: NcpCardPerson,
  logoImg: HTMLImageElement | null,
  photoImg: HTMLImageElement | null,
  qrImg: HTMLImageElement | null,
  showPhone: boolean,
  showEmail: boolean
) {
  const W = 1080;
  const H = 640;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Deep Emerald Executive Gradient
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

  const redGlow = ctx.createRadialGradient(120, H - 80, 20, 120, H - 80, 300);
  redGlow.addColorStop(0, "rgba(230,57,70,0.18)");
  redGlow.addColorStop(1, "rgba(230,57,70,0)");
  ctx.fillStyle = redGlow;
  ctx.fillRect(0, 0, W, H);

  drawTopRibbon(ctx, W, 12);

  // Header Brand
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(92, 82, 42, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#FCD34D";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(92, 82, 36, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImg, 56, 46, 72, 72);
    ctx.restore();
  }

  ctx.textBaseline = "top";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 30px ${FONT_STACK}`;
  ctx.fillText("জাতীয় নাগরিক পার্টি (এনসিপি)", 150, 50);

  ctx.fillStyle = "#FDE68A";
  ctx.font = `600 19px ${FONT_STACK}`;
  ctx.fillText("বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর", 150, 90);

  // Top-right Badge
  ctx.font = `700 19px ${FONT_STACK}`;
  const pillText = person.badgeLabel || "ভিজিটিং কার্ড";
  const pillW = Math.min(280, ctx.measureText(pillText).width + 44);
  drawRoundedRect(ctx, W - pillW - 54, 54, pillW, 44, 22);
  ctx.fillStyle = "#E63946";
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.fillText(pillText, W - pillW / 2 - 54, 64, pillW - 20);
  ctx.textAlign = "left";

  // Divider
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(54, 146, W - 108, 2);

  // Left Portrait
  const px = 56;
  const py = 180;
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
    ctx.font = `700 84px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.fillText(person.fullName.trim().charAt(0) || "ন", px + pw / 2, py + 76);
    ctx.textAlign = "left";
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(252,211,77,0.85)";
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, px, py, pw, ph, 24);
  ctx.stroke();

  // Middle Details
  const ix = 304;
  const maxMiddleW = 490;

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 ${person.fullName.length > 24 ? 32 : 40}px ${FONT_STACK}`;
  ctx.fillText(person.fullName, ix, 184, maxMiddleW);

  ctx.fillStyle = "#FDE68A";
  ctx.font = `700 24px ${FONT_STACK}`;
  ctx.fillText(person.designation, ix, 242, maxMiddleW);

  ctx.fillStyle = "#A7F3D0";
  ctx.font = `600 20px ${FONT_STACK}`;
  ctx.fillText(person.unitLabel, ix, 282, maxMiddleW);

  let cy = 330;
  ctx.fillStyle = "#ECFDF5";
  ctx.font = `600 20px "Plus Jakarta Sans", monospace`;
  ctx.fillText(`ID: ${person.memberId}`, ix, cy, maxMiddleW);
  cy += 36;

  if (showPhone && person.phone) {
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 22px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(`মোবাইল: ${person.phone}`, ix, cy, maxMiddleW);
    cy += 34;
  }

  if (showEmail && person.email) {
    ctx.fillStyle = "#D1FAE5";
    ctx.font = `600 18px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(`ইমেইল: ${person.email}`, ix, cy, maxMiddleW);
  }

  // Right QR Box
  const qx = W - 236;
  const qy = 192;
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(ctx, qx, qy, 182, 212, 20);
  ctx.fill();
  if (qrImg) {
    ctx.drawImage(qrImg, qx + 12, qy + 12, 158, 158);
  }
  ctx.fillStyle = "#003325";
  ctx.textAlign = "center";
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText(person.qrLabel || "স্ক্যান করে যাচাই", qx + 91, qy + 178);
  ctx.textAlign = "left";

  // Footer
  ctx.fillStyle = "rgba(0,0,0,0.34)";
  ctx.fillRect(0, H - 86, W, 86);
  ctx.fillStyle = "#E63946";
  ctx.fillRect(0, H - 86, W, 4);

  ctx.fillStyle = "#ECFDF5";
  ctx.font = `600 19px ${FONT_STACK}`;
  ctx.fillText(
    person.dateLabel || "বাকলিয়া থানা, চট্টগ্রাম মহানগর",
    56,
    H - 52,
    620
  );

  ctx.textAlign = "right";
  ctx.fillStyle = "#FDE68A";
  ctx.font = `700 20px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(
    typeof window !== "undefined" ? window.location.host : "ncpbakalia.vercel.app",
    W - 56,
    H - 52
  );
  ctx.textAlign = "left";
}
