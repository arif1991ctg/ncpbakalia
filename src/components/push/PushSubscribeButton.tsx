"use client";

import React, { useEffect, useState } from "react";
import { Bell, BellOff, BellRing, Check, Loader2 } from "lucide-react";

type SubState = "idle" | "subscribed" | "denied" | "ios_hint" | "unsupported";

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

export function PushSubscribeButton({
  variant = "ticker",
}: {
  variant?: "ticker" | "footer";
}) {
  const [state, setState] = useState<SubState>("idle");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    let cancelled = false;
    const syncState = async () => {
      if (typeof window === "undefined") return;
      if (isIosSafariWithoutPwa()) {
        if (!cancelled) setState("ios_hint");
        return;
      }
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        if (!cancelled) setState("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        if (!cancelled) setState("denied");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = await reg?.pushManager.getSubscription();
        if (!cancelled && sub) setState("subscribed");
      } catch {
        // Ignore registration check errors
      }
    };

    void Promise.resolve().then(syncState);
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggle = async () => {
    if (busy) return;

    if (state === "ios_hint") {
      showToast("iPhone-এ নোটিফিকেশন পেতে Safari Share → Add to Home Screen করে অ্যাপ খুলুন।");
      return;
    }
    if (state === "unsupported") {
      showToast("এই ব্রাউজারে পুশ নোটিফিকেশন সাপোর্ট নেই — Chrome বা Edge ব্যবহার করুন।");
      return;
    }
    if (state === "denied") {
      showToast("ব্রাউজার সেটিংস থেকে Notification → Allow করে পুনরায় চেষ্টা করুন।");
      return;
    }

    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;

      if (state === "subscribed") {
        const existing = await reg.pushManager.getSubscription();
        if (existing) {
          await fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: existing.endpoint }),
          }).catch(() => {});
          await existing.unsubscribe().catch(() => {});
        }
        setState("idle");
        showToast("নোটিফিকেশন বন্ধ করা হয়েছে।");
        return;
      }

      const keyRes = await fetch("/api/push/public-key");
      const keyData = (await keyRes.json()) as { configured?: boolean; publicKey?: string | null };
      if (!keyData.configured || !keyData.publicKey) {
        showToast("নোটিফিকেশন সার্ভার এখনো কনফিগার করা হয়নি।");
        return;
      }

      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState(perm === "denied" ? "denied" : "idle");
        showToast(
          perm === "denied"
            ? "নোটিফিকেশন অনুমতি ব্লক করা হয়েছে।"
            : "নোটিফিকেশন অনুমতি দেওয়া হয়নি।"
        );
        return;
      }

      const existingSub = await reg.pushManager.getSubscription();
      const sub =
        existingSub ??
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
        showToast("নোটিফিকেশন চালু করা যায়নি। পরে আবার চেষ্টা করুন।");
        return;
      }

      setState("subscribed");
      showToast("নোটিফিকেশন চালু হয়েছে! নতুন ঘোষণা সাথে সাথেই পাবেন।");
    } catch {
      showToast("নোটিফিকেশন চালু করতে সমস্যা হয়েছে।");
    } finally {
      setBusy(false);
    }
  };

  if (variant === "ticker") {
    return (
      <div className="relative z-20 flex shrink-0">
        <button
          type="button"
          onClick={() => void handleToggle()}
          disabled={busy}
          aria-label={state === "subscribed" ? "নোটিফিকেশন চালু আছে" : "নোটিফিকেশন চালু করুন"}
          title={state === "subscribed" ? "নোটিফিকেশন চালু আছে (বন্ধ করতে ক্লিক)" : "নতুন ঘোষণার নোটিফিকেশন চালু করুন"}
          className={`flex items-center justify-center border-l border-white/10 px-2.5 transition ${
            state === "subscribed"
              ? "bg-emerald-500/25 text-amber-200 hover:bg-emerald-500/35"
              : state === "denied"
                ? "text-rose-200/70 hover:bg-white/10"
                : "text-emerald-100/90 hover:bg-white/10 hover:text-white"
          }`}
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : state === "subscribed" ? (
            <BellRing className="h-3.5 w-3.5" />
          ) : state === "denied" ? (
            <BellOff className="h-3.5 w-3.5" />
          ) : (
            <Bell className="h-3.5 w-3.5" />
          )}
        </button>

        {toast && (
          <div
            role="status"
            className="fixed bottom-16 left-1/2 z-[120] max-w-[92vw] -translate-x-1/2 rounded-xl border border-emerald-400/30 bg-[#033628] px-4 py-2.5 text-center text-xs font-bold text-white shadow-xl sm:bottom-6"
          >
            {toast}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative inline-flex">
      <button
        type="button"
        onClick={() => void handleToggle()}
        disabled={busy}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
          state === "subscribed"
            ? "border-emerald-300/45 bg-emerald-500/25 text-emerald-100 hover:bg-emerald-500/35"
            : "border-white/25 bg-white/10 text-white hover:bg-white/20"
        }`}
      >
        {busy ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : state === "subscribed" ? (
          <Check className="h-3 w-3 text-emerald-300" />
        ) : (
          <Bell className="h-3 w-3 text-amber-300" />
        )}
        <span>{state === "subscribed" ? "নোটিফিকেশন চালু" : "নোটিফিকেশন"}</span>
      </button>

      {toast && (
        <div
          role="status"
          className="fixed bottom-16 left-1/2 z-[120] max-w-[92vw] -translate-x-1/2 rounded-xl border border-emerald-400/30 bg-[#033628] px-4 py-2.5 text-center text-xs font-bold text-white shadow-xl sm:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
