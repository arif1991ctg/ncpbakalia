"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  UserCheck,
  ShieldCheck,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Mail,
  LogOut,
  Send,
  ShieldAlert,
  Clock,
} from "lucide-react";
import type { AdminProfile } from "@/types/database";
import type { EmailDeliveryStatus } from "@/lib/auth/mailer";
import type { AuthSecurityEventRecord } from "@/lib/auth/rate-limit";
import { getRoleLabel } from "@/lib/auth/permissions";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";
import {
  checkUsernameAvailabilityAction,
  revokeAllOwnSessionsAction,
  saveEmailTransportConfigAction,
  sendTestResetEmailAction,
  updateOwnAvatarAction,
  updateOwnCredentialsAction,
} from "@/app/actions/admin";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { UserAvatar } from "@/components/ui/UserAvatar";

function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  required = false,
  minLength,
  autoComplete,
  isEn = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
  isEn?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold sm:text-sm">
        {label} {required && <span className="text-[#E63946]">*</span>}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2.5 pl-3.5 pr-10 text-sm focus:border-[#006A4E] focus:outline-hidden"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={
            visible
              ? isEn
                ? "Hide password"
                : "পাসওয়ার্ড লুকান"
              : isEn
                ? "Show password"
                : "পাসওয়ার্ড দেখুন"
          }
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:bg-slate-100"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );
}

