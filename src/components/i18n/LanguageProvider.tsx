"use client";

import React, { useEffect, useSyncExternalStore } from "react";
import { toBengaliDigits } from "@/lib/utils/bengali";

export type SiteLang = "bn" | "en";

const STORAGE_KEY = "ncp_site_lang";
const LANG_EVENT = "ncp-lang-change";

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(LANG_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LANG_EVENT, callback);
  };
}

function getSnapshot(): SiteLang {
  if (typeof window === "undefined") return "bn";
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "bn";
  } catch {
    return "bn";
  }
}

function getServerSnapshot(): SiteLang {
  return "bn";
}

export function setSiteLanguage(next: SiteLang) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {}
  document.documentElement.lang = next;
  window.dispatchEvent(new Event(LANG_EVENT));
}

export function useSiteLanguage(): [SiteLang, (next: SiteLang) => void] {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    if (typeof document !== "undefined" && document.documentElement.lang !== lang) {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  return [lang, setSiteLanguage];
}

export function T({ bn, en }: { bn: string; en: string }) {
  const [lang] = useSiteLanguage();
  return <>{lang === "en" ? en : bn}</>;
}

export function LocalizedDigits({ value }: { value: number | string }) {
  const [lang] = useSiteLanguage();
  return <>{lang === "en" ? String(value) : toBengaliDigits(value)}</>;
}

export function LanguageSwitch({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [lang, setLang] = useSiteLanguage();

  return (
    <div
      role="group"
      aria-label="ভাষা নির্বাচন / Language selector"
      data-testid="language-switch"
      className={`inline-flex shrink-0 items-center rounded-full border border-white/35 bg-[#002E22]/70 p-0.5 shadow-inner ${
        compact ? "text-[10px]" : "text-[10px] sm:text-[11px]"
      }`}
    >
      <button
        type="button"
        onClick={() => setLang("bn")}
        aria-pressed={lang === "bn"}
        data-testid="lang-btn-bn"
        className={`cursor-pointer whitespace-nowrap rounded-full px-1.5 py-0.5 font-extrabold leading-tight transition sm:px-2 ${
          lang === "bn"
            ? "bg-white text-[#004D38] shadow-xs"
            : "text-emerald-100/90 hover:text-white"
        }`}
      >
        <span className="sm:hidden">বাং</span>
        <span className="hidden sm:inline">বাংলা</span>
      </button>
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        data-testid="lang-btn-en"
        className={`cursor-pointer whitespace-nowrap rounded-full px-1.5 py-0.5 font-extrabold leading-tight transition sm:px-2 ${
          lang === "en"
            ? "bg-amber-300 text-[#003325] shadow-xs"
            : "text-emerald-100/90 hover:text-white"
        }`}
      >
        EN
      </button>
    </div>
  );
}
