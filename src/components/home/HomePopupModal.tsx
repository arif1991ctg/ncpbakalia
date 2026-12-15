"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, Megaphone, X } from "lucide-react";
import type { HeroPopupConfig } from "@/types/database";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";

function isPopupRenderable(popup: HeroPopupConfig | null | undefined): popup is HeroPopupConfig {
  if (!popup || !popup.enabled) return false;
  if (popup.mode === "image") return Boolean(popup.image_url?.trim());
  if (popup.mode === "text") return Boolean(popup.title?.trim() || popup.body?.trim());
  return Boolean(popup.image_url?.trim() || popup.title?.trim() || popup.body?.trim());
}

export function HomePopupModal({
  popup,
}: {
  popup: HeroPopupConfig | null | undefined;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isPopupRenderable(popup) || typeof window === "undefined") return;

    const versionKey = `ncp_popup_seen_${popup.updated_at || "v1"}`;
    const todayStr = new Date().toISOString().slice(0, 10);

    try {
      if (popup.frequency === "once_per_session") {
        if (window.sessionStorage.getItem(versionKey) === "1") return;
      } else if (popup.frequency === "once_per_day") {
        if (window.localStorage.getItem(versionKey) === todayStr) return;
      }
    } catch {}

    const delayMs = Math.max(700, Math.min(10, popup.delay_seconds ?? 1) * 1000);
    const timer = window.setTimeout(() => {
      setOpen(true);
      try {
        if (popup.frequency === "once_per_session") {
          window.sessionStorage.setItem(versionKey, "1");
        } else if (popup.frequency === "once_per_day") {
          window.localStorage.setItem(versionKey, todayStr);
        }
      } catch {}
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [popup]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open || !isPopupRenderable(popup)) return null;

  const isExternal = /^https?:\/\//i.test(popup.cta_url || "");
  const hasCta = Boolean(popup.cta_label?.trim() && popup.cta_url?.trim());
  const hasImage = popup.mode !== "text" && Boolean(popup.image_url?.trim());
  const imgUrl = hasImage ? optimizeCloudinaryUrl(popup.image_url!, 800) : null;
  const badgeText =
    popup.badge_label?.trim() ||
    (popup.mode === "ad" ? "বিজ্ঞাপন" : "বিজ্ঞপ্তি");

  const closeModal = () => setOpen(false);

  const renderCta = () => {
    if (!hasCta) return null;
    const cls =
      "inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#006A4E] to-[#004D38] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition active:scale-[0.98] hover:brightness-110 sm:w-auto";
    if (isExternal) {
      return (
        <a
          href={popup.cta_url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={closeModal}
          className={cls}
        >
          <span>{popup.cta_label}</span>
          <ArrowRight className="h-4 w-4" />
        </a>
      );
    }
    return (
      <Link href={popup.cta_url} onClick={closeModal} className={cls}>
        <span>{popup.cta_label}</span>
        <ArrowRight className="h-4 w-4" />
      </Link>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={popup.title || badgeText}
      data-testid="home-popup-modal"
      onClick={closeModal}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/25 bg-white text-[#0D1B16] shadow-2xl sm:max-w-lg sm:rounded-3xl"
      >
        {/* Top Close Button */}
        <button
          type="button"
          onClick={closeModal}
          aria-label="পপআপ বন্ধ করুন"
          className="absolute right-2.5 top-2.5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/60 bg-black/60 text-white shadow-md transition active:scale-95 hover:bg-[#E63946]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Image-only Mode */}
        {popup.mode === "image" && imgUrl ? (
          <div className="overflow-y-auto">
            {popup.cta_url ? (
              isExternal ? (
                <a
                  href={popup.cta_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={closeModal}
                  className="block"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imgUrl}
                    alt={popup.title || badgeText}
                    className="max-h-[78dvh] w-full object-contain bg-[#02241a]"
                  />
                </a>
              ) : (
                <Link href={popup.cta_url} onClick={closeModal} className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imgUrl}
                    alt={popup.title || badgeText}
                    className="max-h-[78dvh] w-full object-contain bg-[#02241a]"
                  />
                </Link>
              )
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={imgUrl}
                alt={popup.title || badgeText}
                className="max-h-[78dvh] w-full object-contain bg-[#02241a]"
              />
            )}
            {hasCta && (
              <div className="flex justify-center border-t border-slate-100 bg-white p-3">
                {renderCta()}
              </div>
            )}
          </div>
        ) : (
          /* Text / Mixed / Ad Modes */
          <div className="flex min-h-0 flex-col overflow-y-auto">
            <div className="h-1.5 w-full shrink-0 bg-gradient-to-r from-[#006A4E] via-[#FBBF24] to-[#E63946]" />

            {imgUrl && (
              <div className="relative w-full shrink-0 overflow-hidden bg-[#02241a]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imgUrl}
                  alt={popup.title || badgeText}
                  className="max-h-[42dvh] w-full object-cover object-center"
                />
                <span
                  className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold shadow-sm ${
                    popup.mode === "ad"
                      ? "bg-amber-400 text-amber-950"
                      : "bg-[#E63946] text-white"
                  }`}
                >
                  {popup.mode === "ad" ? (
                    <Megaphone className="h-3 w-3" />
                  ) : (
                    <Bell className="h-3 w-3" />
                  )}
                  <span>{badgeText}</span>
                </span>
              </div>
            )}

            <div className="space-y-3 p-4 sm:p-6">
              {!imgUrl && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                    popup.mode === "ad"
                      ? "bg-amber-100 text-amber-900"
                      : "bg-[#E63946]/12 text-[#C81E2B]"
                  }`}
                >
                  {popup.mode === "ad" ? (
                    <Megaphone className="h-3.5 w-3.5" />
                  ) : (
                    <Bell className="h-3.5 w-3.5" />
                  )}
                  <span>{badgeText}</span>
                </span>
              )}

              {popup.title && (
                <h3 className="pr-4 text-lg font-extrabold leading-snug text-[#0D1B16] sm:text-xl">
                  {popup.title}
                </h3>
              )}

              {popup.body && (
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {popup.body}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 sm:text-sm"
                >
                  বন্ধ করুন
                </button>
                {renderCta()}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
