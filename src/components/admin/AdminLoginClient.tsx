"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Send,
  ShieldAlert,
  ShieldCheck,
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
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function computePasswordStrength(pw: string): number {
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 8) score += 1;
  if (/[A-Za-z]/.test(pw) && /[0-9]/.test(pw)) score += 1;
  if (pw.length >= 10 && /[^A-Za-z0-9]/.test(pw)) score += 1;
  return score;
}

export function AdminLoginClient({
  isConfigured,
  reason,
  initialMode = "login",
  initialResetToken,
  initialResetUid,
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

  const [useDeepLink, setUseDeepLink] = useState(
    Boolean(initialResetToken && initialResetUid)
  );

  const [mode, setMode] = useState<"login" | "reset">(
    useDeepLink || initialMode === "reset" ? "reset" : "login"
  );

  // Login state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [loginErrorState, setLoginErrorState] = useState<{
    code: "invalid_credentials" | "account_inactive" | "rate_limited" | "network";
    remaining?: number;
    max?: number;
  } | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  // Rate limit telemetry (3 consecutive tries -> 10 min lockout)
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [remainingAttempts, setRemainingAttempts] = useState(3);
  const [lockedSecondsLeft, setLockedSecondsLeft] = useState(0);

  // Password Reset state
  const [resetStage, setResetStage] = useState<"request" | "verify" | "done">(
    useDeepLink ? "verify" : "request"
  );
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPass, setResetNewPass] = useState("");
  const [resetConfirmPass, setResetConfirmPass] = useState("");
  const [showResetNewPass, setShowResetNewPass] = useState(false);
  const [showResetConfirmPass, setShowResetConfirmPass] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetCooldownLeft, setResetCooldownLeft] = useState(0);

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
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (lockedSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setLockedSecondsLeft((prev) => {
        if (prev <= 1) {
          setRemainingAttempts(maxAttempts);
          setLoginErrorState((err) =>
            err?.code === "rate_limited" ? null : err
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockedSecondsLeft, maxAttempts]);

const RESET_COOLDOWN_STORAGE_KEY = "ncp_reset_cooldown_until_v1";

function persistResetCooldown(seconds: number) {
  try {
    if (seconds > 0) {
      window.sessionStorage.setItem(
        RESET_COOLDOWN_STORAGE_KEY,
        String(Date.now() + seconds * 1000)
      );
    } else {
      window.sessionStorage.removeItem(RESET_COOLDOWN_STORAGE_KEY);
    }
  } catch {}
}

  useEffect(() => {
    if (resetCooldownLeft <= 0) return;
    const timer = window.setInterval(() => {
      setResetCooldownLeft((prev) => {
        if (prev <= 1) {
          persistResetCooldown(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resetCooldownLeft]);

  useEffect(() => {
    let rafId = 0;
    try {
      const raw = window.sessionStorage.getItem(RESET_COOLDOWN_STORAGE_KEY);
      if (raw) {
        const until = Number(raw);
        const rem = Math.ceil((until - Date.now()) / 1000);
        if (Number.isFinite(rem) && rem > 0) {
          rafId = window.requestAnimationFrame(() => setResetCooldownLeft(rem));
        } else {
          window.sessionStorage.removeItem(RESET_COOLDOWN_STORAGE_KEY);
        }
      }
    } catch {}
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const reasonAlert = useMemo(() => {
    switch (reason) {
      case "idle_timeout":
        return {
          tone: "amber" as const,
          text: isEn
            ? "Session auto-locked after 30 minutes idle."
            : "৩০ মিনিট নিষ্ক্রিয় থাকায় সেশন অটো-লক হয়েছে।",
        };
      case "session_expired":
        return {
          tone: "amber" as const,
          text: isEn
            ? "Session expired. Please sign in again."
            : "সেশনের মেয়াদ শেষ হয়েছে। আবার লগইন করুন।",
        };
      case "logged_out":
        return {
          tone: "emerald" as const,
          text: isEn ? "Signed out safely." : "সফলভাবে লগআউট হয়েছে।",
        };
      case "not_admin":
        return {
          tone: "red" as const,
          text: isEn
            ? "Account not found in admin list."
            : "অ্যাকাউন্টটি এডমিন তালিকায় নেই।",
        };
      case "inactive":
        return {
          tone: "red" as const,
          text: isEn
            ? "This admin account is disabled."
            : "এই এডমিন অ্যাকাউন্টটি নিষ্ক্রিয় রয়েছে।",
        };
      default:
        return null;
    }
  }, [reason, isEn]);

  const strengthScore = computePasswordStrength(resetNewPass);
  const isLocked = lockedSecondsLeft > 0;

  const openResetMode = () => {
    setMode("reset");
    if (resetStage === "done") setResetStage("request");
    setCustomError(null);
    setLoginErrorState(null);
    setNoticeBanner(null);
  };

  const backToLogin = () => {
    setMode("login");
    setCustomError(null);
    setLoginErrorState(null);
    setNoticeBanner(null);
  };

  const displayedError = customError
    ? customError
    : loginErrorState
      ? loginErrorState.code === "rate_limited"
        ? isEn
          ? `Account locked — retry in ${formatCountdown(lockedSecondsLeft)}`
          : `৩ বার ভুল — ${formatCountdown(lockedSecondsLeft)} পর চেষ্টা করুন`
        : loginErrorState.code === "account_inactive"
          ? isEn
            ? "Account is disabled."
            : "অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে।"
          : loginErrorState.code === "network"
            ? isEn
              ? "Network error. Try again."
              : "নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।"
            : (() => {
                const rem = loginErrorState.remaining ?? remainingAttempts;
                return isEn
                  ? `Incorrect username or password (${rem} remaining)`
                  : `ইউজারনেম বা পাসওয়ার্ড ভুল — বাকি ${rem} বার`;
              })()
      : isLocked
        ? isEn
          ? `Account locked — retry in ${formatCountdown(lockedSecondsLeft)}`
          : `৩ বার ভুল — ${formatCountdown(lockedSecondsLeft)} পর চেষ্টা করুন`
        : null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError(null);
    setLoginErrorState(null);
    setNoticeBanner(null);

    if (!isConfigured || isLocked) return;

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
        errorCode?: string;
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
          setLoginErrorState({ code: "rate_limited" });
        } else if (data.errorCode === "account_inactive" || res.status === 403) {
          setLoginErrorState({ code: "account_inactive" });
        } else if (
          data.errorCode === "invalid_credentials" ||
          res.status === 401
        ) {
          setLoginErrorState({
            code: "invalid_credentials",
            remaining: data.remainingAttempts ?? remainingAttempts,
            max: data.maxAttempts ?? maxAttempts,
          });
        } else {
          setCustomError(
            data.error ||
              (isEn
                ? "Incorrect username or password"
                : "ইউজারনেম বা পাসওয়ার্ড ভুল হয়েছে")
          );
        }
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setLoginErrorState({ code: "network" });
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
        cooldownSeconds?: number;
        retryAfterSeconds?: number;
      };

      if (!res.ok || !data.ok) {
        if (typeof data.retryAfterSeconds === "number") {
          setResetCooldownLeft(data.retryAfterSeconds);
          persistResetCooldown(data.retryAfterSeconds);
        }
        setCustomError(
          data.error ||
            (isEn ? "Failed to send reset email." : "রিসেট ইমেইল পাঠানো যায়নি।")
        );
        return;
      }

      const cooldown = data.cooldownSeconds ?? 900;
      setResetCooldownLeft(cooldown);
      persistResetCooldown(cooldown);
      setResetStage("verify");
      setNoticeBanner(
        isEn
          ? "Code & reset link sent (valid 15 min). You can verify via either OTP or link."
          : "ইমেইলে ৬-অঙ্কের কোড ও সরাসরি রিসেট লিংক পাঠানো হয়েছে (মেয়াদ ১৫ মিনিট)।"
      );
    } catch {
      setCustomError(isEn ? "Network error." : "নেটওয়ার্ক ত্রুটি।");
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
        isEn ? "Passwords do not match." : "নতুন পাসওয়ার্ড দুটি মেলেনি।"
      );
      return;
    }

    setResetLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(useDeepLink
            ? { uid: initialResetUid, token: initialResetToken }
            : { identifier: resetIdentifier.trim(), otp: resetOtp.trim() }),
          newPassword: resetNewPass,
          confirmPassword: resetConfirmPass,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setCustomError(
          data.error || (isEn ? "Reset failed." : "পাসওয়ার্ড রিসেট ব্যর্থ হয়েছে।")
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
          ? "Password updated. Sign in with your new password."
          : "পাসওয়ার্ড পরিবর্তন হয়েছে। এখন নতুন পাসওয়ার্ডে লগইন করুন।"
      );
    } catch {
      setCustomError(isEn ? "Network error." : "নেটওয়ার্ক ত্রুটি।");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center bg-[#04110D] px-4 py-6 text-white sm:py-10"
      style={{
        backgroundImage:
          "radial-gradient(circle at 15% 15%, rgba(16, 185, 129, 0.22), transparent 40%), radial-gradient(circle at 85% 20%, rgba(6, 182, 212, 0.18), transparent 38%), radial-gradient(circle at 80% 85%, rgba(245, 158, 11, 0.15), transparent 38%), linear-gradient(to right, rgba(16, 185, 129, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(16, 185, 129, 0.045) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 100% 100%, 100% 100%, 26px 26px, 26px 26px",
      }}
    >
      <div className="w-full max-w-[440px] space-y-4">
        {/* Clean Header Strip */}
        <div className="flex items-center justify-between gap-2 px-1">
          <NcpLogo variant="light" compact translate />
          <LanguageSwitch surface="dark" />
        </div>

        {!isConfigured && (
          <SetupRequiredBanner context={isEn ? "Admin Login" : "এডমিন লগইন"} />
        )}

        {/* Single Sleek Colorful Mechanical Console Card */}
        <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-400/25 bg-[#081914]/95 shadow-[0_24px_70px_rgba(0,0,0,0.75)] sm:rounded-3xl">
          {/* Colorful Top Accent Strip */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#10B981] via-[#06B6D4] via-60% to-[#F59E0B]" />

          {/* Corner Mechanical Fasteners */}
          <span
            aria-hidden="true"
            className="absolute left-3 top-3.5 h-2 w-2 rounded-full border border-emerald-300/35 bg-[#12332A]"
          />
          <span
            aria-hidden="true"
            className="absolute right-3 top-3.5 h-2 w-2 rounded-full border border-emerald-300/35 bg-[#12332A]"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-3 left-3 h-2 w-2 rounded-full border border-emerald-300/35 bg-[#12332A]"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-3 right-3 h-2 w-2 rounded-full border border-emerald-300/35 bg-[#12332A]"
          />

          <div className="p-5 sm:p-7">
            {/* Compact Header + Minimal 5-LED Attempt Meter */}
            <div className="mb-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                    mode === "login"
                      ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                      : "border-amber-400/35 bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {mode === "login" ? (
                    <ShieldCheck className="h-6 w-6" />
                  ) : (
                    <KeyRound className="h-6 w-6" />
                  )}
                </div>
                <div>
                  <h1 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                    {mode === "login"
                      ? isEn
                        ? "Admin Dashboard Login"
                        : "এডমিন ড্যাশবোর্ড লগইন"
                      : isEn
                        ? "Reset Password"
                        : "পাসওয়ার্ড রিসেট"}
                  </h1>
                  <p className="text-[11.5px] text-slate-300/80">
                    {mode === "login"
                      ? isEn
                        ? "Authorized access only"
                        : "অনুমোদিত এডমিন প্রবেশ"
                      : isEn
                        ? "Verify via registered email"
                        : "নিবন্ধিত ইমেইলের মাধ্যমে রিসেট"}
                  </p>
                </div>
              </div>

              {/* Compact 5-LED Rate-Limit Indicator */}
              {mode === "login" && (
                <div
                  title={
                    isEn
                      ? `${remainingAttempts}/${maxAttempts} login attempts left`
                      : `লগইন সুযোগ বাকি: ${remainingAttempts}/${maxAttempts}`
                  }
                  className="flex shrink-0 flex-col items-end gap-1 rounded-xl border border-white/10 bg-[#05100D] px-2.5 py-1.5"
                >
                  <div className="flex items-center gap-1">
                    {Array.from({ length: maxAttempts }).map((_, idx) => {
                      const active = !isLocked && idx < remainingAttempts;
                      return (
                        <span
                          key={idx}
                          className={`h-1.5 w-3 rounded-xs ${
                            isLocked || (active && remainingAttempts <= 1)
                              ? "bg-red-500"
                              : active
                                ? remainingAttempts === 2
                                  ? "bg-amber-400"
                                  : "bg-emerald-400"
                                : "bg-slate-800"
                          }`}
                        />
                      );
                    })}
                  </div>
                  <span
                    className={`font-mono text-[10px] font-bold ${
                      isLocked
                        ? "text-red-400"
                        : remainingAttempts <= 2
                          ? "text-amber-300"
                          : "text-emerald-300"
                    }`}
                  >
                    {isLocked
                      ? formatCountdown(lockedSecondsLeft)
                      : `${remainingAttempts}/${maxAttempts}`}
                  </span>
                </div>
              )}
            </div>

            {/* Alerts */}
            {reasonAlert && !displayedError && !noticeBanner && (
              <div
                className={`mb-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                  reasonAlert.tone === "emerald"
                    ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-200"
                    : reasonAlert.tone === "amber"
                      ? "border-amber-400/40 bg-amber-500/10 text-amber-200"
                      : "border-red-500/75 bg-red-600/20 text-red-100"
                }`}
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{reasonAlert.text}</span>
              </div>
            )}

            {noticeBanner && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/12 px-3.5 py-2.5 text-xs font-semibold text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{noticeBanner}</span>
              </div>
            )}

            {displayedError && (
              <div
                role="alert"
                data-testid="login-error-alert"
                className="mb-4 flex items-center justify-between gap-2 rounded-xl border-2 border-red-500/75 bg-[#3A0C14]/90 px-3.5 py-2.5 text-xs font-bold text-red-100 shadow-[0_0_24px_rgba(239,68,68,0.22)]"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                  <span>{displayedError}</span>
                </div>
                {loginErrorState?.code === "invalid_credentials" &&
                  typeof loginErrorState.remaining === "number" && (
                    <span className="shrink-0 rounded-md bg-red-500/25 px-2 py-0.5 font-mono text-[11px] font-extrabold text-red-200">
                      {loginErrorState.remaining}/
                      {loginErrorState.max ?? maxAttempts}
                    </span>
                  )}
              </div>
            )}

            {/* LOGIN FORM */}
            {mode === "login" && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-username"
                    className="mb-1.5 block text-xs font-bold text-emerald-100 sm:text-sm"
                  >
                    {isEn ? "Username or Email" : "ইউজারনেম বা ইমেইল"}
                  </label>
                  <div
                    className={`flex items-center rounded-xl border-2 bg-[#05100D] shadow-inner transition focus-within:border-cyan-400 ${
                      loginErrorState?.code === "invalid_credentials"
                        ? "border-red-500/70"
                        : "border-emerald-400/20"
                    }`}
                  >
                    <User className="ml-3.5 h-4 w-4 shrink-0 text-cyan-400" />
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
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (loginErrorState) setLoginErrorState(null);
                      }}
                      placeholder={isEn ? "Enter username or email" : "ইউজারনেম বা ইমেইল"}
                      className="w-full bg-transparent px-3 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-hidden disabled:opacity-50"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="mb-1.5 block text-xs font-bold text-emerald-100 sm:text-sm"
                  >
                    {isEn ? "Password" : "পাসওয়ার্ড"}
                  </label>
                  <div
                    className={`flex items-center rounded-xl border-2 bg-[#05100D] shadow-inner transition focus-within:border-cyan-400 ${
                      loginErrorState?.code === "invalid_credentials"
                        ? "border-red-500/70"
                        : "border-emerald-400/20"
                    }`}
                  >
                    <Lock className="ml-3.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <input
                      id="admin-password"
                      type={showLoginPassword ? "text" : "password"}
                      required
                      disabled={isLocked}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (loginErrorState) setLoginErrorState(null);
                      }}
                      placeholder="••••••••"
                      className="w-full bg-transparent px-3 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-hidden disabled:opacity-50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((v) => !v)}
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
                      className="mr-2 inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#102922] px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 hover:border-cyan-400/40"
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

                  {/* Smart Reset Password Trigger directly under Password Box */}
                  <div className="mt-2 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={openResetMode}
                      data-testid="forgot-password-btn"
                      className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 transition hover:text-amber-200 hover:underline"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>
                        {isEn
                          ? "Forgot password? Reset Password"
                          : "পাসওয়ার্ড ভুলে গেছেন? রিসেট করুন"}
                      </span>
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || !isConfigured || isLocked}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#065F46] bg-gradient-to-r from-[#10B981] via-[#059669] to-[#0891B2] px-5 py-3 text-sm font-extrabold text-[#031711] shadow-[0_8px_24px_rgba(16,185,129,0.25)] transition hover:brightness-110 active:translate-y-[2px] active:border-b-0 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{isEn ? "Signing In..." : "যাচাই হচ্ছে..."}</span>
                    </>
                  ) : isLocked ? (
                    <>
                      <ShieldAlert className="h-4 w-4" />
                      <span>
                        {isEn
                          ? `Locked (${formatCountdown(lockedSecondsLeft)})`
                          : `লক (${formatCountdown(lockedSecondsLeft)})`}
                      </span>
                    </>
                  ) : (
                    <span>{isEn ? "Sign In" : "প্রবেশ করুন"}</span>
                  )}
                </button>
              </form>
            )}

            {/* INLINE PASSWORD RESET FLOW */}
            {mode === "reset" && (
              <div className="space-y-4">
                {resetStage === "request" && (
                  <form onSubmit={handleRequestResetOtp} className="space-y-4">
                    <div>
                      <label
                        htmlFor="reset-identifier"
                        className="mb-1.5 block text-xs font-bold text-amber-200 sm:text-sm"
                      >
                        {isEn ? "Username or Email" : "ইউজারনেম বা ইমেইল"}
                      </label>
                      <div className="flex items-center rounded-xl border-2 border-amber-400/25 bg-[#05100D] shadow-inner focus-within:border-amber-400">
                        <Mail className="ml-3.5 h-4 w-4 shrink-0 text-amber-400" />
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
                            isEn ? "Enter username or email" : "ইউজারনেম বা ইমেইল লিখুন"
                          }
                          className="w-full bg-transparent px-3 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={
                        resetLoading || !isConfigured || resetCooldownLeft > 0
                      }
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#9A3412] bg-gradient-to-r from-[#F59E0B] to-[#F97316] px-5 py-3 text-sm font-extrabold text-[#1A0D02] transition hover:brightness-110 active:translate-y-[2px] active:border-b-0 disabled:opacity-55"
                    >
                      {resetLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span>
                        {resetCooldownLeft > 0
                          ? isEn
                            ? `Wait ${formatCountdown(resetCooldownLeft)} before requesting again`
                            : `আবার পাঠাতে ${formatCountdown(resetCooldownLeft)} অপেক্ষা করুন`
                          : isEn
                            ? "Send Code & Link (1x / 15m)"
                            : "রিসেট কোড ও লিংক পাঠান"}
                      </span>
                    </button>

                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => setResetStage("verify")}
                        className="font-bold text-cyan-300 hover:underline"
                      >
                        {isEn ? "Have a code? Enter here" : "কোড আছে? এখানে দিন"}
                      </button>
                      <button
                        type="button"
                        onClick={backToLogin}
                        className="font-bold text-slate-300 hover:text-white hover:underline"
                      >
                        {isEn ? "Back to Login" : "লগইনে ফিরুন"}
                      </button>
                    </div>
                  </form>
                )}

                {resetStage === "verify" && (
                  <form onSubmit={handleCompleteReset} className="space-y-3.5">
                    {!useDeepLink && (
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
                            className="w-full rounded-xl border-2 border-emerald-400/20 bg-[#05100D] px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-hidden"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="verify-otp"
                            className="mb-1 block text-xs font-bold text-amber-200"
                          >
                            {isEn ? "6-Digit Code" : "৬-অঙ্কের কোড"}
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
                            className="w-full rounded-xl border-2 border-emerald-400/20 bg-[#05100D] px-3 py-2 font-mono text-sm font-bold tracking-[0.3em] text-emerald-300 focus:border-cyan-400 focus:outline-hidden"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="reset-new-password"
                        className="mb-1 block text-xs font-bold text-emerald-100"
                      >
                        {isEn
                          ? "New Password (8+ chars, A-Z & 0-9)"
                          : "নতুন পাসওয়ার্ড (৮+ অক্ষর ও সংখ্যা)"}
                      </label>
                      <div className="flex items-center rounded-xl border-2 border-emerald-400/20 bg-[#05100D] focus-within:border-cyan-400">
                        <Lock className="ml-3 h-4 w-4 shrink-0 text-emerald-400" />
                        <input
                          id="reset-new-password"
                          type={showResetNewPass ? "text" : "password"}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={resetNewPass}
                          onChange={(e) => setResetNewPass(e.target.value)}
                          placeholder="••••••••"
                          className="w-full bg-transparent px-3 py-2.5 text-sm text-white focus:outline-hidden"
                        />
                        <button
                          type="button"
                          onClick={() => setShowResetNewPass((v) => !v)}
                          className="mr-2 rounded-lg p-1.5 text-cyan-200 hover:bg-white/5"
                        >
                          {showResetNewPass ? (
                            <EyeOff className="h-4 w-4 text-amber-300" />
                          ) : (
                            <Eye className="h-4 w-4 text-cyan-300" />
                          )}
                        </button>
                      </div>
                      <div className="mt-1.5 grid grid-cols-4 gap-1">
                        {[1, 2, 3, 4].map((step) => (
                          <span
                            key={step}
                            className={`h-1 rounded-xs ${
                              strengthScore >= step
                                ? strengthScore <= 1
                                  ? "bg-red-500"
                                  : strengthScore === 2
                                    ? "bg-amber-400"
                                    : strengthScore === 3
                                      ? "bg-cyan-400"
                                      : "bg-emerald-400"
                                : "bg-slate-800"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reset-confirm-password"
                        className="mb-1 block text-xs font-bold text-emerald-100"
                      >
                        {isEn ? "Confirm Password" : "পাসওয়ার্ড নিশ্চিত করুন"}
                      </label>
                      <div className="flex items-center rounded-xl border-2 border-emerald-400/20 bg-[#05100D] focus-within:border-cyan-400">
                        <Lock className="ml-3 h-4 w-4 shrink-0 text-emerald-400" />
                        <input
                          id="reset-confirm-password"
                          type={showResetConfirmPass ? "text" : "password"}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={resetConfirmPass}
                          onChange={(e) => setResetConfirmPass(e.target.value)}
                          placeholder="••••••••"
                          className="w-full bg-transparent px-3 py-2.5 text-sm text-white focus:outline-hidden"
                        />
                        <button
                          type="button"
                          onClick={() => setShowResetConfirmPass((v) => !v)}
                          className="mr-2 rounded-lg p-1.5 text-cyan-200 hover:bg-white/5"
                        >
                          {showResetConfirmPass ? (
                            <EyeOff className="h-4 w-4 text-amber-300" />
                          ) : (
                            <Eye className="h-4 w-4 text-cyan-300" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={resetLoading}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#065F46] bg-gradient-to-r from-[#10B981] to-[#06B6D4] px-5 py-3 text-sm font-extrabold text-[#031711]"
                    >
                      {resetLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                      <span>
                        {isEn ? "Update Password" : "পাসওয়ার্ড পরিবর্তন করুন"}
                      </span>
                    </button>

                    <div className="flex items-center justify-between text-xs">
                      {resetCooldownLeft > 0 ? (
                        <span className="font-mono text-[11px] font-bold text-amber-300/90">
                          {isEn
                            ? `Next request in ${formatCountdown(resetCooldownLeft)}`
                            : `পরবর্তী অনুরোধ: ${formatCountdown(resetCooldownLeft)}`}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setUseDeepLink(false);
                            setCustomError(null);
                            setResetStage("request");
                          }}
                          className="font-bold text-amber-300 hover:underline"
                        >
                          {isEn ? "Request new code" : "নতুন কোড পাঠান"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={backToLogin}
                        className="font-bold text-slate-300 hover:text-white hover:underline"
                      >
                        {isEn ? "Back to Login" : "লগইনে ফিরুন"}
                      </button>
                    </div>
                  </form>
                )}

                {resetStage === "done" && (
                  <div className="space-y-3 py-2 text-center">
                    <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                    <button
                      type="button"
                      onClick={backToLogin}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#065F46] bg-gradient-to-r from-[#10B981] to-[#06B6D4] px-5 py-3 text-sm font-extrabold text-[#031711]"
                    >
                      {isEn ? "Sign In Now" : "লগইন করুন"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Minimal Bottom Bar */}
            <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3.5">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 hover:text-cyan-300 hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>
                  {isEn ? "Back to Website" : "ওয়েবসাইটে ফিরুন"}
                </span>
              </Link>
              <span className="font-mono text-[10px] font-semibold text-slate-400">
                {isEn ? "30m Auto-Lock" : "৩০মি অটো-লক"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
