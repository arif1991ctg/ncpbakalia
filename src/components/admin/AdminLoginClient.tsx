"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  User,
} from "lucide-react";
import { NcpLogo } from "@/components/brand/NcpLogo";
import {
  LanguageSwitch,
  useSiteLanguage,
} from "@/components/i18n/LanguageProvider";
import { SetupRequiredBanner } from "@/components/ui/StateBlocks";

interface LoginStatusPayload {
  locked?: boolean;
  retryAfterSeconds?: number;
  remainingAttempts?: number;
  maxAttempts?: number;
  lockedUntil?: number | null;
  emailResetConfigured?: boolean;
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function computePasswordStrength(pw: string): {
  score: number;
  hasMinLen: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
} {
  const hasMinLen = pw.length >= 8;
  const hasLetter = /[A-Za-z]/.test(pw);
  const hasNumber = /[0-9]/.test(pw);
  const hasSpecial = /[^A-Za-z0-9]/.test(pw);
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (hasMinLen) score += 1;
  if (hasLetter && hasNumber) score += 1;
  if (pw.length >= 10 && hasSpecial) score += 1;
  return { score, hasMinLen, hasLetter, hasNumber };
}

export function AdminLoginClient({
  isConfigured,
  reason,
  initialMode = "login",
  initialResetToken,
  initialResetUid,
  initialEmailResetConfigured = false,
}: {
  isConfigured: boolean;
  reason?: string;
  initialMode?: "login" | "reset";
  initialResetToken?: string;
  initialResetUid?: string;
  initialEmailResetConfigured?: boolean;
}) {
  const router = useRouter();
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";

  const hasDeepLinkToken = Boolean(initialResetToken && initialResetUid);

  const [mode, setMode] = useState<"login" | "reset">(
    hasDeepLinkToken || initialMode === "reset" ? "reset" : "login"
  );

  // Login form state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  // Rate limit & mechanical telemetry state
  const [maxAttempts, setMaxAttempts] = useState(5);
  const [remainingAttempts, setRemainingAttempts] = useState(5);
  const [lockedSecondsLeft, setLockedSecondsLeft] = useState(0);
  const [emailResetConfigured, setEmailResetConfigured] = useState(
    initialEmailResetConfigured
  );

  // Email Password Reset state
  const [resetStage, setResetStage] = useState<"request" | "verify" | "done">(
    hasDeepLinkToken ? "verify" : "request"
  );
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPass, setResetNewPass] = useState("");
  const [resetConfirmPass, setResetConfirmPass] = useState("");
  const [showResetNewPass, setShowResetNewPass] = useState(false);
  const [showResetConfirmPass, setShowResetConfirmPass] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetCooldownLeft, setResetCooldownLeft] = useState(0);

  // Fetch initial IP lockout status on mount
  useEffect(() => {
    let active = true;
    fetch("/api/auth/login-status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LoginStatusPayload | null) => {
        if (!active || !data) return;
        if (typeof data.maxAttempts === "number") setMaxAttempts(data.maxAttempts);
        if (typeof data.remainingAttempts === "number") {
          setRemainingAttempts(data.remainingAttempts);
        }
        if (data.locked && typeof data.retryAfterSeconds === "number") {
          setLockedSecondsLeft(data.retryAfterSeconds);
        }
        if (typeof data.emailResetConfigured === "boolean") {
          setEmailResetConfigured(data.emailResetConfigured);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // Tick login lockout timer
  useEffect(() => {
    if (lockedSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setLockedSecondsLeft((prev) => {
        if (prev <= 1) {
          setRemainingAttempts(maxAttempts);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockedSecondsLeft, maxAttempts]);

  // Tick reset resend cooldown timer
  useEffect(() => {
    if (resetCooldownLeft <= 0) return;
    const timer = window.setInterval(() => {
      setResetCooldownLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resetCooldownLeft]);

  const reasonAlert = useMemo(() => {
    switch (reason) {
      case "idle_timeout":
        return {
          tone: "amber" as const,
          text: isEn
            ? "Session auto-locked after 30 minutes of inactivity. Please sign in again."
            : "নিরাপত্তার স্বার্থে ৩০ মিনিট নিষ্ক্রিয় থাকার কারণে সেশন স্বয়ংক্রিয়ভাবে বন্ধ হয়েছে। পুনরায় লগইন করুন।",
        };
      case "session_expired":
        return {
          tone: "amber" as const,
          text: isEn
            ? "Your session expired or was revoked for security. Please sign in again."
            : "নিরাপত্তার কারণে পূর্বের সেশন বাতিল বা মেয়াদোত্তীর্ণ হয়েছে। পুনরায় লগইন করুন।",
        };
      case "logged_out":
        return {
          tone: "emerald" as const,
          text: isEn
            ? "Signed out safely and active session token invalidated."
            : "নিরাপদভাবে লগআউট সম্পন্ন হয়েছে এবং পূর্বের সেশন বাতিল করা হয়েছে।",
        };
      case "not_admin":
        return {
          tone: "red" as const,
          text: isEn
            ? "This account is not listed in authorized admin profiles."
            : "এই অ্যাকাউন্টটি অনুমোদিত এডমিন তালিকায় (admin_profiles) যুক্ত নেই।",
        };
      case "inactive":
        return {
          tone: "red" as const,
          text: isEn
            ? "Your admin account is temporarily deactivated."
            : "আপনার এডমিন অ্যাকাউন্টটি সাময়িকভাবে নিষ্ক্রিয় করা হয়েছে।",
        };
      default:
        return null;
    }
  }, [reason, isEn]);

  const strength = computePasswordStrength(resetNewPass);
  const isLocked = lockedSecondsLeft > 0;

  const switchMode = (next: "login" | "reset") => {
    setMode(next);
    setCustomError(null);
    setNoticeBanner(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError(null);
    setNoticeBanner(null);

    if (!isConfigured) {
      setCustomError(
        isEn
          ? "Firebase Firestore is not configured."
          : "Firebase Firestore কনফিগার করা হয়নি।"
      );
      return;
    }

    if (isLocked) return;

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        locked?: boolean;
        retryAfterSeconds?: number;
        remainingAttempts?: number;
        maxAttempts?: number;
      };

      if (typeof data.maxAttempts === "number") {
        setMaxAttempts(data.maxAttempts);
      }
      if (typeof data.remainingAttempts === "number") {
        setRemainingAttempts(data.remainingAttempts);
      }
      if (data.locked && typeof data.retryAfterSeconds === "number") {
        setLockedSecondsLeft(data.retryAfterSeconds);
      }

      if (!res.ok || !data.ok) {
        if (data.locked && data.retryAfterSeconds) {
          setCustomError(
            isEn
              ? `Too many failed attempts. Login locked for ${formatCountdown(
                  data.retryAfterSeconds
                )}.`
              : data.error ||
                  `নিরাপত্তার জন্য লগইন সাময়িকভাবে লক করা হয়েছে।`
          );
        } else {
          setCustomError(
            data.error ||
              (isEn
                ? `Incorrect username or password. Remaining attempts: ${
                    data.remainingAttempts ?? remainingAttempts
                  }`
                : "ইউজারনেম অথবা পাসওয়ার্ড সঠিক নয়।")
          );
        }
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setCustomError(
        isEn
          ? "Network error during login. Please try again."
          : "লগইন করতে নেটওয়ার্ক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRequestResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError(null);
    setNoticeBanner(null);
    setResetLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: resetIdentifier.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        cooldownSeconds?: number;
        retryAfterSeconds?: number;
      };

      if (!res.ok || !data.ok) {
        if (typeof data.retryAfterSeconds === "number") {
          setResetCooldownLeft(data.retryAfterSeconds);
        }
        setCustomError(
          data.error ||
            (isEn
              ? "Could not send password reset email."
              : "পাসওয়ার্ড রিসেট ইমেইল পাঠানো যায়নি।")
        );
        return;
      }

      setResetCooldownLeft(data.cooldownSeconds ?? 60);
      setResetStage("verify");
      setNoticeBanner(
        isEn
          ? "If an active admin account matches your Username or Email, a 6-digit verification code and direct reset link have been emailed."
          : data.message ||
              "প্রদত্ত ইউজারনেম বা ইমেইলের সাথে সক্রিয় অ্যাকাউন্ট যুক্ত থাকলে ৬-অঙ্কের কোড ও সরাসরি রিসেট লিংক ইমেইলে পাঠানো হয়েছে।"
      );
    } catch {
      setCustomError(
        isEn
          ? "Network error requesting password reset."
          : "নেটওয়ার্ক ত্রুটি। অনুগ্রহ করে আবার চেষ্টা করুন।"
      );
    } finally {
      setResetLoading(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError(null);
    setNoticeBanner(null);

    if (resetNewPass !== resetConfirmPass) {
      setCustomError(
        isEn
          ? "New password and confirmation password do not match."
          : "নতুন পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মেলেনি।"
      );
      return;
    }

    setResetLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(hasDeepLinkToken
            ? { uid: initialResetUid, token: initialResetToken }
            : { identifier: resetIdentifier.trim(), otp: resetOtp.trim() }),
          newPassword: resetNewPass,
          confirmPassword: resetConfirmPass,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };

      if (!res.ok || !data.ok) {
        setCustomError(
          data.error ||
            (isEn
              ? "Password reset verification failed."
              : "পাসওয়ার্ড রিসেট যাচাই ব্যর্থ হয়েছে।")
        );
        return;
      }

      setResetStage("done");
      setResetNewPass("");
      setResetConfirmPass("");
      setResetOtp("");
      setLockedSecondsLeft(0);
      setRemainingAttempts(maxAttempts);
      setNoticeBanner(
        isEn
          ? "Password reset successful! All previous sessions were revoked. Sign in below with your new password."
          : data.message ||
              "পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে ও পূর্বের সকল সেশন বাতিল হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।"
      );
    } catch {
      setCustomError(
        isEn
          ? "Network error while resetting password."
          : "পাসওয়ার্ড পরিবর্তনে নেটওয়ার্ক সমস্যা হয়েছে।"
      );
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#04110D] px-3.5 py-6 text-white sm:px-6 sm:py-10"
      style={{
        backgroundImage:
          "radial-gradient(circle at 12% 14%, rgba(16, 185, 129, 0.20), transparent 36%), radial-gradient(circle at 88% 18%, rgba(6, 182, 212, 0.16), transparent 38%), radial-gradient(circle at 80% 88%, rgba(245, 158, 11, 0.14), transparent 36%), linear-gradient(to right, rgba(16, 185, 129, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(16, 185, 129, 0.05) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 100% 100%, 100% 100%, 28px 28px, 28px 28px",
      }}
    >
      <div className="relative z-10 w-full max-w-4xl space-y-4">
        {/* Top Hardware Utility Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/20 bg-[#081C16]/85 px-4 py-2.5 shadow-lg backdrop-blur-md">
          <NcpLogo variant="light" compact translate />

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider text-cyan-300 sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              <span>TLS • HMAC-SHA256 • BRUTE-SHIELD</span>
            </span>
            <LanguageSwitch surface="dark" />
          </div>
        </div>

        {!isConfigured && (
          <SetupRequiredBanner context={isEn ? "Admin Login" : "এডমিন লগইন"} />
        )}

        {/* Main Colorful Mechanical Security Console */}
        <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-400/25 bg-[#081914]/95 shadow-[0_28px_80px_rgba(0,0,0,0.7)] sm:rounded-3xl">
          {/* Top Rainbow Telemetry Accent Strip */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#10B981] via-[#06B6D4] via-60% to-[#F59E0B]" />

          {/* Corner Mechanical Fasteners */}
          <span
            aria-hidden="true"
            className="absolute left-3 top-4 h-2.5 w-2.5 rounded-full border border-emerald-300/30 bg-[#12332A] shadow-inner"
          />
          <span
            aria-hidden="true"
            className="absolute right-3 top-4 h-2.5 w-2.5 rounded-full border border-emerald-300/30 bg-[#12332A] shadow-inner"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-3 left-3 h-2.5 w-2.5 rounded-full border border-emerald-300/30 bg-[#12332A] shadow-inner"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-3 right-3 h-2.5 w-2.5 rounded-full border border-emerald-300/30 bg-[#12332A] shadow-inner"
          />

          <div className="grid md:grid-cols-[270px_1fr]">
            {/* Left Mechanical Telemetry Bay (bottom on mobile so login fits above fold) */}
            <aside className="order-2 flex flex-col justify-between gap-4 border-t border-emerald-400/15 bg-gradient-to-b from-[#0A221B] to-[#061510] p-5 sm:p-6 md:order-1 md:border-t-0 md:border-r">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10px] font-bold tracking-widest text-emerald-300">
                  <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                  <span>{isEn ? "UNIT // NCP-GATE-V2" : "সিকিউরিটি গেটওয়ে v2"}</span>
                </div>

                <div>
                  <h2 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                    {isEn ? "Defense Telemetry" : "নিরাপত্তা মনিটর"}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300/80">
                    {isEn
                      ? "Hardware-style session & brute-force shield protects every admin login."
                      : "প্রতিটি এডমিন লগইন সেশন লক ও ব্রুট-ফোর্স শিল্ড দ্বারা সুরক্ষিত।"}
                  </p>
                </div>

                {/* Gauge 1: Rate Limit LED Bar */}
                <div className="rounded-xl border border-white/10 bg-[#05100D] p-3 shadow-inner">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1.5 text-cyan-300">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>
                        {isEn ? "RATE LIMIT SHIELD" : "রেট লিমিট শিল্ড"}
                      </span>
                    </span>
                    <span
                      className={`font-mono ${
                        isLocked
                          ? "text-[#F87171]"
                          : remainingAttempts <= 2
                            ? "text-amber-400"
                            : "text-emerald-400"
                      }`}
                    >
                      {isLocked
                        ? isEn
                          ? "LOCKED"
                          : "ব্লকড"
                        : `${remainingAttempts}/${maxAttempts}`}
                    </span>
                  </div>

                  {/* 5 Segmented LEDs */}
                  <div className="mt-2 grid grid-cols-5 gap-1.5">
                    {Array.from({ length: maxAttempts }).map((_, idx) => {
                      const active = !isLocked && idx < remainingAttempts;
                      const colorClass = isLocked
                        ? "bg-red-500/80 shadow-[0_0_8px_rgba(239,68,68,0.65)]"
                        : active
                          ? remainingAttempts <= 2
                            ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]"
                            : "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.55)]"
                          : "bg-slate-800";
                      return (
                        <span
                          key={idx}
                          className={`h-2 rounded-xs transition-all ${colorClass}`}
                        />
                      );
                    })}
                  </div>

                  {isLocked ? (
                    <div className="mt-2.5 flex items-center justify-between rounded-lg border border-red-500/40 bg-red-950/50 px-2.5 py-1.5 font-mono text-xs font-bold text-red-200">
                      <span>{isEn ? "UNLOCK IN" : "খুলবে"}</span>
                      <span className="text-sm text-red-400">
                        {formatCountdown(lockedSecondsLeft)}
                      </span>
                    </div>
                  ) : (
                    <p className="mt-2 font-mono text-[10.5px] text-slate-400">
                      {isEn
                        ? "5 wrong tries trigger 15m auto-lockout."
                        : "৫ বার ভুল করলে ১৫ মিনিটের লকআউট চালু হবে।"}
                    </p>
                  )}
                </div>

                {/* Gauge 2: Auto-Lock Session Policy */}
                <div className="rounded-xl border border-white/10 bg-[#05100D] p-3 shadow-inner">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1.5 text-amber-300">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{isEn ? "SESSION LOCK" : "অটো সেশন লক"}</span>
                    </span>
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                      30M IDLE
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300/80">
                    {isEn
                      ? "Closing browser or 30m idle automatically ends session. Password change revokes all devices."
                      : "ব্রাউজার বন্ধ করলে বা ৩০ মিনিট নিষ্ক্রিয় থাকলে লগইন স্বয়ংক্রিয়ভাবে বন্ধ হবে।"}
                  </p>
                </div>
              </div>

              {/* Email Recovery Readiness Indicator */}
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#05100D] px-3 py-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
                  <Mail className="h-3.5 w-3.5 text-cyan-400" />
                  <span>{isEn ? "Email Recovery" : "ইমেইল রিকভারি"}</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold ${
                    emailResetConfigured ? "text-emerald-400" : "text-amber-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      emailResetConfigured ? "bg-emerald-400" : "bg-amber-400"
                    }`}
                  />
                  {emailResetConfigured
                    ? isEn
                      ? "READY"
                      : "সচল"
                    : isEn
                      ? "SETUP"
                      : "অপেক্ষমাণ"}
                </span>
              </div>
            </aside>

            {/* Right Interactive Mechanical Deck */}
            <div className="order-1 p-5 sm:p-8 md:order-2">
              {/* Mechanical Two-Position Mode Rocker Switch */}
              <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-[#05100D] p-1.5 shadow-inner">
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-extrabold tracking-wide transition-all sm:text-sm ${
                    mode === "login"
                      ? "border-b-2 border-[#044735] bg-gradient-to-r from-[#10B981] to-[#06B6D4] text-[#031711] shadow-md"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Terminal className="h-4 w-4 shrink-0" />
                  <span>
                    {isEn ? "01 // SIGN IN" : "০১ // এডমিন লগইন"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    switchMode("reset");
                    if (resetStage === "done") setResetStage("request");
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-extrabold tracking-wide transition-all sm:text-sm ${
                    mode === "reset"
                      ? "border-b-2 border-[#9A3412] bg-gradient-to-r from-[#F59E0B] to-[#F97316] text-[#1A0D02] shadow-md"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <KeyRound className="h-4 w-4 shrink-0" />
                  <span>
                    {isEn ? "02 // RESET KEY" : "০২ // পাসওয়ার্ড রিসেট"}
                  </span>
                </button>
              </div>

              {/* Header */}
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                    {mode === "login"
                      ? isEn
                        ? "Admin Dashboard Login"
                        : "এডমিন ড্যাশবোর্ড লগইন"
                      : isEn
                        ? "Email Password Recovery"
                        : "ইমেইলের মাধ্যমে পাসওয়ার্ড রিসেট"}
                  </h1>
                  <p className="mt-1 text-xs text-slate-300/85 sm:text-sm">
                    {mode === "login"
                      ? isEn
                        ? "Sign in with your authorized username (Case-Sensitive) & password"
                        : "অনুমোদিত এডমিনের ইউজারনেম (Case-Sensitive) ও পাসওয়ার্ড দিয়ে প্রবেশ করুন"
                      : isEn
                        ? "Every authorized user can reset their password via their registered email."
                        : "প্রতিটি নিবন্ধিত ব্যবহারকারী নিজস্ব ইমেইলের মাধ্যমে পাসওয়ার্ড রিসেট করতে পারবেন।"}
                  </p>
                </div>
                <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300 sm:flex">
                  <ShieldCheck className="h-6 w-6" />
                </div>
              </div>

              {/* Reason / Status Banners */}
              {reasonAlert && !customError && !noticeBanner && (
                <div
                  className={`mb-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs font-medium sm:text-sm ${
                    reasonAlert.tone === "emerald"
                      ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-200"
                      : reasonAlert.tone === "amber"
                        ? "border-amber-400/40 bg-amber-500/10 text-amber-200"
                        : "border-red-400/40 bg-red-500/10 text-red-200"
                  }`}
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{reasonAlert.text}</span>
                </div>
              )}

              {noticeBanner && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/40 bg-emerald-500/12 p-3.5 text-xs font-medium text-emerald-200 sm:text-sm">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{noticeBanner}</span>
                </div>
              )}

              {customError && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-400/45 bg-red-500/12 p-3.5 text-xs font-medium text-red-200 sm:text-sm">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <span>{customError}</span>
                </div>
              )}

              {/* MODE 1: LOGIN DECK */}
              {mode === "login" && (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="admin-username"
                      className="mb-1.5 flex items-center justify-between text-xs font-bold text-emerald-200 sm:text-sm"
                    >
                      <span>
                        {isEn ? "Username (or Email)" : "ইউজারনেম (অথবা ইমেইল)"}
                      </span>
                      <span className="font-mono text-[10px] text-cyan-400">
                        ID // REQUIRED
                      </span>
                    </label>
                    <div className="relative flex items-center rounded-xl border-2 border-emerald-400/20 bg-[#05100D] shadow-inner transition focus-within:border-cyan-400 focus-within:shadow-[0_0_0_3px_rgba(34,211,238,0.16)]">
                      <User className="pointer-events-none ml-3.5 h-4 w-4 shrink-0 text-cyan-400" />
                      <input
                        id="admin-username"
                        type="text"
                        required
                        disabled={isLocked}
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={isEn ? "Enter username or email" : "ইউজারনেম বা ইমেইল লিখুন"}
                        className="w-full bg-transparent px-3 py-3 text-sm font-medium text-white placeholder:text-slate-500 focus:outline-hidden disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="admin-password"
                        className="text-xs font-bold text-emerald-200 sm:text-sm"
                      >
                        {isEn ? "Password" : "পাসওয়ার্ড"}
                      </label>
                      <button
                        type="button"
                        onClick={() => switchMode("reset")}
                        className="text-xs font-bold text-amber-300 transition hover:text-amber-200 hover:underline"
                      >
                        {isEn ? "Forgot password?" : "পাসওয়ার্ড ভুলে গেছেন?"}
                      </button>
                    </div>
                    <div className="relative flex items-center rounded-xl border-2 border-emerald-400/20 bg-[#05100D] shadow-inner transition focus-within:border-cyan-400 focus-within:shadow-[0_0_0_3px_rgba(34,211,238,0.16)]">
                      <Lock className="pointer-events-none ml-3.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <input
                        id="admin-password"
                        type={showLoginPassword ? "text" : "password"}
                        required
                        disabled={isLocked}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-transparent px-3 py-3 text-sm font-medium text-white placeholder:text-slate-500 focus:outline-hidden disabled:opacity-50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((prev) => !prev)}
                        aria-label={
                          showLoginPassword
                            ? isEn
                              ? "Hide password"
                              : "পাসওয়ার্ড লুকান"
                            : isEn
                              ? "Show password"
                              : "পাসওয়ার্ড দেখুন"
                        }
                        data-testid="toggle-login-password"
                        className="mr-2 inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#102922] px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 transition hover:border-cyan-400/40 hover:bg-[#16382E]"
                      >
                        {showLoginPassword ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5 text-amber-300" />
                            <span>{isEn ? "Hide" : "লুকান"}</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5 text-cyan-300" />
                            <span>{isEn ? "Show" : "দেখুন"}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !isConfigured || isLocked}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#065F46] bg-gradient-to-r from-[#10B981] via-[#059669] to-[#0891B2] px-5 py-3.5 text-sm font-extrabold text-[#031711] shadow-[0_10px_28px_rgba(16,185,129,0.28)] transition-all hover:brightness-110 active:translate-y-[3px] active:border-b-0 disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{isEn ? "Verifying..." : "যাচাই করা হচ্ছে..."}</span>
                      </>
                    ) : isLocked ? (
                      <>
                        <ShieldAlert className="h-4 w-4" />
                        <span>
                          {isEn
                            ? `Locked (${formatCountdown(lockedSecondsLeft)})`
                            : `লক করা হয়েছে (${formatCountdown(lockedSecondsLeft)})`}
                        </span>
                      </>
                    ) : (
                      <span>{isEn ? "Sign In" : "প্রবেশ করুন"}</span>
                    )}
                  </button>
                </form>
              )}

              {/* MODE 2: EMAIL PASSWORD RESET DECK */}
              {mode === "reset" && (
                <div className="space-y-4">
                  {resetStage === "request" && (
                    <form onSubmit={handleRequestResetOtp} className="space-y-4">
                      <div>
                        <label
                          htmlFor="reset-identifier"
                          className="mb-1.5 flex items-center justify-between text-xs font-bold text-amber-200 sm:text-sm"
                        >
                          <span>
                            {isEn
                              ? "Registered Username or Email"
                              : "নিবন্ধিত ইউজারনেম অথবা ইমেইল"}
                          </span>
                          <span className="font-mono text-[10px] text-amber-400">
                            EMAIL // OTP
                          </span>
                        </label>
                        <div className="relative flex items-center rounded-xl border-2 border-amber-400/25 bg-[#05100D] shadow-inner transition focus-within:border-amber-400">
                          <Mail className="pointer-events-none ml-3.5 h-4 w-4 shrink-0 text-amber-400" />
                          <input
                            id="reset-identifier"
                            type="text"
                            required
                            autoCapitalize="none"
                            autoCorrect="off"
                            spellCheck={false}
                            value={resetIdentifier}
                            onChange={(e) => setResetIdentifier(e.target.value)}
                            placeholder={
                              isEn
                                ? "Enter your username or email"
                                : "আপনার ইউজারনেম বা ইমেইল লিখুন"
                            }
                            className="w-full bg-transparent px-3 py-3 text-sm font-medium text-white placeholder:text-slate-500 focus:outline-hidden"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={
                          resetLoading || !isConfigured || resetCooldownLeft > 0
                        }
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#9A3412] bg-gradient-to-r from-[#F59E0B] to-[#F97316] px-5 py-3.5 text-sm font-extrabold text-[#1A0D02] shadow-[0_10px_28px_rgba(245,158,11,0.24)] transition-all hover:brightness-110 active:translate-y-[3px] active:border-b-0 disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        {resetLoading ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>
                              {isEn
                                ? "Sending Reset Code..."
                                : "রিসেট কোড পাঠানো হচ্ছে..."}
                            </span>
                          </>
                        ) : resetCooldownLeft > 0 ? (
                          <span>
                            {isEn
                              ? `Wait ${resetCooldownLeft}s to resend`
                              : `পুনরায় পাঠাতে ${resetCooldownLeft} সেকেন্ড অপেক্ষা করুন`}
                          </span>
                        ) : (
                          <>
                            <Send className="h-4 w-4" />
                            <span>
                              {isEn
                                ? "Send 6-Digit Code & Reset Link"
                                : "ইমেইলে ৬-অঙ্কের কোড ও লিংক পাঠান"}
                            </span>
                          </>
                        )}
                      </button>

                      <div className="flex items-center justify-between pt-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setResetStage("verify")}
                          className="font-bold text-cyan-300 hover:underline"
                        >
                          {isEn
                            ? "Already have a 6-digit code? Enter here →"
                            : "ইতিমধ্যে ৬-অঙ্কের কোড পেয়েছেন? এখানে দিন →"}
                        </button>
                      </div>
                    </form>
                  )}

                  {resetStage === "verify" && (
                    <form onSubmit={handleCompleteReset} className="space-y-4">
                      {!hasDeepLinkToken ? (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="verify-identifier"
                              className="mb-1 block text-xs font-bold text-amber-200"
                            >
                              {isEn ? "Username / Email" : "ইউজারনেম / ইমেইল"}
                            </label>
                            <input
                              id="verify-identifier"
                              type="text"
                              required
                              autoCapitalize="none"
                              value={resetIdentifier}
                              onChange={(e) => setResetIdentifier(e.target.value)}
                              placeholder={
                                isEn ? "Username or email" : "ইউজারনেম বা ইমেইল"
                              }
                              className="w-full rounded-xl border-2 border-emerald-400/20 bg-[#05100D] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-hidden"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="verify-otp"
                              className="mb-1 block text-xs font-bold text-amber-200"
                            >
                              {isEn ? "6-Digit Code (OTP)" : "৬-অঙ্কের কোড (OTP)"}
                            </label>
                            <input
                              id="verify-otp"
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]{6}"
                              maxLength={6}
                              required
                              value={resetOtp}
                              onChange={(e) =>
                                setResetOtp(e.target.value.replace(/\D/g, ""))
                              }
                              placeholder="123456"
                              className="w-full rounded-xl border-2 border-emerald-400/20 bg-[#05100D] px-3 py-2.5 font-mono text-sm font-bold tracking-[0.35em] text-emerald-300 placeholder:tracking-normal placeholder:text-slate-500 focus:border-cyan-400 focus:outline-hidden"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3.5 py-2.5 text-xs font-semibold text-cyan-200">
                          {isEn
                            ? "Email reset link verified! Set your strong new password below."
                            : "ইমেইল রিসেট লিংক যুক্ত হয়েছে! নিচে আপনার শক্তিশালী নতুন পাসওয়ার্ড সেট করুন।"}
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="reset-new-password"
                          className="mb-1.5 flex items-center justify-between text-xs font-bold text-emerald-200"
                        >
                          <span>
                            {isEn
                              ? "New Password (min 8 chars, letters + numbers)"
                              : "নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর, অক্ষর ও সংখ্যা)"}
                          </span>
                        </label>
                        <div className="relative flex items-center rounded-xl border-2 border-emerald-400/20 bg-[#05100D] shadow-inner focus-within:border-cyan-400">
                          <Lock className="pointer-events-none ml-3.5 h-4 w-4 shrink-0 text-emerald-400" />
                          <input
                            id="reset-new-password"
                            type={showResetNewPass ? "text" : "password"}
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={resetNewPass}
                            onChange={(e) => setResetNewPass(e.target.value)}
                            placeholder="••••••••"
                            className="w-full bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() => setShowResetNewPass((v) => !v)}
                            aria-label={
                              showResetNewPass
                                ? isEn
                                  ? "Hide password"
                                  : "পাসওয়ার্ড লুকান"
                                : isEn
                                  ? "Show password"
                                  : "পাসওয়ার্ড দেখুন"
                            }
                            className="mr-2 rounded-lg border border-white/10 bg-[#102922] p-1.5 text-cyan-200 hover:border-cyan-400/40"
                          >
                            {showResetNewPass ? (
                              <EyeOff className="h-4 w-4 text-amber-300" />
                            ) : (
                              <Eye className="h-4 w-4 text-cyan-300" />
                            )}
                          </button>
                        </div>

                        {/* Password Strength LED Meter */}
                        <div className="mt-2 flex items-center gap-2">
                          <div className="grid flex-1 grid-cols-4 gap-1">
                            {[1, 2, 3, 4].map((step) => {
                              const lit = strength.score >= step;
                              const barColor =
                                strength.score <= 1
                                  ? "bg-red-500"
                                  : strength.score === 2
                                    ? "bg-amber-400"
                                    : strength.score === 3
                                      ? "bg-cyan-400"
                                      : "bg-emerald-400";
                              return (
                                <span
                                  key={step}
                                  className={`h-1.5 rounded-xs ${
                                    lit ? barColor : "bg-slate-800"
                                  }`}
                                />
                              );
                            })}
                          </div>
                          <span className="font-mono text-[10px] font-bold text-slate-300">
                            {strength.hasMinLen &&
                            strength.hasLetter &&
                            strength.hasNumber
                              ? isEn
                                ? "VALID"
                                : "উপযুক্ত"
                              : isEn
                                ? "8+ A-Z 0-9"
                                : "৮+ অক্ষর ও সংখ্যা"}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="reset-confirm-password"
                          className="mb-1.5 block text-xs font-bold text-emerald-200"
                        >
                          {isEn
                            ? "Confirm New Password"
                            : "নতুন পাসওয়ার্ড নিশ্চিত করুন"}
                        </label>
                        <div className="relative flex items-center rounded-xl border-2 border-emerald-400/20 bg-[#05100D] shadow-inner focus-within:border-cyan-400">
                          <Lock className="pointer-events-none ml-3.5 h-4 w-4 shrink-0 text-emerald-400" />
                          <input
                            id="reset-confirm-password"
                            type={showResetConfirmPass ? "text" : "password"}
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={resetConfirmPass}
                            onChange={(e) => setResetConfirmPass(e.target.value)}
                            placeholder="••••••••"
                            className="w-full bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() => setShowResetConfirmPass((v) => !v)}
                            aria-label={
                              showResetConfirmPass
                                ? isEn
                                  ? "Hide password"
                                  : "পাসওয়ার্ড লুকান"
                                : isEn
                                  ? "Show password"
                                  : "পাসওয়ার্ড দেখুন"
                            }
                            className="mr-2 rounded-lg border border-white/10 bg-[#102922] p-1.5 text-cyan-200 hover:border-cyan-400/40"
                          >
                            {showResetConfirmPass ? (
                              <EyeOff className="h-4 w-4 text-amber-300" />
                            ) : (
                              <Eye className="h-4 w-4 text-cyan-300" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <button
                          type="submit"
                          disabled={resetLoading}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border-b-4 border-[#065F46] bg-gradient-to-r from-[#10B981] to-[#06B6D4] px-5 py-3 text-sm font-extrabold text-[#031711] shadow-md transition-all hover:brightness-110 active:translate-y-[3px] active:border-b-0 disabled:opacity-55"
                        >
                          {resetLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <KeyRound className="h-4 w-4" />
                          )}
                          <span>
                            {isEn
                              ? "Verify & Update Password"
                              : "যাচাই করে নতুন পাসওয়ার্ড সেট করুন"}
                          </span>
                        </button>

                        {!hasDeepLinkToken && (
                          <button
                            type="button"
                            onClick={() => {
                              setCustomError(null);
                              setResetStage("request");
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3.5 py-3 text-xs font-bold text-slate-200 hover:bg-white/10"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>{isEn ? "Resend" : "পুনরায়"}</span>
                          </button>
                        )}
                      </div>
                    </form>
                  )}

                  {resetStage === "done" && (
                    <div className="space-y-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-center">
                      <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                      <div className="text-sm font-bold text-white">
                        {isEn
                          ? "Credentials Updated & Sessions Reset"
                          : "নতুন পাসওয়ার্ড সেট হয়েছে"}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("login");
                          setResetStage("request");
                          setCustomError(null);
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border-b-4 border-[#065F46] bg-gradient-to-r from-[#10B981] to-[#06B6D4] px-5 py-2.5 text-sm font-extrabold text-[#031711]"
                      >
                        {isEn ? "Proceed to Sign In" : "এখন লগইন করুন"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Footer Link */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 transition hover:text-cyan-300 hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>
                    {isEn ? "Back to Live Website" : "মূল ওয়েবসাইটে ফিরে যান"}
                  </span>
                </Link>

                <span className="font-mono text-[10px] text-slate-400">
                  NCP BAKALIA ADMIN CONSOLE
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
