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
      "NCP Bakalia Security <noreply@ncpbakalia.site>";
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
          "NCP Bakalia Security <noreply@ncpbakalia.site>",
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
          ...(params.replyTo ? { reply_to: params.replyTo } : {}),
          subject: params.subject,
          text: params.text,
          html: params.html,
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
        ...(params.replyTo ? { replyTo: params.replyTo } : {}),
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

  const subject = `এনসিপি বাকলিয়া এডমিন পাসওয়ার্ড রিসেট কোড / Admin Password Reset (${params.otp})`;

  const text = [
    `আসসালামু আলাইকুম ${params.fullName},`,
    "",
    `আপনার এডমিন অ্যাকাউন্ট (${params.username || params.to})-এর পাসওয়ার্ড রিসেটের অনুরোধ করা হয়েছে।`,
    `আপনার ৬-অঙ্কের ভেরিফিকেশন কোড: ${params.otp}`,
    `মেয়াদ: ${params.expiresMinutes} মিনিট।`,
    "",
    `সরাসরি রিসেট লিংক: ${params.resetUrl}`,
    "",
    `--- English ---`,
    `A password reset was requested for your NCP Bakalia Admin account (${params.username || params.to}).`,
    `Your 6-digit verification code: ${params.otp}`,
    `Valid for ${params.expiresMinutes} minutes.`,
    `Direct Reset Link: ${params.resetUrl}`,
    "",
    `আপনি এই অনুরোধ না করে থাকলে এই ইমেইল উপেক্ষা করুন এবং সুপার এডমিনকে জানান।`,
    `— ${getSiteUrl()}`,
  ].join("\n");

  const html = `
<!DOCTYPE html>
<html lang="bn">
<body style="margin:0;padding:24px;background:#F1F6F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0D1B16;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:16px;border:1px solid #DBE7E1;overflow:hidden;box-shadow:0 8px 24px rgba(0,51,37,0.08);">
    <div style="background:linear-gradient(135deg,#003325,#006A4E);padding:22px 24px;color:#FFFFFF;">
      <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#6EE7B7;font-weight:700;">NCP BAKALIA • SECURITY GATEWAY</div>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">এডমিন পাসওয়ার্ড রিসেট / Password Reset</h1>
    </div>
    <div style="padding:24px;line-height:1.6;">
      <p style="margin:0 0 12px;font-size:14px;">প্রিয় <strong>${safeName}</strong> (<code style="background:#F1F5F9;padding:2px 6px;border-radius:4px;">${safeUsername}</code>),</p>
      <p style="margin:0 0 16px;font-size:14px;color:#334155;">
        আপনার এডমিন ড্যাশবোর্ড পাসওয়ার্ড রিসেটের জন্য নিচের ৬-অঙ্কের কোডটি ব্যবহার করুন অথবা সরাসরি বাটনে ক্লিক করুন:
        <br/><span style="font-size:12.5px;color:#64748B;">Use this 6-digit security code or direct button below to reset your admin password:</span>
      </p>
      <div style="margin:18px 0;padding:18px;border-radius:12px;background:#061410;text-align:center;border:1px solid #0E7490;">
        <div style="font-size:11px;letter-spacing:2px;color:#67E8F9;text-transform:uppercase;margin-bottom:6px;">SECURITY VERIFICATION OTP</div>
        <div style="font-family:monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#34D399;">${safeOtp}</div>
        <div style="font-size:11px;color:#94A3B8;margin-top:6px;">মেয়াদ: ${params.expiresMinutes} মিনিট • Expires in ${params.expiresMinutes} min</div>
      </div>
      <div style="text-align:center;margin:20px 0;">
        <a href="${safeUrl}" style="display:inline-block;background:#006A4E;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">পাসওয়ার্ড রিসেট করুন / Reset Password</a>
      </div>
      <p style="margin:16px 0 0;font-size:12px;color:#64748B;border-top:1px solid #E2E8F0;padding-top:14px;">
        সতর্কতা: আপনি যদি এই অনুরোধ না করে থাকেন, অনুগ্রহ করে ইমেইলটি উপেক্ষা করুন—আপনার পাসওয়ার্ড অপরিবর্তিত রয়েছে।
        <br/>Warning: If you did not request this, safely ignore this email.
      </p>
    </div>
  </div>
</body>
</html>`;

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

  await sendSecurityEmail(db, {
    to: params.to,
    subject:
      "নিরাপত্তা বিজ্ঞপ্তি: এডমিন পাসওয়ার্ড পরিবর্তিত হয়েছে / Admin Password Changed",
    text: `প্রিয় ${params.fullName} (${params.username || params.to}), আপনার এডমিন পাসওয়ার্ড সফলভাবে রিসেট করা হয়েছে ও সকল পুরোনো সেশন বন্ধ করা হয়েছে। সময়: ${params.timestamp}, IP: ${params.maskedIp}। আপনি এটি না করলে অবিলম্বে সুপার এডমিনের সাথে যোগাযোগ করুন।`,
    html: `<div style="font-family:sans-serif;max-width:540px;margin:0 auto;padding:20px;border:1px solid #DBE7E1;border-radius:12px;">
      <h2 style="margin-top:0;color:#004D38;">পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে</h2>
      <p>প্রিয় <strong>${safeName}</strong> (<code>${safeUser}</code>),</p>
      <p>আপনার এডমিন অ্যাকাউন্টের পাসওয়ার্ড ইমেইল রিকভারির মাধ্যমে পরিবর্তন করা হয়েছে এবং নিরাপত্তার স্বার্থে সকল পুরোনো সেশন লগআউট করা হয়েছে।</p>
      <p style="font-size:13px;color:#475569;"><strong>Time:</strong> ${safeTime}<br/><strong>Source IP:</strong> ${safeIp}</p>
      <p style="font-size:12px;color:#B91C1C;">আপনি এই পরিবর্তন না করে থাকলে দ্রুত সুপার এডমিনের সাথে যোগাযোগ করুন।</p>
    </div>`,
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

  const subject = `এনসিপি বাকলিয়া এডমিন ইমেইল ভেরিফিকেশন (${params.otp}) / Verify Recovery Email`;

  const text = [
    `আসসালামু আলাইকুম ${params.fullName},`,
    "",
    `আপনার এডমিন অ্যাকাউন্ট (${params.username || params.to})-এর রিকভারি ইমেইল ভেরিফাই করতে নিচের যেকোনো একটি পদ্ধতি ব্যবহার করুন:`,
    `১) ৬-অঙ্কের ভেরিফিকেশন কোড: ${params.otp}`,
    `২) অথবা সরাসরি ভেরিফিকেশন লিংকে ক্লিক করুন: ${params.verifyUrl}`,
    `মেয়াদ: ${params.expiresMinutes} মিনিট।`,
    "",
    `--- English ---`,
    `Verify your NCP Bakalia Admin recovery email using either option:`,
    `1) Enter 6-digit verification code: ${params.otp}`,
    `2) Or click the direct verification link: ${params.verifyUrl}`,
    `Expires in ${params.expiresMinutes} minutes.`,
    "",
    `— ${getSiteUrl()}`,
  ].join("\n");

  const html = `
<!DOCTYPE html>
<html lang="bn">
<body style="margin:0;padding:24px;background:#F1F6F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0D1B16;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:16px;border:1px solid #DBE7E1;overflow:hidden;box-shadow:0 8px 24px rgba(0,51,37,0.08);">
    <div style="background:linear-gradient(135deg,#003325,#0891B2);padding:22px 24px;color:#FFFFFF;">
      <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#A5F3FC;font-weight:700;">NCP BAKALIA • EMAIL VERIFICATION</div>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">ইমেইল ভেরিফিকেশন / Verify Your Email</h1>
    </div>
    <div style="padding:24px;line-height:1.6;">
      <p style="margin:0 0 12px;font-size:14px;">প্রিয় <strong>${safeName}</strong> (<code style="background:#F1F5F9;padding:2px 6px;border-radius:4px;">${safeUsername}</code>),</p>
      <p style="margin:0 0 14px;font-size:14px;color:#334155;">
        পাসওয়ার্ড রিসেট ও অ্যাকাউন্ট নিরাপত্তার জন্য আপনার ইমেইলটি ভেরিফাই করুন। নিচের <strong>৬-অঙ্কের কোডটি</strong> বসান অথবা সরাসরি <strong>ভেরিফাই বাটনে</strong> ক্লিক করুন:
        <br/><span style="font-size:12.5px;color:#64748B;">Use either the 6-digit code in the admin popup or click the button below to verify immediately:</span>
      </p>
      <div style="margin:18px 0;padding:18px;border-radius:12px;background:#061410;text-align:center;border:1px solid #0E7490;">
        <div style="font-size:11px;letter-spacing:2px;color:#67E8F9;text-transform:uppercase;margin-bottom:6px;">EMAIL VERIFICATION CODE</div>
        <div style="font-family:monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#34D399;">${safeOtp}</div>
        <div style="font-size:11px;color:#94A3B8;margin-top:6px;">মেয়াদ: ${params.expiresMinutes} মিনিট • Expires in ${params.expiresMinutes} min</div>
      </div>
      <div style="text-align:center;margin:20px 0;">
        <a href="${safeUrl}" style="display:inline-block;background:#006A4E;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">সরাসরি ইমেইল ভেরিফাই করুন / Verify Email Now</a>
      </div>
      <p style="margin:16px 0 0;font-size:12px;color:#64748B;border-top:1px solid #E2E8F0;padding-top:14px;">
        কোড ও লিংক উভয়ই ${params.expiresMinutes} মিনিট পর্যন্ত কার্যকর থাকবে। যেকোনো একটি ব্যবহার করলেই ভেরিফিকেশন সম্পন্ন হবে।
      </p>
    </div>
  </div>
</body>
</html>`;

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
  const safeRecipient = escapeHtml(params.recipientName);
  const safeSubject = escapeHtml(params.originalSubject);
  const safeOrigMsg = escapeHtml(params.originalMessage);
  const safeReply = escapeHtml(params.replyBody).replace(/\n/g, "<br/>");
  const safeResponder = escapeHtml(params.responderName);
  const safeRole = escapeHtml(params.responderRole);

  const subject = `Re: ${params.originalSubject} — এনসিপি বাকলিয়া থানা কমিটি`;

  const text = [
    `প্রিয় ${params.recipientName},`,
    "",
    params.replyBody,
    "",
    `— ${params.responderName} (${params.responderRole})`,
    `জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি`,
    `${getSiteUrl()}`,
    "",
    `--- আপনার মূল বার্তা ---`,
    `বিষয়: ${params.originalSubject}`,
    params.originalMessage,
  ].join("\n");

  const html = `
<!DOCTYPE html>
<html lang="bn">
<body style="margin:0;padding:20px;background:#F4F8F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0D1B16;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;border:1px solid #DBE7E1;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#003325,#006A4E);padding:18px 24px;color:#FFFFFF;">
      <div style="font-size:11px;letter-spacing:1.2px;color:#A7F3D0;font-weight:700;">জাতীয় নাগরিক পার্টি (এনসিপি) • বাকলিয়া থানা</div>
      <h2 style="margin:6px 0 0;font-size:17px;font-weight:800;">Re: ${safeSubject}</h2>
    </div>
    <div style="padding:22px 24px;line-height:1.65;font-size:14px;">
      <p style="margin:0 0 12px;">প্রিয় <strong>${safeRecipient}</strong>,</p>
      <div style="background:#F8FBF9;border-left:4px solid #006A4E;border-radius:8px;padding:14px 16px;margin:12px 0;color:#0F172A;">
        ${safeReply}
      </div>
      <p style="margin:16px 0 0;font-size:13px;color:#334155;">
        শুভেচ্ছান্তে,<br/>
        <strong>${safeResponder}</strong><br/>
        <span style="color:#64748B;">${safeRole} • <a href="${escapeHtml(getSiteUrl())}" style="color:#006A4E;">ncpbakalia.site</a></span>
      </p>
      <div style="margin-top:20px;padding-top:12px;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;">
        <strong>আপনার প্রেরিত বার্তা:</strong><br/>
        ${safeOrigMsg}
      </div>
    </div>
  </div>
</body>
</html>`;

  return sendSecurityEmail(db, {
    to: params.to,
    subject,
    text,
    html,
    replyTo: params.replyToEmail,
  });
}
