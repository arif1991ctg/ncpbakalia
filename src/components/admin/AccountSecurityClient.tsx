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
} from "lucide-react";
import type { AdminProfile } from "@/types/database";
import { getRoleLabelBn } from "@/lib/auth/permissions";
import {
  checkUsernameAvailabilityAction,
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
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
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
          aria-label={visible ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"}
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

export function AccountSecurityClient({ profile }: { profile: AdminProfile }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [currentPassword, setCurrentPassword] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(profile.photo_url ?? "");
  const [newUsername, setNewUsername] = useState(profile.username ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<{
    available: boolean;
    message: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  const handleCheckUsername = async (candidate: string) => {
    const trimmed = candidate.trim();
    if (!trimmed) {
      setUsernameStatus(null);
      return;
    }
    if (trimmed === (profile.username ?? "")) {
      setUsernameStatus({
        available: true,
        message: "এটি আপনার বর্তমান ইউজারনেম",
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
        msg: "নতুন পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মেলেনি।",
      });
      return;
    }

    startTransition(async () => {
      const res = await updateOwnCredentialsAction({
        current_password: currentPassword,
        new_username: newUsername,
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

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0D1B16] sm:text-2xl">
          আমার অ্যাকাউন্ট ও লগইন নিরাপত্তা
        </h2>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm">
          নিরাপত্তার স্বার্থে আপনার নিজের ইউজারনেম (User ID) এবং পাসওয়ার্ড
          যেকোনো সময় পরিবর্তন করতে পারেন।
        </p>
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
                  <span>{getRoleLabelBn(profile.role)}</span>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span>
                  বর্তমান ইউজারনেম:{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-[#0D1B16]">
                    {profile.username || "—"}
                  </code>
                </span>
                <span>ইমেইল: {profile.email}</span>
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
              প্রোফাইল ছবি (টপ-রাইট গোল আইকন)
            </h3>
            <p className="text-xs text-slate-500">
              ওয়েবসাইট ও ড্যাশবোর্ডের ডান দিকের শীর্ষে আপনার গোল ছবি প্রদর্শিত হবে।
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
          label="প্রোফাইল ছবি আপলোড / পরিবর্তন করুন"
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
            ইউজারনেম (User ID) ও পাসওয়ার্ড পরিবর্তন
          </h3>
        </div>

        <PasswordInput
          id="account-current-password"
          label="বর্তমান পাসওয়ার্ড (যাচাইয়ের জন্য আবশ্যক)"
          value={currentPassword}
          onChange={setCurrentPassword}
          required
          autoComplete="current-password"
          placeholder="আপনার বর্তমান পাসওয়ার্ড লিখুন"
        />

        <div>
          <label
            htmlFor="account-new-username"
            className="mb-1.5 block text-xs font-bold sm:text-sm"
          >
            ইউজারনেম / User ID (Case-Sensitive)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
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
              placeholder="নতুন ইউজারনেম দিন"
              className="flex-1 rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2.5 font-mono text-sm focus:border-[#006A4E] focus:outline-hidden"
            />
            <button
              type="button"
              onClick={() => void handleCheckUsername(newUsername)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#006A4E]/30 bg-[#F4F8F6] px-3.5 py-2.5 text-xs font-bold text-[#004D38] hover:border-[#006A4E]"
            >
              <UserCheck className="h-4 w-4 text-[#006A4E]" />
              <span>ইউজারনেম যাচাই করুন</span>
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
          <p className="mt-1 text-[11px] text-slate-500">
            ইউজারনেম অন্য কোনো ব্যবহারকারীর সাথে মিলতে পারবে না এবং স্পেস ছাড়া
            কমপক্ষে ৩ অক্ষরের হতে হবে।
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordInput
            id="account-new-password"
            label="নতুন পাসওয়ার্ড (পরিবর্তন করতে চাইলে দিন)"
            value={newPassword}
            onChange={setNewPassword}
            minLength={6}
            autoComplete="new-password"
            placeholder="কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড"
          />

          <PasswordInput
            id="account-confirm-password"
            label="নতুন পাসওয়ার্ড নিশ্চিত করুন"
            value={confirmPassword}
            onChange={setConfirmPassword}
            minLength={6}
            autoComplete="new-password"
            placeholder="আবার নতুন পাসওয়ার্ড লিখুন"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            নিরাপত্তার জন্য পরিবর্তন সংরক্ষণের সাথে সাথে অন্য ডিভাইসের পুরোনো
            লগইন সেশন বাতিল হয়ে যাবে।
          </p>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#004D38] disabled:opacity-60"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>নিরাপত্তা তথ্য সংরক্ষণ করুন</span>
          </button>
        </div>
      </form>
    </div>
  );
}
