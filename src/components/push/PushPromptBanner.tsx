"use client";

import React, { useEffect, useState } from "react";
import { Bell, CheckCircle2, Loader2, X } from "lucide-react";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

const DISMISS_KEY = "ncp_push_prompt_dismissed_at_v1";
const DISMISS_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

function isIosSafariWithoutPwa(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(ua);
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return isIos && !isStandalone;
}

function wasRecentlyDismissed(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_MS;
  } catch {
    return false;
  }
}

export function PushPromptBanner() {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";

  const [visible, setVisible] = useState(false);
  const [iosHint, setIosHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let showTimer: number | null = null;

    const checkEligibility = async () => {
      if (typeof window === "undefined") return;
      if (wasRecentlyDismissed()) return;

      if (isIosSafariWithoutPwa()) {
        if (!cancelled) {
          setIosHint(true);
          showTimer = window.setTimeout(() => {
            if (!cancelled) setVisible(true);
          }, 500);
        }
        return;
      }

      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        return;
      }

      if (Notification.permission === "denied") return;

      try {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const existingSub = await reg?.pushManager.getSubscription();
        if (existingSub) return;
      } catch {
        // Ignore and still show prompt cleanly
      }

      if (!cancelled) {
        showTimer = window.setTimeout(() => {
          if (!cancelled) setVisible(true);
        }, 500);
      }
    };

    void Promise.resolve().then(checkEligibility);
    return () => {
      cancelled = true;
      if (showTimer !== null) window.clearTimeout(showTimer);
    };
  }, []);

  const handleDismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage error
    }
  };

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible]);

  const handleSubscribe = async () => {
    if (busy) return;
    setMessage(null);

    if (iosHint) {
      setMessage({
        ok: true,
        text: isEn
          ? "Tap Share in Safari → 'Add to Home Screen', then tap the bell inside the app."
          : "Safari-এর Share বাটনে ট্যাপ করে 'Add to Home Screen' করুন, তারপর অ্যাপ থেকে বেল আইকনে ক্লিক করুন।",
      });
      return;
    }

    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;

      const keyRes = await fetch("/api/push/public-key");
      const keyData = (await keyRes.json()) as {
        configured?: boolean;
        publicKey?: string | null;
      };
      if (!keyData.configured || !keyData.publicKey) {
        setMessage({
          ok: false,
          text: isEn
            ? "Notification server is not configured yet."
            : "নোটিফিকেশন সার্ভার এখনো কনফিগার হয়নি।",
        });
        return;
      }

      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setMessage({
          ok: false,
          text:
            perm === "denied"
              ? isEn
                ? "Notifications blocked. Please allow in browser settings."
                : "নোটিফিকেশন ব্লক করা হয়েছে। ব্রাউজার সেটিংস থেকে Allow করুন।"
              : isEn
                ? "Permission was not granted."
                : "অনুমতি দেওয়া হয়নি।",
        });
        if (perm === "denied") {
          window.setTimeout(handleDismiss, 2500);
        }
        return;
      }

      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
        }));

      const saveRes = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });

      if (!saveRes.ok) {
        setMessage({
          ok: false,
          text: isEn
            ? "Could not subscribe. Please try again later."
            : "সাবস্ক্রাইব করা যায়নি। পরে আবার চেষ্টা করুন।",
        });
        return;
      }

      setMessage({
        ok: true,
        text: isEn
          ? "Notifications enabled! You'll get new alerts instantly."
          : "নোটিফিকেশন চালু হয়েছে! নতুন ঘোষণা সাথে সাথেই পাবেন।",
      });
      window.setTimeout(() => setVisible(false), 2200);
    } catch {
      setMessage({
        ok: false,
        text: isEn ? "Failed to enable notifications." : "চালু করতে সমস্যা হয়েছে।",
      });
    } finally {
      setBusy(false);
    }
  };

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 flex justify-center px-3 sm:top-4 lg:inset-x-auto lg:bottom-5 lg:left-6 lg:top-auto lg:justify-start lg:px-0 print:hidden">
      <div
        role="dialog"
        aria-label="নোটিফিকেশন সাবস্ক্রিপশন"
        className="pointer-events-auto animate-fade-up w-full max-w-md overflow-hidden rounded-2xl border border-emerald-300/30 bg-[linear-gradient(135deg,rgba(2,44,32,0.97)_0%,rgba(5,78,57,0.97)_100%)] text-white shadow-2xl shadow-emerald-950/45 ring-1 ring-white/15 backdrop-blur-md lg:w-[390px]"
      >
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-emerald-400 via-amber-300 to-[#E63946]"
        />

        <div className="flex items-start gap-3 p-3.5 sm:p-4">
          <div className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-300/18 text-amber-300 ring-1 ring-amber-300/30">
            {message?.ok ? (
              <CheckCircle2 className="h-4.5 w-4.5 text-emerald-300" />
            ) : (
              <>
                <Bell className="h-4.5 w-4.5" />
                {!message && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-300 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-300" />
                  </span>
                )}
              </>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-extrabold leading-snug text-white sm:text-[13px]">
                {message
                  ? message.text
                  : isEn
                    ? "Enable instant notice & news alerts?"
                    : "জরুরি ঘোষণা ও নতুন সংবাদের নোটিফিকেশন পাবেন?"}
              </p>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label={isEn ? "Close" : "বন্ধ করুন"}
                className="-mr-1 -mt-1 shrink-0 rounded-lg p-1 text-emerald-100/75 transition hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!message && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSubscribe()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-3.5 py-1.5 text-[11.5px] font-black text-[#032D21] shadow-sm transition hover:bg-amber-200 active:scale-95 disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {iosHint
                      ? isEn
                        ? "How to enable"
                        : "কীভাবে"
                      : isEn
                        ? "Yes, Allow"
                        : "হ্যাঁ, চালু করুন"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-[11.5px] font-bold text-emerald-50/90 transition hover:bg-white/20 active:scale-95"
                >
                  {isEn ? "Not now" : "না"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
