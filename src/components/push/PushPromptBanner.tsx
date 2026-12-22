"use client";

import React, { useEffect, useState } from "react";
import { Bell, CheckCircle2, Loader2 } from "lucide-react";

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

    const checkEligibility = async () => {
      if (typeof window === "undefined") return;
      if (wasRecentlyDismissed()) return;

      if (isIosSafariWithoutPwa()) {
        if (!cancelled) {
          setIosHint(true);
          setVisible(true);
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
        setVisible(true);
      }
    };

    void Promise.resolve().then(checkEligibility);
    return () => {
      cancelled = true;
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
      className="border-b border-emerald-400/25 bg-gradient-to-r from-[#002E21] via-[#004D38] to-[#003A2A] text-white print:hidden"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-300/20 text-amber-300">
            {message?.ok ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <Bell className="h-3.5 w-3.5" />
            )}
          </span>
          <p className="text-[11px] font-bold leading-snug text-white sm:text-xs">
            {message ? (
              message.text
            ) : (
              <>
                <span className="sm:hidden">ঘোষণার নোটিফিকেশন চালু করবেন?</span>
                <span className="hidden sm:inline">
                  জরুরি ঘোষণা ও নতুন সংবাদ সরাসরি ফোনে/ব্রাউজারে পেতে চান?
                </span>
              </>
            )}
          </p>
        </div>

        {!message && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSubscribe()}
              className="inline-flex items-center gap-1 rounded-full bg-amber-300 px-3 py-1 text-[11px] font-extrabold text-[#042A1E] shadow-xs transition hover:bg-amber-200 disabled:opacity-60"
            >
              {busy && <Loader2 className="h-3 w-3 animate-spin" />}
              <span>{iosHint ? "কীভাবে" : "হ্যাঁ, চালু করুন"}</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/90 transition hover:bg-white/20"
            >
              না
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
