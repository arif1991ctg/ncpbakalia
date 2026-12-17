"use client";

import React from "react";
import Image from "next/image";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

interface NcpLogoProps {
  variant?: "dark" | "light";
  compact?: boolean;
  iconOnly?: boolean;
  vibrant?: boolean;
  translate?: boolean;
  priority?: boolean;
}

export function NcpLogo({
  variant = "dark",
  compact = false,
  iconOnly = false,
  vibrant = false,
  translate = false,
  priority = false,
}: NcpLogoProps) {
  const [lang] = useSiteLanguage();
  const isEn = translate && lang === "en";
  const titleColor = variant === "light" ? "text-white" : "text-[#004D38]";
  const subColor =
    variant === "light"
      ? vibrant
        ? "text-amber-200 drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]"
        : "text-emerald-100/90"
      : "text-[#E63946]";
  const metaColor =
    variant === "light" ? "text-emerald-200/75" : "text-slate-600";
  const ringClass =
    variant === "light"
      ? vibrant
        ? "bg-white ring-2 ring-amber-300/90 shadow-md shadow-black/25"
        : "bg-white ring-2 ring-white/80"
      : "bg-white ring-2 ring-[#006A4E]/15";

  return (
    <div className="inline-flex min-w-0 max-w-full items-center gap-2 select-none sm:gap-2.5">
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full p-0.5 shadow-sm ${ringClass} ${
          compact
            ? "h-8 w-8 min-[380px]:h-9 min-[380px]:w-9 sm:h-10 sm:w-10"
            : "h-10 w-10 sm:h-12 sm:w-12"
        }`}
      >
        <Image
          src="/images/ncp-logo.png"
          alt={
            isEn
              ? "National Citizen Party (NCP) Logo"
              : "জাতীয় নাগরিক পার্টি (এনসিপি) লোগো"
          }
          width={64}
          height={64}
          priority={priority}
          className="h-full w-full rounded-full object-contain"
        />
      </div>

      {!iconOnly && (
        <div className="min-w-0 leading-tight">
          <div
            className={`font-bold tracking-tight ${
              compact
                ? "truncate text-[12px] min-[380px]:text-[13px] sm:text-[15px] xl:text-[14.5px] 2xl:text-base"
                : "text-[13px] leading-snug sm:text-lg"
            } ${titleColor}`}
          >
            {isEn
              ? "National Citizen Party (NCP)"
              : "জাতীয় নাগরিক পার্টি (এনসিপি)"}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 text-[10px] font-semibold min-[380px]:text-[11px] sm:text-[12.5px]">
            <span className={`truncate ${subColor}`}>
              {isEn ? "Bakalia Thana Committee" : "বাকলিয়া থানা কমিটি"}
            </span>
            {!compact && (
              <span className={`hidden 2xl:inline font-medium ${metaColor}`}>
                {isEn ? "• Chattogram Metropolitan" : "• চট্টগ্রাম মহানগর"}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
