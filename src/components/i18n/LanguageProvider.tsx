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
  surface = "dark",
}: {
  compact?: boolean;
  surface?: "dark" | "light" | "responsive";
}) {
  const [lang, setLang] = useSiteLanguage();

  const containerCls =
    surface === "light"
      ? "border-[#CBE0D6] bg-[#EDF5F1]"
      : surface === "responsive"
        ? "border-white/35 bg-[#002E22]/70 lg:border-[#CBE0D6] lg:bg-[#EDF5F1]"
        : "border-white/35 bg-[#002E22]/70";

  const bnBtnCls =
    lang === "bn"
      ? surface === "light"
        ? "bg-[#004D38] text-white shadow-xs"
        : surface === "responsive"
          ? "bg-white text-[#004D38] shadow-xs lg:bg-[#004D38] lg:text-white"
          : "bg-white text-[#004D38] shadow-xs"
      : surface === "light"
        ? "text-[#004D38]/80 hover:text-[#004D38]"
        : surface === "responsive"
          ? "text-emerald-100/90 hover:text-white lg:text-[#004D38]/80 lg:hover:text-[#004D38]"
          : "text-emerald-100/90 hover:text-white";

  const enBtnCls =
    lang === "en"
      ? surface === "light"
        ? "bg-[#006A4E] text-white shadow-xs"
        : surface === "responsive"
          ? "bg-amber-300 text-[#003325] shadow-xs lg:bg-[#006A4E] lg:text-white"
          : "bg-amber-300 text-[#003325] shadow-xs"
      : surface === "light"
        ? "text-[#004D38]/80 hover:text-[#004D38]"
        : surface === "responsive"
          ? "text-emerald-100/90 hover:text-white lg:text-[#004D38]/80 lg:hover:text-[#004D38]"
          : "text-emerald-100/90 hover:text-white";

  return (
    <div
      role="group"
      aria-label="ভাষা নির্বাচন / Language selector"
      data-testid="language-switch"
      className={`inline-flex shrink-0 items-center rounded-full border p-0.5 shadow-inner ${containerCls} ${
        compact ? "text-[10px]" : "text-[10px] sm:text-[11px]"
      }`}
    >
      <button
        type="button"
        onClick={() => setLang("bn")}
        aria-pressed={lang === "bn"}
        data-testid="lang-btn-bn"
        className={`cursor-pointer whitespace-nowrap rounded-full px-1.5 py-0.5 font-extrabold leading-tight transition sm:px-2 ${bnBtnCls}`}
      >
        <span className="sm:hidden">বাং</span>
        <span className="hidden sm:inline">বাংলা</span>
      </button>
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        data-testid="lang-btn-en"
        className={`cursor-pointer whitespace-nowrap rounded-full px-1.5 py-0.5 font-extrabold leading-tight transition sm:px-2 ${enBtnCls}`}
      >
        EN
      </button>
    </div>
  );
}
