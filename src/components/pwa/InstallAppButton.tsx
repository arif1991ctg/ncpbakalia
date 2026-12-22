"use client";

import React, { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const APK_URL = (process.env.NEXT_PUBLIC_APK_DOWNLOAD_URL ?? "").trim();

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

function isIosDevice(): boolean {
  if (typeof window === "undefined") return false;
  return /iphone|ipad|ipod/.test(navigator.userAgent.toLowerCase());
}

export function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4500);
  };

  useEffect(() => {
    let cancelled = false;
    const sync = () => {
      if (cancelled) return;
      setInstalled(isStandaloneMode());
      setIsIos(isIosDevice());
    };
    void Promise.resolve().then(sync);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      if (!cancelled) setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      if (!cancelled) {
        setInstalled(true);
        setDeferredPrompt(null);
      }
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      cancelled = true;
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  if (installed) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice.catch(() => ({
        outcome: "dismissed" as const,
      }));
      if (choice.outcome === "accepted") {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }

    if (APK_URL && /^https?:\/\//i.test(APK_URL) && !isIos) {
      window.open(APK_URL, "_blank", "noopener,noreferrer");
      return;
    }

    if (isIos) {
      showToast(
        "iPhone-এ অ্যাপ হিসেবে রাখতে Safari-এর Share বাটনে ট্যাপ করে 'Add to Home Screen' নির্বাচন করুন।"
      );
      return;
    }

    showToast(
      "ব্রাউজার মেনু (⋮) থেকে 'Install app' বা 'Add to Home screen' নির্বাচন করে অ্যাপটি ইনস্টল করুন।"
    );
  };

  return (
    <div className="relative inline-flex">
      <button
        type="button"
        onClick={() => void handleInstall()}
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-amber-100 transition hover:bg-amber-400/25"
      >
        {APK_URL && !isIos && !deferredPrompt ? (
          <Download className="h-3 w-3 text-amber-300" />
        ) : (
          <Smartphone className="h-3 w-3 text-amber-300" />
        )}
        <span>অ্যাপ ইনস্টল</span>
      </button>

      {toast && (
        <div
          role="status"
          className="fixed bottom-16 left-1/2 z-[120] max-w-[92vw] -translate-x-1/2 rounded-xl border border-amber-300/40 bg-[#033628] px-4 py-2.5 text-center text-xs font-bold text-white shadow-xl sm:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
