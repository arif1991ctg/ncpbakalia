import nodemailer from "nodemailer";
import type { Firestore } from "firebase-admin/firestore";
import { decryptSensitiveText } from "@/lib/auth/session";
import { getSiteUrl } from "@/lib/seo/site";

export const EMAIL_VAULT_DOMAIN = "ncp-bakalia-email-vault";
export const EMAIL_CONFIG_COLLECTION = "admin_private_config";
export const EMAIL_CONFIG_DOC_ID = "email";

export type EmailProviderKind = "resend" | "smtp";

export interface EmailTransportConfigDoc {
  provider?: EmailProviderKind;
  from_email?: string | null;
  smtp_host?: string | null;
  smtp_port?: number | null;
  smtp_user?: string | null;
  smtp_pass_encrypted?: string | null;
  resend_api_key_encrypted?: string | null;
  updated_at?: string;
  updated_by?: string;
}

export interface EmailDeliveryStatus {
  configured: boolean;
  source: "env" | "firestore" | "none";
  provider: EmailProviderKind | null;
  maskedSender: string | null;
  host: string | null;
  fromEmail: string | null;
}

interface ResolvedEmailTransport {
  source: "env" | "firestore";
  provider: EmailProviderKind;
  fromEmail: string;
  host?: string;
  port?: number;
  smtpUser?: string;
  smtpPass?: string;
  resendApiKey?: string;
}

