"use client";

import React, { useEffect, useState } from "react";
import { Bell, CheckCircle2, Loader2, X } from "lucide-react";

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
  const [visible, setVisible] = useState(false);
  const [iosHint, setIosHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let showTimer: number | undefined;

    const checkEligibility = async () => {
      if (typeof window === "undefined") return;
      if (wasRecentlyDismissed()) return;

      if (isIosSafariWithoutPwa()) {
        if (!cancelled) {
          setIosHint(true);
          showTimer = window.setTimeout(() => {
            if (!cancelled) setVisible(true);
          }, 2500);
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
        }, 2000);
      }
    };

    void Promise.resolve().then(checkEligibility);
    return () => {
      cancelled = true;
      if (showTimer !== undefined) window.clearTimeout(showTimer);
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

  const handleSubscribe = async () => {
    if (busy) return;
    setMessage(null);

    if (iosHint) {
      setMessage({
        ok: true,
        text: "Safari-এর Share বাটনে ট্যাপ করে 'Add to Home Screen' করুন, তারপর অ্যাপ থেকে বেল আইকনে ক্লিক করুন।",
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
          text: "নোটিফিকেশন সার্ভার এখনো কনফিগার হয়নি।",
        });
        return;
      }

      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setMessage({
          ok: false,
          text:
            perm === "denied"
              ? "নোটিফিকেশন ব্লক করা হয়েছে। ব্রাউজার সেটিংস থেকে Allow করুন।"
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
          text: "সাবস্ক্রাইব করা যায়নি। পরে আবার চেষ্টা করুন।",
        });
        return;
      }

      setMessage({
        ok: true,
        text: "নোটিফিকেশন চালু হয়েছে! নতুন ঘোষণা সাথে সাথেই পাবেন।",
      });
      window.setTimeout(() => setVisible(false), 2200);
    } catch {
      setMessage({
        ok: false,
        text: "চালু করতে সমস্যা হয়েছে।",
      });
    } finally {
      setBusy(false);
    }
  };

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="নোটিফিকেশন সাবস্ক্রিপশন"
      className="fixed bottom-4 left-3 right-16 z-40 max-w-sm rounded-2xl border border-emerald-700/20 bg-white/98 p-3 shadow-2xl shadow-emerald-950/20 backdrop-blur-sm sm:bottom-6 sm:left-6 sm:right-auto sm:p-3.5 print:hidden"
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#004D38] text-amber-300 shadow-xs">
          {message?.ok ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-300" />
          ) : (
            <Bell className="h-4.5 w-4.5" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-extrabold leading-snug text-[#0D1B16] sm:text-[13px]">
              {message
                ? message.text
                : "জরুরি ঘোষণা ও সংবাদ সরাসরি ফোনে পেতে চান?"}
            </p>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="বন্ধ করুন"
              className="shrink-0 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {!message && (
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSubscribe()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#006A4E] px-3 py-1.5 text-[11px] font-extrabold text-white shadow-xs transition hover:bg-[#004D38] disabled:opacity-60"
              >
                {busy && <Loader2 className="h-3 w-3 animate-spin" />}
                <span>{iosHint ? "কীভাবে চালু করবেন" : "নোটিফিকেশন চালু করুন"}</span>
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="rounded-lg px-2 py-1.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100"
              >
                পরে
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
