import {
  getInterestLabelBn,
  getProfessionLabelBn,
  getWardLabelBn,
  MEMBERSHIP_STATUS_META,
} from "@/lib/membership/validation";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import type { MembershipApplication } from "@/types/database";

function escHtml(input: string | null | undefined): string {
  return String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function downloadMembershipDossierFile(app: MembershipApplication): void {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const logoSrc = `${origin}/images/ncp-logo.png`;
  const statusLabel =
    MEMBERSHIP_STATUS_META[app.status]?.labelBn ?? app.status;
  const whatsappDisplay = app.whatsapp_number
    ? app.is_mobile_whatsapp
      ? `${app.whatsapp_number} (মোবাইল ও হোয়াটসঅ্যাপ একই)`
      : app.whatsapp_number
    : "নেই";

  const photoHtml = app.photo_url
    ? `<img src="${escHtml(app.photo_url)}" alt="${escHtml(app.full_name)}" style="width:128px;height:144px;object-fit:cover;border-radius:8px;border:2px solid #006a4e;" />`
    : `<div style="width:128px;height:144px;display:flex;align-items:center;justify-content:center;border:2px solid #cbd5e1;border-radius:8px;color:#64748b;font-size:12px;">ছবি নেই</div>`;

  const html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <title>${escHtml(app.application_id)} — ${escHtml(app.full_name)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: "Noto Sans Bengali", "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; padding: 24px; background: #fff; }
    .sheet { max-width: 794px; margin: 0 auto; border: 1px solid #cbd5e1; padding: 28px; }
    .hdr { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #006A4E; padding-bottom: 14px; gap: 16px; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img { width: 58px; height: 58px; object-fit: contain; }
    .title { font-size: 20px; font-weight: 800; color: #004D38; margin: 0; }
    .sub { font-size: 13px; font-weight: 700; color: #E63946; margin: 2px 0; }
    .meta-box { border: 1px solid #cbd5e1; background: #f8fafc; padding: 8px 12px; border-radius: 6px; text-align: right; font-size: 12px; }
    .top-grid { display: flex; gap: 18px; margin-top: 18px; align-items: flex-start; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; vertical-align: top; }
    th { width: 170px; background: #f8fafc; color: #334155; font-weight: 700; }
    h2 { font-size: 13px; color: #004D38; border-left: 4px solid #006A4E; padding-left: 8px; margin: 18px 0 6px; }
    .sign { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin-top: 48px; text-align: center; font-size: 12px; font-weight: 700; }
    .sign div { border-top: 1px solid #64748b; padding-top: 8px; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="hdr">
      <div class="brand">
        <img src="${escHtml(logoSrc)}" alt="NCP" />
        <div>
          <p class="title">জাতীয় নাগরিক পার্টি (এনসিপি)</p>
          <p class="sub">বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর, বাংলাদেশ</p>
          <div style="font-size:11px;color:#475569;">সদস্যপদ আবেদনপত্র ও যাচাই নথি</div>
        </div>
      </div>
      <div class="meta-box">
        <div style="font-size:10px;color:#64748b;font-weight:700;">আবেদন আইডি</div>
        <div style="font-family:monospace;font-size:14px;font-weight:900;color:#004D38;">${escHtml(app.application_id)}</div>
        <div>জমার সময়: ${escHtml(formatBengaliDate(app.created_at, { includeTime: true }))}</div>
      </div>
    </div>

    <div class="top-grid">
      <table style="flex:1;margin-top:0;">
        <tr><th>আবেদনকারীর নাম</th><td><strong>${escHtml(app.full_name)}</strong>${app.full_name_en ? `<div style="font-size:11px;color:#475569;margin-top:2px;">${escHtml(app.full_name_en)}</div>` : ""}</td></tr>
        <tr><th>পিতার নাম</th><td>${escHtml(app.father_name || "—")}</td></tr>
        <tr><th>মাতার নাম</th><td>${escHtml(app.mother_name || "—")}</td></tr>
        <tr><th>জন্মতারিখ ও বয়স</th><td>${escHtml(app.date_of_birth)} (${escHtml(toBengaliDigits(app.age_at_submission))} বছর)</td></tr>
        <tr><th>পরিচয়পত্র / ভোটার নং</th><td>${app.has_identity_number ? escHtml(`${app.identity_type.toUpperCase()}: ${app.identity_masked || "সংরক্ষিত"}`) : "প্রদান করা হয়নি"}${app.ec_voter_no ? `<div style="font-size:11px;color:#006A4E;font-weight:700;margin-top:2px;">ইসি ভোটার যাচাইকৃত ✓ (${escHtml(app.ec_voter_no)})</div>` : ""}</td></tr>
      </table>
      <div style="text-align:center;">
        ${photoHtml}
        <div style="font-size:10px;color:#64748b;margin-top:4px;">আবেদনকারীর ছবি</div>
      </div>
    </div>

    <h2>যোগাযোগ ও ওয়ার্ড তথ্য</h2>
    <table>
      <tr><th>মোবাইল নম্বর</th><td style="font-family:monospace;font-weight:700;">${escHtml(app.mobile)}</td></tr>
      <tr><th>হোয়াটসঅ্যাপ নম্বর</th><td>${escHtml(whatsappDisplay)}</td></tr>
      <tr><th>ইমেইল ঠিকানা</th><td>${escHtml(app.email || "—")}</td></tr>
      <tr><th>ওয়ার্ড ও এলাকা</th><td><strong>${escHtml(getWardLabelBn(app.ward))}</strong> • ${escHtml(app.area_name)}</td></tr>
      <tr><th>বর্তমান ঠিকানা</th><td>${escHtml(app.present_address)}</td></tr>
    </table>

    <h2>পেশা ও সাংগঠনিক তথ্য</h2>
    <table>
      <tr><th>পেশা</th><td>${escHtml(getProfessionLabelBn(app.profession))}</td></tr>
      <tr><th>সাংগঠনিক আগ্রহ</th><td>${escHtml(getInterestLabelBn(app.interested_in))}</td></tr>
      <tr><th>বর্তমান অবস্থা</th><td><strong>${escHtml(statusLabel)}</strong></td></tr>
      <tr><th>প্রশাসনিক নোট</th><td>${escHtml(app.admin_notes || "কোনো মন্তব্য যুক্ত হয়নি")}</td></tr>
    </table>

    <div style="margin-top:16px;padding:10px;border:1px solid #cbd5e1;background:#f8fafc;font-size:11px;">
      <strong>অঙ্গীকার ও সম্মতি:</strong> আবেদনকারী অনলাইনে (${escHtml(formatBengaliDate(app.consent_at, { includeTime: true }))}) ঘোষণা করেছেন যে প্রদত্ত সকল তথ্য সঠিক ও সত্য।
    </div>

    <div class="sign">
      <div>তথ্য যাচাইকারী</div>
      <div>দপ্তর সম্পাদক</div>
      <div>আহ্বায়ক / সদস্য সচিব</div>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob(["\uFEFF" + html], {
    type: "text/html;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${app.application_id}-application.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