function maskEmailAddress(email: string): string {
  const clean = email.trim();
  const atIdx = clean.indexOf("@");
  if (atIdx <= 0) return clean ? `${clean.slice(0, 2)}***` : "";
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx);
  const prefix = local.length <= 2 ? local[0] ?? "*" : local.slice(0, 2);
  return `${prefix}***${domain}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resolveEnvTransport(): ResolvedEmailTransport | null {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const fromEmail =
      process.env.EMAIL_FROM?.trim() ||
      process.env.RESEND_FROM?.trim() ||
      "NCP Bakalia <contact@ncpbakalia.site>";
    return {
      source: "env",
      provider: "resend",
      fromEmail,
      resendApiKey: resendKey,
    };
  }

  const smtpUser =
    process.env.SMTP_USER?.trim() || process.env.GMAIL_USER?.trim() || "";
  const smtpPass =
    process.env.SMTP_PASS?.trim() ||
    process.env.GMAIL_APP_PASSWORD?.trim() ||
    "";

  if (smtpUser && smtpPass) {
    const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT?.trim() || 465);
    const fromEmail =
      process.env.EMAIL_FROM?.trim() ||
      process.env.SMTP_FROM?.trim() ||
      `NCP Bakalia Security <${smtpUser}>`;
    return {
      source: "env",
      provider: "smtp",
      fromEmail,
      host,
      port: Number.isFinite(port) && port > 0 ? port : 465,
      smtpUser,
      smtpPass,
    };
  }

  return null;
}

async function resolveEmailTransport(
  db: Firestore | null
): Promise<ResolvedEmailTransport | null> {
  const envTransport = resolveEnvTransport();
  if (envTransport) return envTransport;
  if (!db) return null;

  try {
    const snap = await db
      .collection(EMAIL_CONFIG_COLLECTION)
      .doc(EMAIL_CONFIG_DOC_ID)
      .get();
    if (!snap.exists) return null;
    const raw = snap.data() as EmailTransportConfigDoc;

    if (raw.provider === "resend" && raw.resend_api_key_encrypted) {
      const apiKey = decryptSensitiveText(
        raw.resend_api_key_encrypted,
        EMAIL_VAULT_DOMAIN
      );
      if (!apiKey) return null;
      return {
        source: "firestore",
        provider: "resend",
        fromEmail:
          raw.from_email?.trim() ||
          "NCP Bakalia <contact@ncpbakalia.site>",
        resendApiKey: apiKey,
      };
    }

    if (raw.smtp_user && raw.smtp_pass_encrypted) {
      const pass = decryptSensitiveText(
        raw.smtp_pass_encrypted,
        EMAIL_VAULT_DOMAIN
      );
      if (!pass) return null;
      const host = raw.smtp_host?.trim() || "smtp.gmail.com";
      const port = Number(raw.smtp_port ?? 465);
      return {
        source: "firestore",
        provider: "smtp",
        fromEmail:
          raw.from_email?.trim() ||
          `NCP Bakalia Security <${raw.smtp_user.trim()}>`,
        host,
        port: Number.isFinite(port) && port > 0 ? port : 465,
        smtpUser: raw.smtp_user.trim(),
        smtpPass: pass,
      };
    }
  } catch {
    return null;
  }

  return null;
}

export async function getEmailDeliveryStatus(
  db: Firestore | null
): Promise<EmailDeliveryStatus> {
  const resolved = await resolveEmailTransport(db);
  if (!resolved) {
    return {
      configured: false,
      source: "none",
      provider: null,
      maskedSender: null,
      host: null,
      fromEmail: null,
    };
  }

  const rawAddress =
    resolved.smtpUser ||
    resolved.fromEmail.match(/<([^>]+)>/)?.[1] ||
    resolved.fromEmail;

  return {
    configured: true,
    source: resolved.source,
    provider: resolved.provider,
    maskedSender: maskEmailAddress(rawAddress),
    host: resolved.host ?? (resolved.provider === "resend" ? "api.resend.com" : null),
    fromEmail: resolved.fromEmail,
  };
}

const FREE_WEBMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "ymail.com",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "icloud.com",
]);

function extractEmailDomain(address: string): string {
  const emailMatch = address.match(/<([^>]+)>/);
  const raw = (emailMatch?.[1] ?? address).trim().toLowerCase();
  const atIdx = raw.lastIndexOf("@");
  return atIdx >= 0 ? raw.slice(atIdx + 1) : "";
}

/**
 * Prevents cross-domain spoofing signals (e.g. custom From @ncpbakalia.site
 * with Reply-To on @gmail.com) which trigger Gmail spam/phishing filters.
 */
function resolveAlignedReplyTo(
  fromAddress: string,
  requestedReplyTo?: string
): string | undefined {
  const clean = requestedReplyTo?.trim();
  if (!clean) return undefined;
  const fromDomain = extractEmailDomain(fromAddress);
  const replyDomain = extractEmailDomain(clean);
  if (!replyDomain) return undefined;
  if (
    fromDomain &&
    fromDomain !== replyDomain &&
    FREE_WEBMAIL_DOMAINS.has(replyDomain)
  ) {
    return undefined;
  }
  return clean;
}

export async function sendSecurityEmail(
  db: Firestore | null,
  params: {
    to: string;
    subject: string;
    text: string;
    html: string;
    replyTo?: string;
  }
): Promise<{ ok: boolean; error?: string; provider?: EmailProviderKind }> {
  const transport = await resolveEmailTransport(db);
  if (!transport) {
    return {
      ok: false,
      error: "Email transport is not configured.",
    };
  }

  const alignedReplyTo = resolveAlignedReplyTo(
    transport.fromEmail,
    params.replyTo
  );
  const entityRefId =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  try {
    if (transport.provider === "resend" && transport.resendApiKey) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${transport.resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: transport.fromEmail,
          to: [params.to],
          ...(alignedReplyTo ? { reply_to: alignedReplyTo } : {}),
          subject: params.subject,
          text: params.text,
          html: params.html,
          headers: {
            "X-Entity-Ref-ID": entityRefId,
          },
        }),
      });

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        return {
          ok: false,
          error: `Resend delivery failed (${res.status}): ${body.slice(0, 180)}`,
        };
      }
      return { ok: true, provider: "resend" };
    }

    if (
      transport.provider === "smtp" &&
      transport.smtpUser &&
      transport.smtpPass
    ) {
      const port = transport.port ?? 465;
      const mailer = nodemailer.createTransport({
        host: transport.host || "smtp.gmail.com",
        port,
        secure: port === 465,
        auth: {
          user: transport.smtpUser,
          pass: transport.smtpPass,
        },
      });

      await mailer.sendMail({
        from: transport.fromEmail,
        to: params.to,
        ...(alignedReplyTo ? { replyTo: alignedReplyTo } : {}),
        subject: params.subject,
        text: params.text,
        html: params.html,
      });

      return { ok: true, provider: "smtp" };
    }

    return { ok: false, error: "Invalid email transport configuration." };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Email dispatch failed.",
    };
  }
}

function containsBengali(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

function buildModernEmailLayout(params: {
  lang: "bn" | "en";
  badge: string;
  title: string;
  bodyHtml: string;
  footerText: string;
}): string {
  const siteUrl = escapeHtml(getSiteUrl());
  const iconUrl = `${siteUrl}/icon.png`;
  const orgLabel =
    params.lang === "en"
      ? "NCP • Bakalia Thana"
      : "জাতীয় নাগরিক পার্টি • বাকলিয়া থানা";

  return `<!DOCTYPE html>
