"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Lock,
  Mail,
  Loader2,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { getFirebaseBrowserAuth } from "@/lib/firebase/client";
import { NcpLogo } from "@/components/brand/NcpLogo";
import { SetupRequiredBanner } from "@/components/ui/StateBlocks";

export function AdminLoginClient({
  isConfigured,
  reason,
}: {
  isConfigured: boolean;
  reason?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    if (reason === "not_admin") {
      return "এই অ্যাকাউন্টটি অনুমোদিত এডমিন তালিকায় (admin_profiles) যুক্ত নেই।";
    }
    if (reason === "inactive") {
      return "আপনার এডমিন অ্যাকাউন্টটি সাময়িকভাবে নিষ্ক্রিয় করা হয়েছে।";
    }
    return null;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const auth = getFirebaseBrowserAuth();
    if (!auth) {
      setError("Firebase Authentication কনফিগার করা হয়নি।");
      return;
    }

    setLoading(true);
    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      const idToken = await credential.user.getIdToken(true);

      const sessionRes = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      const data = (await sessionRes.json()) as { ok?: boolean; error?: string };
      if (!sessionRes.ok || !data.ok) {
        setError(
          data.error ||
            "এডমিন সেশন যাচাই করা যায়নি। অনুগ্রহ করে admin_profiles পরীক্ষা করুন।"
        );
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setError("ইমেইল অথবা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#003325] via-[#004D38] to-[#006A4E] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <NcpLogo variant="light" />
        </div>

        {!isConfigured && <SetupRequiredBanner context="এডমিন লগইন" />}

        <div className="rounded-3xl border border-white/15 bg-white p-7 shadow-2xl sm:p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#006A4E]/10 text-[#006A4E]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-[#0D1B16]">
              এডমিন ড্যাশবোর্ড লগইন
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              অনুমোদিত এডমিন বা সম্পাদকের ইমেইল ও পাসওয়ার্ড দিয়ে প্রবেশ করুন
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#E63946]/30 bg-red-50 p-3.5 text-xs font-medium text-red-900 sm:text-sm">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-1.5 block text-sm font-semibold text-[#0D1B16]"
              >
                ইমেইল ঠিকানা
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ncpbak@gmail.com"
                  className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6]/60 py-2.5 pl-10 pr-4 text-sm focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-sm font-semibold text-[#0D1B16]"
              >
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6]/60 py-2.5 pl-10 pr-4 text-sm focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !isConfigured}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#004D38] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>যাচাই করা হচ্ছে...</span>
                </>
              ) : (
                <span>প্রবেশ করুন</span>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-4 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#006A4E] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>মূল ওয়েবসাইটে ফিরে যান</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
