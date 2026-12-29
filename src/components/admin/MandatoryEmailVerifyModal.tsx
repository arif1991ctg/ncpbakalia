"use client";

import React, { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  MailCheck,
  RefreshCw,
  Send,
  ShieldCheck,
} from "lucide-react";
import type { AdminProfile } from "@/types/database";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";
import {
  saveEmailTransportConfigAction,
  signOutAdminAction,
} from "@/app/actions/admin";

export function MandatoryEmailVerifyModal({
  profile,
  initialMailConfigured,
  onVerified,
}: {
  profile: AdminProfile;
  initialMailConfigured: boolean;
  onVerified: () => void;
}) {
  const router = useRouter();
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const isSuperAdmin = profile.role === "super_admin";
  const [isPending, startTransition] = useTransition();

  const [mailConfigured, setMailConfigured] = useState(initialMailConfigured);
  const [step, setStep] = useState<"email" | "verify" | "done">("email");
  const [emailInput, setEmailInput] = useState(
    profile.email && !profile.email.endsWith("@pending.local")
      ? profile.email
      : ""
  );
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  // Quick Super Admin Resend setup if email service isn't configured yet
  const [resendFrom, setResendFrom] = useState(
    "NCP Bakalia Security <noreply@ncpbakalia.site>"
  );
  const [resendKey, setResendKey] = useState("");
  const [showKey, setShowKey] = useState(false);

  // Countdown tick for resend button
  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const id = window.setInterval(() => {
      setCooldownLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldownLeft]);

  // Auto-detect link verification done from another tab or phone
  useEffect(() => {
    if (step !== "verify") return;
    const checkStatus = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          user?: { emailVerified?: boolean };
        };
        if (data.authenticated && data.user?.emailVerified) {
          setStep("done");
          setFeedback({
            ok: true,
            msg: isEn
              ? "Email verified via link! Unlocking dashboard..."
              : "লিংকের মাধ্যমে ইমেইল ভেরিফিকেশন সম্পন্ন হয়েছে! ড্যাশবোর্ড খোলা হচ্ছে...",
          });
          window.setTimeout(() => {
            onVerified();
            router.refresh();
          }, 900);
        }
      } catch {}
    };

    const intervalId = window.setInterval(() => void checkStatus(), 15000);
    return () => window.clearInterval(intervalId);
  }, [step, isEn, onVerified, router]);

  const handleQuickResendSetup = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await saveEmailTransportConfigAction({
        provider: "resend",
        from_email: resendFrom,
        resend_api_key: resendKey,
      });
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        setMailConfigured(true);
        setResendKey("");
        router.refresh();
      }
    });
  };

  const handleSendVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-email/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailInput.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        cooldownSeconds?: number;
        retryAfterSeconds?: number;
        unconfigured?: boolean;
      };

      if (data.unconfigured) {
        setMailConfigured(false);
      }

      if (!res.ok || !data.ok) {
        if (typeof data.retryAfterSeconds === "number") {
          setCooldownLeft(data.retryAfterSeconds);
        }
        setFeedback({
          ok: false,
          msg:
            data.error ||
            (isEn
              ? "Could not send verification email."
              : "ভেরিফিকেশন ইমেইল পাঠানো যায়নি।"),
        });
        return;
      }

      setCooldownLeft(data.cooldownSeconds ?? 45);
      setStep("verify");
      setFeedback({
        ok: true,
        msg:
          isEn
            ? `A 6-digit verification code and direct verification link were sent to ${emailInput.trim()}. Verify using either method.`
            : data.message ||
              `${emailInput.trim()} ঠিকানায় ৬-অঙ্কের কোড ও সরাসরি লিংক পাঠানো হয়েছে। যেকোনো একটি দিয়ে ভেরিফাই করুন।`,
      });
    } catch {
      setFeedback({
        ok: false,
        msg: isEn
          ? "Network error while sending email."
          : "নেটওয়ার্ক সমস্যার কারণে ইমেইল পাঠানো যায়নি।",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-email/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp: otp.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setFeedback({
          ok: false,
          msg:
            data.error ||
            (isEn
              ? "Verification code is invalid or expired."
              : "ভেরিফিকেশন কোডটি সঠিক নয় বা মেয়াদ শেষ হয়েছে।"),
        });
        return;
      }
      setStep("done");
      setFeedback({
        ok: true,
        msg: isEn
          ? "Email verified successfully! Entering dashboard..."
          : "ইমেইল সফলভাবে ভেরিফাই হয়েছে! ড্যাশবোর্ডে প্রবেশ করছেন...",
      });
      window.setTimeout(() => {
        onVerified();
        router.refresh();
      }, 900);
    } catch {
      setFeedback({
        ok: false,
        msg: isEn
          ? "Network error verifying OTP."
          : "কোড যাচাই করতে নেটওয়ার্ক সমস্যা হয়েছে।",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleManualLinkCheck = async () => {
    setFeedback(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      const data = (await res.json()) as {
        authenticated?: boolean;
        user?: { emailVerified?: boolean };
      };
      if (data.authenticated && data.user?.emailVerified) {
        setStep("done");
        window.setTimeout(() => {
          onVerified();
          router.refresh();
        }, 700);
      } else {
        setFeedback({
          ok: false,
          msg: isEn
            ? "Email link verification is not completed yet. Click the link in your inbox or enter the 6-digit code."
            : "ইমেইলের লিংক এখনো ক্লিক করা হয়নি। ইনবক্সে গিয়ে লিংকে ক্লিক করুন অথবা ৬-অঙ্কের কোড বসান।",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="mandatory-email-verify-modal"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#03100C]/85 p-3.5 backdrop-blur-xs sm:p-5"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border-2 border-emerald-400/35 bg-[#081914] text-white shadow-[0_24px_80px_rgba(0,0,0,0.75)] sm:rounded-3xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#10B981] via-[#06B6D4] to-[#F59E0B]" />

        <div className="space-y-4 p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
                <MailCheck className="h-6 w-6" />
              </div>
              <div>
                <span className="inline-block rounded bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-amber-300">
                  {isEn ? "FIRST-TIME REQUIRED" : "প্রথম লগইনে আবশ্যক"}
                </span>
                <h2 className="mt-1 text-lg font-extrabold text-white sm:text-xl">
                  {isEn
                    ? "Verify Your Recovery Email"
                    : "আপনার ইমেইল যুক্ত ও ভেরিফাই করুন"}
                </h2>
              </div>
            </div>

            <form action={signOutAdminAction}>
              <button
                type="submit"
                title={isEn ? "Log Out" : "লগআউট"}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:bg-red-500/20 hover:text-red-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{isEn ? "Logout" : "লগআউট"}</span>
              </button>
            </form>
          </div>

          <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
            {isEn
              ? "Add and verify your active email to unlock the dashboard and enable password recovery."
              : "পাসওয়ার্ড রিসেট ও নিরাপত্তার জন্য আপনার সচল ইমেইল ভেরিফাই করুন।"}
          </p>

          {feedback && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs font-medium sm:text-sm ${
                feedback.ok
                  ? "border-emerald-400/40 bg-emerald-500/12 text-emerald-200"
                  : "border-red-400/45 bg-red-500/12 text-red-200"
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              )}
              <span>{feedback.msg}</span>
            </div>
          )}

          {!mailConfigured ? (
            isSuperAdmin ? (
              <form
                onSubmit={handleQuickResendSetup}
                className="space-y-3 rounded-2xl border border-amber-400/30 bg-[#05100D] p-4"
              >
                <div className="text-xs font-bold text-amber-300">
                  {isEn
                    ? "Step 0: Connect your verified Resend API Key to send verification emails"
                    : "ধাপ ০: ইমেইল পাঠাতে আপনার ভেরিফাইড Resend API Key সংযুক্ত করুন"}
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-300">
                    {isEn
                      ? "Verified Domain Sender (From)"
                      : "ভেরিফাইড ডোমেইন ইমেইল (From)"}
                  </label>
                  <input
                    type="text"
                    required
                    value={resendFrom}
                    onChange={(e) => setResendFrom(e.target.value)}
                    className="w-full rounded-xl border border-emerald-400/20 bg-[#081914] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-300">
                    Resend API Key
                  </label>
                  <div className="relative flex items-center rounded-xl border border-emerald-400/20 bg-[#081914]">
                    <input
                      type={showKey ? "text" : "password"}
                      required
                      value={resendKey}
                      onChange={(e) => setResendKey(e.target.value)}
                      placeholder="re_xxxxxxxxxxxxxxxxx"
                      className="w-full bg-transparent px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="mr-2 rounded p-1 text-cyan-300"
                    >
                      {showKey ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#9A3412] bg-gradient-to-r from-[#F59E0B] to-[#F97316] px-4 py-2.5 text-xs font-extrabold text-[#1A0D02]"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {isEn
                      ? "Save Resend Key & Continue"
                      : "Resend কী সংরক্ষণ করে এগিয়ে যান"}
                  </span>
                </button>
              </form>
            ) : (
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-200">
                {isEn
                  ? "Email delivery (Resend) is not yet activated by Super Admin. Please ask Super Admin to add the Resend API key first."
                  : "সুপার এডমিন এখনো Resend ইমেইল সার্ভিস সক্রিয় করেননি। অনুগ্রহ করে সুপার এডমিনকে প্রথমে Resend API Key যুক্ত করতে বলুন।"}
              </div>
            )
          ) : step === "email" ? (
            <form onSubmit={handleSendVerification} className="space-y-4">
              <div>
                <label
                  htmlFor="mandatory-verify-email"
                  className="mb-1.5 block text-xs font-bold text-emerald-200 sm:text-sm"
                >
                  {isEn
                    ? "Your Active Email Address"
                    : "আপনার সচল ইমেইল ঠিকানা"}
                </label>
                <div className="relative flex items-center rounded-xl border-2 border-emerald-400/25 bg-[#05100D] focus-within:border-cyan-400">
                  <Mail className="pointer-events-none ml-3.5 h-4 w-4 shrink-0 text-cyan-400" />
                  <input
                    id="mandatory-verify-email"
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full bg-transparent px-3 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || cooldownLeft > 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#065F46] bg-gradient-to-r from-[#10B981] to-[#06B6D4] px-5 py-3 text-sm font-extrabold text-[#031711] shadow-md transition hover:brightness-110 active:translate-y-[2px] active:border-b-0 disabled:opacity-55"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>
                  {isEn
                    ? "Send Verification Code & Link"
                    : "ভেরিফিকেশন কোড ও লিংক পাঠান"}
                </span>
              </button>
            </form>
          ) : step === "verify" ? (
            <div className="space-y-4">
              <form onSubmit={handleConfirmOtp} className="space-y-3">
                <div>
                  <label
                    htmlFor="mandatory-verify-otp"
                    className="mb-1.5 block text-xs font-bold text-amber-200"
                  >
                    {isEn
                      ? "Option A: Enter 6-Digit Code from Email"
                      : "পদ্ধতি ১: ইমেইলে পাওয়া ৬-অঙ্কের কোড লিখুন"}
                  </label>
                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <input
                      id="mandatory-verify-otp"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      className="flex-1 rounded-xl border-2 border-emerald-400/25 bg-[#05100D] px-4 py-2.5 text-center font-mono text-lg font-extrabold tracking-[0.35em] text-emerald-300 placeholder:tracking-normal placeholder:text-slate-500 focus:border-cyan-400 focus:outline-hidden"
                    />
                    <button
                      type="submit"
                      disabled={loading || otp.length !== 6}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border-b-4 border-[#065F46] bg-gradient-to-r from-[#10B981] to-[#06B6D4] px-5 py-2.5 text-sm font-extrabold text-[#031711] disabled:opacity-55"
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                      <span>{isEn ? "Verify Code" : "কোড যাচাই করুন"}</span>
                    </button>
                  </div>
                </div>
              </form>

              <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 p-3 text-xs text-cyan-100">
                <div className="font-bold text-cyan-300">
                  {isEn
                    ? "Option B: Clicked the verification link instead?"
                    : "পদ্ধতি ২: ইমেইলের লিংকে ক্লিক করেছেন?"}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  {isEn
                    ? "As soon as you click the button in your email (on PC or phone), this popup automatically unlocks, or click check below."
                    : "ইমেইলের ভেরিফাই বাটনে ক্লিক করার সাথে সাথে এটি স্বয়ংক্রিয়ভাবে আনলক হবে, অথবা নিচে ক্লিক করে চেক করুন।"}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleManualLinkCheck()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 text-[11px] font-extrabold text-[#031711]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>
                      {isEn
                        ? "I Verified via Link"
                        : "লিংক দিয়ে ভেরিফাই করেছি"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={loading || cooldownLeft > 0}
                    onClick={(e) => void handleSendVerification(e)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-slate-200 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>
                      {cooldownLeft > 0
                        ? `${cooldownLeft}s`
                        : isEn
                          ? "Resend"
                          : "পুনরায় পাঠান"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStep("email");
                      setOtp("");
                      setFeedback(null);
                    }}
                    className="text-[11px] font-semibold text-amber-300 hover:underline"
                  >
                    {isEn ? "Change email" : "ইমেইল বদলান"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-4 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
              <p className="mt-2 text-sm font-bold text-emerald-200">
                {isEn ? "Verified! Opening dashboard..." : "ভেরিফাই সম্পন্ন!"}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