export function AccountSecurityClient({
  profile,
  emailDeliveryStatus,
  securityEvents = [],
}: {
  profile: AdminProfile;
  emailDeliveryStatus?: EmailDeliveryStatus;
  securityEvents?: AuthSecurityEventRecord[];
}) {
  const router = useRouter();
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const isSuperAdmin = profile.role === "super_admin";
  const [isPending, startTransition] = useTransition();

  const [currentPassword, setCurrentPassword] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(profile.photo_url ?? "");
  const [newUsername, setNewUsername] = useState(profile.username ?? "");
  const [newEmail, setNewEmail] = useState(profile.email ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<{
    available: boolean;
    message: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  // Super Admin Email Delivery Config State (Resend default when verified domain is ready)
  const [mailProvider, setMailProvider] = useState<"smtp" | "resend">(
    emailDeliveryStatus?.provider ?? "resend"
  );
  const [fromEmail, setFromEmail] = useState(
    emailDeliveryStatus?.fromEmail ??
      "NCP Bakalia Security <noreply@ncpbakalia.site>"
  );
  const [smtpHost, setSmtpHost] = useState(
    emailDeliveryStatus?.host && emailDeliveryStatus.host !== "api.resend.com"
      ? emailDeliveryStatus.host
      : "smtp.gmail.com"
  );
  const [smtpPort, setSmtpPort] = useState("465");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [resendKey, setResendKey] = useState("");
  const [showMailSecret, setShowMailSecret] = useState(false);
  const [testRecipient, setTestRecipient] = useState(profile.email ?? "");
  const [mailFeedback, setMailFeedback] = useState<{
    ok: boolean;
    msg: string;
  } | null>(null);

  const handleCheckUsername = async (candidate: string) => {
    const trimmed = candidate.trim();
    if (!trimmed) {
      setUsernameStatus(null);
      return;
    }
    if (trimmed === (profile.username ?? "")) {
      setUsernameStatus({
        available: true,
        message: isEn ? "This is your current username" : "এটি আপনার বর্তমান ইউজারনেম",
      });
      return;
    }
    const res = await checkUsernameAvailabilityAction(trimmed, profile.id);
    setUsernameStatus(res);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (newPassword && newPassword !== confirmPassword) {
      setFeedback({
        ok: false,
        msg: isEn
          ? "New password and confirm password do not match."
          : "নতুন পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মেলেনি।",
      });
      return;
    }

    startTransition(async () => {
      const res = await updateOwnCredentialsAction({
        current_password: currentPassword,
        new_username: newUsername,
        new_email: newEmail,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setUsernameStatus(null);
        router.refresh();
      }
    });
  };

  const handleSaveMailConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setMailFeedback(null);
    startTransition(async () => {
      const res = await saveEmailTransportConfigAction({
        provider: mailProvider,
        from_email: fromEmail,
        smtp_host: smtpHost,
        smtp_port: Number(smtpPort) || 465,
        smtp_user: smtpUser,
        smtp_pass: smtpPass,
        resend_api_key: resendKey,
      });
      setMailFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        setSmtpPass("");
        setResendKey("");
        router.refresh();
      }
    });
  };

  const handleSendTestMail = () => {
    setMailFeedback(null);
    startTransition(async () => {
      const res = await sendTestResetEmailAction(testRecipient);
      setMailFeedback({ ok: res.success, msg: res.message });
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0D1B16] sm:text-2xl">
            {isEn
              ? "My Account & Login Security"
              : "আমার অ্যাকাউন্ট ও লগইন নিরাপত্তা"}
          </h2>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            {isEn
              ? "Update your Username, Recovery Email, avatar, and password. Sessions auto-lock after 30 minutes idle."
              : "ইউজারনেম, পাসওয়ার্ড রিসেট ইমেইল, প্রোফাইল ছবি ও পাসওয়ার্ড আপডেট করুন। নিরাপত্তার জন্য ৩০ মিনিট নিষ্ক্রিয় থাকলে সেশন বন্ধ হবে।"}
          </p>
        </div>

        <form action={revokeAllOwnSessionsAction}>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E63946]/30 bg-red-50 px-3.5 py-2 text-xs font-bold text-[#C81E2B] transition hover:bg-[#E63946] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>
              {isEn
                ? "Sign Out All Devices"
                : "সকল ডিভাইস থেকে লগআউট"}
            </span>
          </button>
        </form>
      </div>

      {/* Identity Summary */}
      <div className="rounded-2xl border border-[#DBE7E1] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <UserAvatar
              src={avatarUrl}
              name={profile.full_name}
              size="xl"
              showOnlineDot
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-bold text-[#0D1B16]">
                  {profile.full_name}
                </span>
                {profile.designation && (
                  <span className="rounded-md bg-[#006A4E]/10 px-2.5 py-0.5 text-xs font-bold text-[#004D38]">
                    {profile.designation}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#006A4E]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{getRoleLabel(profile.role, lang)}</span>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span>
                  {isEn ? "Current Username:" : "বর্তমান ইউজারনেম:"}{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-[#0D1B16]">
                    {profile.username || "—"}
                  </code>
                </span>
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#006A4E]" />
                  <span>
                    {isEn ? "Recovery Email:" : "রিকভারি ইমেইল:"}{" "}
                    <strong>{profile.email || "—"}</strong>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      profile.email_verified
                        ? "bg-emerald-100 text-[#006A4E]"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {profile.email_verified
                      ? isEn
                        ? "Verified"
                        : "ভেরিফাইড"
                      : isEn
                        ? "Unverified"
                        : "ভেরিফাই বাকি"}
                  </span>
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 pt-0.5 text-[11px] font-semibold text-amber-800">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                <span>
                  {isEn
                    ? "Session Protection: 30m idle timeout + browser close logout"
                    : "সেশন সুরক্ষা: ৩০ মিনিট নিষ্ক্রিয়তায় অটো-লক ও ব্রাউজার বন্ধে লগআউট"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Round Profile Picture Upload Card */}
      <div className="space-y-4 rounded-2xl border border-[#DBE7E1] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#0D1B16]">
              {isEn
                ? "Profile Photo (Top-Right Avatar)"
                : "প্রোফাইল ছবি (টপ-রাইট গোল আইকন)"}
            </h3>
            <p className="text-xs text-slate-500">
              {isEn
                ? "Your round photo displays at the top right of the website and admin dashboard."
                : "ওয়েবসাইট ও ড্যাশবোর্ডের ডান দিকের শীর্ষে আপনার গোল ছবি প্রদর্শিত হবে।"}
            </p>
          </div>
          <UserAvatar
            src={avatarUrl}
            name={profile.full_name}
            size="lg"
            showOnlineDot
          />
        </div>

        <ImageUploadField
          label={
            isEn
              ? "Upload / Change Profile Photo"
              : "প্রোফাইল ছবি আপলোড / পরিবর্তন করুন"
          }
          folder="profiles"
          value={avatarUrl}
          onChange={(url) => {
            setAvatarUrl(url);
            setFeedback(null);
            startTransition(async () => {
              const res = await updateOwnAvatarAction(url);
              setFeedback({ ok: res.success, msg: res.message });
              if (res.success) router.refresh();
            });
          }}
        />
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/30 bg-red-50 text-red-900"
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#006A4E]" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-[#DBE7E1] bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <KeyRound className="h-5 w-5 text-[#006A4E]" />
          <h3 className="text-base font-bold text-[#0D1B16]">
            {isEn
              ? "Change Username, Recovery Email & Password"
              : "ইউজারনেম, রিকভারি ইমেইল ও পাসওয়ার্ড পরিবর্তন"}
          </h3>
        </div>

        <PasswordInput
          id="account-current-password"
          isEn={isEn}
          label={
            isEn
              ? "Current Password (Required to Verify)"
              : "বর্তমান পাসওয়ার্ড (যাচাইয়ের জন্য আবশ্যক)"
          }
          value={currentPassword}
          onChange={setCurrentPassword}
          required
          autoComplete="current-password"
          placeholder={
            isEn ? "Enter your current password" : "আপনার বর্তমান পাসওয়ার্ড লিখুন"
          }
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="account-new-username"
              className="mb-1.5 block text-xs font-bold sm:text-sm"
            >
              {isEn
                ? "Username / User ID (Case-Sensitive)"
                : "ইউজারনেম / User ID (Case-Sensitive)"}
            </label>
            <div className="flex flex-col gap-2">
              <input
                id="account-new-username"
                type="text"
                required
                minLength={3}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={newUsername}
                onChange={(e) => {
                  setNewUsername(e.target.value);
                  setUsernameStatus(null);
                }}
                onBlur={(e) => void handleCheckUsername(e.target.value)}
                placeholder={isEn ? "Enter new username" : "নতুন ইউজারনেম দিন"}
                className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 font-mono text-sm focus:border-[#006A4E] focus:outline-hidden"
              />
              <button
                type="button"
                onClick={() => void handleCheckUsername(newUsername)}
                className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-[#006A4E]/30 bg-[#F4F8F6] px-3 py-1.5 text-xs font-bold text-[#004D38] hover:border-[#006A4E]"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#006A4E]" />
                <span>
                  {isEn ? "Check Availability" : "ইউজারনেম যাচাই করুন"}
                </span>
              </button>
            </div>
            {usernameStatus && (
              <p
                className={`mt-1.5 text-xs font-semibold ${
                  usernameStatus.available ? "text-[#006A4E]" : "text-[#E63946]"
                }`}
              >
                {usernameStatus.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="account-recovery-email"
              className="mb-1.5 block text-xs font-bold sm:text-sm"
            >
              {isEn
                ? "Recovery Email (for Password Reset)"
                : "রিকভারি ইমেইল (পাসওয়ার্ড রিসেটের জন্য)"}
            </label>
            <input
              id="account-recovery-email"
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="your-real-email@gmail.com"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:outline-hidden"
            />
            <p className="mt-1.5 text-[11px] text-slate-500">
              {isEn
                ? "Forgot-password verification codes & reset links will be sent here."
                : "পাসওয়ার্ড ভুলে গেলে এই ইমেইলেই ৬-অঙ্কের কোড ও রিসেট লিংক পাঠানো হবে।"}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordInput
            id="account-new-password"
            isEn={isEn}
            label={
              isEn
                ? "New Password (optional if updating password)"
                : "নতুন পাসওয়ার্ড (পরিবর্তন করতে চাইলে দিন)"
            }
            value={newPassword}
            onChange={setNewPassword}
            minLength={6}
            autoComplete="new-password"
            placeholder={
              isEn
                ? "Minimum 6-character new password"
                : "কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড"
            }
          />

          <PasswordInput
            id="account-confirm-password"
            isEn={isEn}
            label={isEn ? "Confirm New Password" : "নতুন পাসওয়ার্ড নিশ্চিত করুন"}
            value={confirmPassword}
            onChange={setConfirmPassword}
            minLength={6}
            autoComplete="new-password"
            placeholder={
              isEn ? "Re-enter new password" : "আবার নতুন পাসওয়ার্ড লিখুন"
            }
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            {isEn
              ? "Saving changes will sign out older sessions on other devices for security."
              : "নিরাপত্তার জন্য পরিবর্তন সংরক্ষণের সাথে সাথে অন্য ডিভাইসের পুরোনো লগইন সেশন বাতিল হয়ে যাবে।"}
          </p>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#004D38] disabled:opacity-60"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {isEn ? "Save Security Settings" : "নিরাপত্তা তথ্য সংরক্ষণ করুন"}
            </span>
          </button>
        </div>
      </form>

      {/* Super Admin Only: Email Delivery Configuration & Security Events */}
      {isSuperAdmin && (
        <>
          <div className="space-y-4 rounded-2xl border border-[#DBE7E1] bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-[#006A4E]" />
                <div>
                  <h3 className="text-base font-bold text-[#0D1B16]">
                    {isEn
                      ? "Email Recovery Delivery Setup (SMTP / Resend)"
                      : "পাসওয়ার্ড রিসেট ইমেইল ডেলিভারি সেটআপ (SMTP / Gmail / Resend)"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isEn
                      ? "AES-256-GCM encrypted server credentials so every user can reset password by email."
                      : "সার্ভারে এনক্রিপ্টেড অবস্থায় সংরক্ষিত থাকবে যাতে প্রতিটি লগইন ইউজার ইমেইলে রিসেট কোড পান।"}
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  emailDeliveryStatus?.configured
                    ? "bg-emerald-50 text-[#006A4E]"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    emailDeliveryStatus?.configured
                      ? "bg-[#006A4E]"
                      : "bg-amber-500"
                  }`}
                />
                {emailDeliveryStatus?.configured
                  ? isEn
                    ? `Active (${emailDeliveryStatus.provider?.toUpperCase()} • ${emailDeliveryStatus.maskedSender})`
                    : `সচল (${emailDeliveryStatus.provider?.toUpperCase()} • ${emailDeliveryStatus.maskedSender})`
                  : isEn
                    ? "Not Configured"
                    : "সেটআপ বাকি"}
              </span>
            </div>

            {mailFeedback && (
              <div
                className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold sm:text-sm ${
                  mailFeedback.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-[#E63946]/30 bg-red-50 text-red-900"
                }`}
              >
                {mailFeedback.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#006A4E]" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
                )}
                <span>{mailFeedback.msg}</span>
              </div>
            )}

            <form onSubmit={handleSaveMailConfig} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    {isEn ? "Email Provider" : "ইমেইল প্রোভাইডার"}
                  </label>
                  <select
                    value={mailProvider}
                    onChange={(e) =>
                      setMailProvider(e.target.value as "smtp" | "resend")
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-sm font-semibold"
                  >
                    <option value="resend">Resend API (Verified Domain)</option>
                    <option value="smtp">
                      Gmail App Password / Custom SMTP
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">
                    {isEn ? "Sender / From Email" : "প্রেরক ইমেইল (From)"}
                  </label>
                  <input
                    type="text"
                    required
                    value={fromEmail}
                    onChange={(e) => setFromEmail(e.target.value)}
                    placeholder="NCP Bakalia Security <noreply@ncpbakalia.site>"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {mailProvider === "smtp" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold">
                      SMTP Host
                    </label>
                    <input
                      type="text"
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      placeholder="smtp.gmail.com"
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">
                      SMTP Port
                    </label>
                    <input
                      type="number"
                      value={smtpPort}
                      onChange={(e) => setSmtpPort(e.target.value)}
                      placeholder="465"
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">
                      {isEn
                        ? "SMTP / Gmail Address"
                        : "SMTP / Gmail ইমেইল ঠিকানা"}
                    </label>
                    <input
                      type="text"
                      value={smtpUser}
                      onChange={(e) => setSmtpUser(e.target.value)}
                      placeholder="ncpbakalia@gmail.com"
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">
                      {isEn
                        ? "Gmail App Password / SMTP Password"
                        : "Gmail App Password / SMTP পাসওয়ার্ড"}
                    </label>
                    <div className="relative">
                      <input
                        type={showMailSecret ? "text" : "password"}
                        value={smtpPass}
                        onChange={(e) => setSmtpPass(e.target.value)}
                        placeholder={
                          emailDeliveryStatus?.configured
                            ? "•••••••• (saved — leave blank to keep)"
                            : "16-digit Gmail App Password"
                        }
                        className="w-full rounded-xl border border-[#DBE7E1] py-2 pl-3 pr-9 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMailSecret((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:bg-slate-100"
                      >
                        {showMailSecret ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    Resend API Key
                  </label>
                  <div className="relative">
                    <input
                      type={showMailSecret ? "text" : "password"}
                      value={resendKey}
                      onChange={(e) => setResendKey(e.target.value)}
                      placeholder="re_xxxxxxxxx..."
                      className="w-full rounded-xl border border-[#DBE7E1] py-2 pl-3 pr-9 text-sm font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowMailSecret((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:bg-slate-100"
                    >
                      {showMailSecret ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white hover:bg-[#004D38] disabled:opacity-60 sm:text-sm"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {isEn
                      ? "Save Encrypted Mail Setup"
                      : "ইমেইল সেটআপ সংরক্ষণ করুন"}
                  </span>
                </button>

                <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                  <input
                    type="email"
                    value={testRecipient}
                    onChange={(e) => setTestRecipient(e.target.value)}
                    placeholder="test@gmail.com"
                    className="w-full max-w-[220px] rounded-xl border border-[#DBE7E1] px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={isPending || !emailDeliveryStatus?.configured}
                    onClick={handleSendTestMail}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#006A4E]/35 bg-[#F4F8F6] px-3 py-2 text-xs font-bold text-[#004D38] hover:bg-emerald-50 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{isEn ? "Send Test" : "টেস্ট পাঠান"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

          {securityEvents.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <ShieldAlert className="h-5 w-5 text-[#E63946]" />
                <h3 className="text-base font-bold text-[#0D1B16]">
                  {isEn
                    ? "Recent Security & Lockout Alerts"
                    : "সাম্প্রতিক নিরাপত্তা ও ব্লক লগ"}
                </h3>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {securityEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10.5px] font-bold ${
                          ev.type === "login_lockout"
                            ? "bg-red-100 text-red-800"
                            : ev.type === "password_reset_success"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {ev.type}
                      </span>
                      <span className="font-mono font-bold text-[#0D1B16]">
                        {ev.identifier_hint}
                      </span>
                      <span className="text-slate-500">IP: {ev.ip_masked}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">
                      {new Date(ev.created_at).toLocaleString(
                        isEn ? "en-US" : "bn-BD"
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
