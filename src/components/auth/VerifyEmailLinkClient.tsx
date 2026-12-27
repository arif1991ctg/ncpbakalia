"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import { NcpLogo } from "@/components/brand/NcpLogo";
import {
  LanguageSwitch,
  useSiteLanguage,
} from "@/components/i18n/LanguageProvider";

export function VerifyEmailLinkClient({
  uid,
  token,
}: {
  uid?: string;
  token?: string;
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const [status, setStatus] = useState<"verifying" | "success" | "error">(
    uid && token ? "verifying" : "error"
  );
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>(
    uid && token
      ? ""
      : isEn
        ? "Missing verification parameters in link."
        : "ভেরিফিকেশন লিংকটি অসম্পূর্ণ বা অবৈধ।"
  );

  const runVerification = useCallback(async () => {
    if (!uid || !token) return;
    setStatus("verifying");
    setErrorMsg("");
    try {
      const res = await fetch("/api/auth/verify-email/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid, token }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        email?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setStatus("error");
        setErrorMsg(
          data.error ||
            (isEn
              ? "Verification failed or link expired."
              : "ভেরিফিকেশন লিংকটির মেয়াদ শেষ হয়েছে বা অবৈধ।")
        );
        return;
      }
      setVerifiedEmail(data.email ?? null);
      setStatus("success");
    } catch {
      setStatus("error");
      setErrorMsg(
        isEn
          ? "Network error during email verification."
          : "নেটওয়ার্ক সমস্যার কারণে ইমেইল ভেরিফিকেশন সম্পন্ন করা যায়নি।"
      );
    }
  }, [uid, token, isEn]);

  useEffect(() => {
    if (uid && token) {
      const timer = window.setTimeout(() => {
        void runVerification();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [uid, token, runVerification]);

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center bg-[#04110D] px-4 py-10 text-white"
      style={{
        backgroundImage:
          "radial-gradient(circle at 20% 20%, rgba(16, 185, 129, 0.2), transparent 40%), radial-gradient(circle at 80% 80%, rgba(6, 182, 212, 0.18), transparent 40%)",
      }}
    >
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between gap-2">
          <NcpLogo variant="light" compact translate />
          <LanguageSwitch surface="dark" />
        </div>

        <div className="overflow-hidden rounded-3xl border-2 border-emerald-400/25 bg-[#081914]/95 p-6 text-center shadow-2xl sm:p-8">
          {status === "verifying" && (
            <div className="space-y-4 py-4">
              <Loader2 className="mx-auto h-11 w-11 animate-spin text-cyan-400" />
              <h1 className="text-xl font-extrabold">
                {isEn
                  ? "Verifying Recovery Email..."
                  : "ইমেইল ভেরিফাই করা হচ্ছে..."}
              </h1>
              <p className="text-xs text-slate-300">
                {isEn
                  ? "Validating cryptographic token..."
                  : "নিরাপত্তা টোকেন যাচাই করা হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন।"}
              </p>
            </div>
          )}

          {status === "success" && (
            <div className="space-y-4 py-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-400">
                <MailCheck className="h-7 w-7" />
              </div>
              <h1 className="text-xl font-extrabold text-white">
                {isEn
                  ? "Email Verified Successfully!"
                  : "ইমেইল সফলভাবে ভেরিফাই হয়েছে!"}
              </h1>
              {verifiedEmail && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{verifiedEmail}</span>
                </div>
              )}
              <p className="text-xs leading-relaxed text-slate-300">
                {isEn
                  ? "Your recovery email is now active. You can use this email anytime to reset your admin password, and you may close this tab or continue to the Admin Dashboard."
                  : "আপনার রিকভারি ইমেইল সফলভাবে যুক্ত ও যাচাই হয়েছে। ভবিষ্যতে পাসওয়ার্ড ভুলে গেলে এই ইমেইলেই রিসেট কোড পাবেন।"}
              </p>
              <Link
                href="/admin"
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#065F46] bg-gradient-to-r from-[#10B981] to-[#06B6D4] px-5 py-3 text-sm font-extrabold text-[#031711]"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {isEn
                    ? "Open Admin Dashboard"
                    : "এডমিন ড্যাশবোর্ডে প্রবেশ করুন"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}

          {status === "error" && (
            <div className="space-y-4 py-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-red-400/35 bg-red-500/15 text-red-400">
                <AlertCircle className="h-7 w-7" />
              </div>
              <h1 className="text-xl font-extrabold text-white">
                {isEn
                  ? "Verification Link Invalid or Expired"
                  : "ভেরিফিকেশন সম্পন্ন হয়নি"}
              </h1>
              <p className="text-xs leading-relaxed text-red-200">{errorMsg}</p>
              <div className="flex flex-col gap-2 pt-2">
                {uid && token && (
                  <button
                    type="button"
                    onClick={() => void runVerification()}
                    className="w-full rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/15"
                  >
                    {isEn ? "Retry Verification" : "পুনরায় চেষ্টা করুন"}
                  </button>
                )}
                <Link
                  href="/admin"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#065F46] bg-gradient-to-r from-[#10B981] to-[#06B6D4] px-5 py-3 text-sm font-extrabold text-[#031711]"
                >
                  <span>
                    {isEn
                      ? "Return to Admin Panel"
                      : "এডমিন প্যানেলে ফিরে যান"}
                  </span>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