<html lang="${params.lang}">
<body style="margin:0;padding:24px 12px;background:#F3F6F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Bengali',Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;overflow:hidden;">
    <tr>
      <td style="height:4px;background:#006A4E;background:linear-gradient(90deg,#006A4E 0%,#0D9488 78%,#E63946 100%);font-size:0;line-height:0;">&nbsp;</td>
    </tr>
    <tr>
      <td style="padding:18px 26px;border-bottom:1px solid #EDF2F7;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="vertical-align:middle;">
              <img src="${iconUrl}" alt="NCP" width="24" height="24" style="vertical-align:middle;border-radius:999px;margin-right:8px;" />
              <span style="font-size:12.5px;font-weight:700;color:#004D38;vertical-align:middle;">${orgLabel}</span>
            </td>
            <td style="text-align:right;vertical-align:middle;">
              <span style="display:inline-block;background:#ECFDF5;color:#006A4E;border:1px solid #A7F3D0;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700;">${escapeHtml(params.badge)}</span>
            </td>
          </tr>
        </table>
        <h1 style="margin:12px 0 0;font-size:18px;font-weight:800;color:#0F172A;line-height:1.35;">${escapeHtml(params.title)}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 26px;font-size:14.5px;line-height:1.7;color:#1E293B;">
        ${params.bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:14px 26px;background:#F8FAFC;border-top:1px solid #EDF2F7;font-size:11.5px;line-height:1.5;color:#64748B;">
        ${params.footerText}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendPasswordResetEmail(
  db: Firestore | null,
  params: {
    to: string;
    fullName: string;
    username?: string | null;
    otp: string;
    resetUrl: string;
    expiresMinutes: number;
  }
): Promise<{ ok: boolean; error?: string }> {
  const safeName = escapeHtml(params.fullName);
  const safeUsername = escapeHtml(params.username || params.to);
  const safeOtp = escapeHtml(params.otp);
  const safeUrl = escapeHtml(params.resetUrl);

  const subject = "Password Reset Request — NCP Bakalia";

  const text = [
    `প্রিয় ${params.fullName} (${params.username || params.to}),`,
    `পাসওয়ার্ড রিসেট কোড: ${params.otp} (মেয়াদ ${params.expiresMinutes} মিনিট)`,
    `রিসেট লিংক: ${params.resetUrl}`,
    "",
    `--- English ---`,
    `Password reset code: ${params.otp} (expires in ${params.expiresMinutes} minutes)`,
    `Reset link: ${params.resetUrl}`,
  ].join("\n");

  const bodyHtml = `
    <p style="margin:0 0 12px;">প্রিয় <strong>${safeName}</strong> (<code style="background:#F1F5F9;padding:2px 6px;border-radius:4px;font-size:13px;">${safeUsername}</code>),</p>
    <p style="margin:0 0 18px;color:#334155;">
      পাসওয়ার্ড রিসেটের জন্য নিচের <strong>৬-অঙ্কের কোড</strong> দিন অথবা <strong>রিসেট বাটনে</strong> ক্লিক করুন:<br/>
      <span style="font-size:13px;color:#64748B;">Enter this 6-digit code or click the button below to reset your password:</span>
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#F8FAFC;border:1.5px solid #CBD5E1;border-radius:12px;">
      <tr>
        <td style="padding:18px;text-align:center;">
          <div style="font-size:10.5px;font-weight:700;letter-spacing:1.8px;color:#64748B;text-transform:uppercase;margin-bottom:6px;">VERIFICATION CODE • ${params.expiresMinutes} MIN</div>
          <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#004D38;">${safeOtp}</div>
        </td>
      </tr>
    </table>
    <div style="text-align:center;margin:0 0 16px;">
      <a href="${safeUrl}" style="display:inline-block;background:#006A4E;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 28px;border-radius:8px;">পাসওয়ার্ড রিসেট করুন / Reset Password</a>
    </div>
    <p style="margin:0;font-size:12px;color:#64748B;text-align:center;">
      <a href="${safeUrl}" style="color:#006A4E;text-decoration:underline;">সরাসরি রিসেট লিংকে যান / Open direct reset link</a>
    </p>`;

  const html = buildModernEmailLayout({
    lang: "bn",
    badge: "Security",
    title: "পাসওয়ার্ড রিসেট / Reset Password",
    bodyHtml,
    footerText: `আপনি এই অনুরোধ না করে থাকলে ইমেইলটি উপেক্ষা করুন। • <a href="${escapeHtml(getSiteUrl())}" style="color:#006A4E;text-decoration:none;">ncpbakalia.site</a>`,
  });

  return sendSecurityEmail(db, {
    to: params.to,
    subject,
    text,
    html,
  });
}

export async function sendPasswordChangedNoticeEmail(
  db: Firestore | null,
  params: {
    to: string;
    fullName: string;
    username?: string | null;
    maskedIp: string;
    timestamp: string;
  }
): Promise<void> {
  const safeName = escapeHtml(params.fullName);
  const safeUser = escapeHtml(params.username || params.to);
  const safeIp = escapeHtml(params.maskedIp);
  const safeTime = escapeHtml(params.timestamp);

  const html = buildModernEmailLayout({
    lang: "bn",
    badge: "Security Alert",
    title: "পাসওয়ার্ড পরিবর্তিত হয়েছে / Password Changed",
    bodyHtml: `
      <p style="margin:0 0 12px;">প্রিয় <strong>${safeName}</strong> (<code>${safeUser}</code>),</p>
      <p style="margin:0 0 14px;color:#334155;">আপনার এডমিন পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে এবং পূর্বের সকল সেশন বাতিল করা হয়েছে।</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;font-size:12.5px;color:#475569;">
        <tr><td style="padding:12px 14px;"><strong>Time:</strong> ${safeTime}<br/><strong>IP:</strong> ${safeIp}</td></tr>
      </table>`,
    footerText:
      "আপনি এটি না করে থাকলে অবিলম্বে সুপার এডমিনের সাথে যোগাযোগ করুন।",
  });

  await sendSecurityEmail(db, {
    to: params.to,
    subject: "নিরাপত্তা বিজ্ঞপ্তি: পাসওয়ার্ড পরিবর্তিত হয়েছে — NCP Bakalia",
    text: `প্রিয় ${params.fullName}, আপনার এডমিন পাসওয়ার্ড পরিবর্তিত হয়েছে ও পূর্বের সেশন বন্ধ হয়েছে। সময়: ${params.timestamp}, IP: ${params.maskedIp}`,
    html,
  }).catch(() => {});
}

export async function sendEmailVerificationEmail(
  db: Firestore | null,
  params: {
    to: string;
    fullName: string;
    username?: string | null;
    otp: string;
    verifyUrl: string;
    expiresMinutes: number;
  }
): Promise<{ ok: boolean; error?: string }> {
  const safeName = escapeHtml(params.fullName);
  const safeUsername = escapeHtml(params.username || params.to);
  const safeOtp = escapeHtml(params.otp);
  const safeUrl = escapeHtml(params.verifyUrl);

  const subject = "Verify Your Admin Email — NCP Bakalia";

  const text = [
    `প্রিয় ${params.fullName} (${params.username || params.to}),`,
    `ইমেইল ভেরিফিকেশন কোড: ${params.otp} (মেয়াদ ${params.expiresMinutes} মিনিট)`,
    `ভেরিফাই লিংক: ${params.verifyUrl}`,
    "",
    `--- English ---`,
    `Email verification code: ${params.otp} (expires in ${params.expiresMinutes} minutes)`,
    `Verify link: ${params.verifyUrl}`,
  ].join("\n");

  const bodyHtml = `
    <p style="margin:0 0 12px;">প্রিয় <strong>${safeName}</strong> (<code style="background:#F1F5F9;padding:2px 6px;border-radius:4px;font-size:13px;">${safeUsername}</code>),</p>
    <p style="margin:0 0 18px;color:#334155;">
      আপনার রিকভারি ইমেইল সচল করতে নিচের <strong>৬-অঙ্কের কোড</strong> দিন অথবা <strong>ভেরিফাই বাটনে</strong> ক্লিক করুন:<br/>
      <span style="font-size:13px;color:#64748B;">Verify your recovery email with this 6-digit code or click the button below:</span>
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#F8FAFC;border:1.5px solid #CBD5E1;border-radius:12px;">
      <tr>
        <td style="padding:18px;text-align:center;">
          <div style="font-size:10.5px;font-weight:700;letter-spacing:1.8px;color:#64748B;text-transform:uppercase;margin-bottom:6px;">VERIFICATION CODE • ${params.expiresMinutes} MIN</div>
          <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#004D38;">${safeOtp}</div>
        </td>
      </tr>
    </table>
    <div style="text-align:center;margin:0 0 16px;">
      <a href="${safeUrl}" style="display:inline-block;background:#006A4E;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 28px;border-radius:8px;">ইমেইল ভেরিফাই করুন / Verify Email</a>
    </div>
    <p style="margin:0;font-size:12px;color:#64748B;text-align:center;">
      <a href="${safeUrl}" style="color:#006A4E;text-decoration:underline;">সরাসরি ভেরিফিকেশন লিংক খুলুন / Open verification link</a>
    </p>`;

  const html = buildModernEmailLayout({
    lang: "bn",
    badge: "Verify Email",
    title: "ইমেইল ভেরিফিকেশন / Verify Email",
    bodyHtml,
    footerText: `যেকোনো একটি উপায় (কোড বা লিংক) ব্যবহার করলেই ভেরিফিকেশন সম্পন্ন হবে। • <a href="${escapeHtml(getSiteUrl())}" style="color:#006A4E;text-decoration:none;">ncpbakalia.site</a>`,
  });

  return sendSecurityEmail(db, {
    to: params.to,
    subject,
    text,
    html,
  });
}

export async function sendContactReplyEmail(
  db: Firestore | null,
  params: {
    to: string;
    recipientName: string;
    originalSubject: string;
    originalMessage: string;
    replyBody: string;
    responderName: string;
    responderRole: string;
    replyToEmail?: string;
  }
): Promise<{ ok: boolean; error?: string }> {
  const isBn = containsBengali(
    `${params.replyBody} ${params.originalSubject} ${params.originalMessage}`
  );
  const safeRecipient = escapeHtml(params.recipientName);
  const safeSubject = escapeHtml(params.originalSubject);
  const safeOrigMsg = escapeHtml(params.originalMessage).replace(/\n/g, "<br/>");
  const safeReply = escapeHtml(params.replyBody).replace(/\n/g, "<br/>");
  const safeResponder = escapeHtml(params.responderName);
  const safeRole = escapeHtml(params.responderRole);
  const siteUrl = escapeHtml(getSiteUrl());

  const subject = `Re: ${params.originalSubject}`;

  const greetingText = isBn
    ? `প্রিয় ${params.recipientName},`
    : `Dear ${params.recipientName},`;
  const closingText = isBn ? "শুভেচ্ছান্তে," : "Best regards,";
  const orgFooterText = isBn
    ? "জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি"
    : "National Citizen Party (NCP), Bakalia Thana";
  const origHeaderText = isBn ? "আপনার বার্তা:" : "Original message:";

  const text = [
    greetingText,
    "",
    params.replyBody,
    "",
    closingText,
    `${params.responderName} (${params.responderRole})`,
    orgFooterText,
    `${getSiteUrl()}`,
    "",
    `--- ${origHeaderText} ---`,
    params.originalMessage,
  ].join("\n");

  const bodyHtml = `
    <p style="margin:0 0 14px;color:#0F172A;">${isBn ? "প্রিয়" : "Dear"} <strong>${safeRecipient}</strong>,</p>
    <div style="margin:0 0 22px;font-size:15px;line-height:1.75;color:#0F172A;">
      ${safeReply}
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #E2E8F0;padding-top:16px;margin-bottom:20px;">
      <tr>
        <td>
          <div style="font-size:12.5px;color:#64748B;margin-bottom:4px;">${closingText}</div>
          <div style="font-size:14px;font-weight:700;color:#0F172A;">${safeResponder}</div>
          <div style="font-size:12.5px;color:#475569;">${safeRole} • <a href="${siteUrl}" style="color:#006A4E;text-decoration:none;font-weight:600;">ncpbakalia.site</a></div>
        </td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;">
      <tr>
        <td style="padding:12px 16px;font-size:12.5px;line-height:1.55;color:#64748B;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#94A3B8;margin-bottom:4px;">${origHeaderText} ${safeSubject}</div>
          <div>${safeOrigMsg}</div>
        </td>
      </tr>
    </table>`;

  const html = buildModernEmailLayout({
    lang: isBn ? "bn" : "en",
    badge: isBn ? "উত্তর" : "Official Reply",
    title: `Re: ${params.originalSubject}`,
    bodyHtml,
    footerText: isBn
      ? `সরাসরি উত্তর দিতে এই ইমেইলে Reply করুন অথবা ভিজিট করুন <a href="${siteUrl}" style="color:#006A4E;text-decoration:none;">ncpbakalia.site</a>`
      : `Reply directly to this email or visit <a href="${siteUrl}" style="color:#006A4E;text-decoration:none;">ncpbakalia.site</a>`,
  });

  return sendSecurityEmail(db, {
    to: params.to,
    subject,
    text,
    html,
    replyTo: params.replyToEmail,
  });
}
