"use client";

import React from "react";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";

/**
 * Circular user avatar displaying the user's round profile photo when set,
 * or a crisp emerald monogram circle fallback when no image URL is configured.
 */
export function UserAvatar({
  src,
  name,
  size = "md",
  showOnlineDot = false,
  className = "",
}: {
  src?: string | null;
  name?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  showOnlineDot?: boolean;
  className?: string;
}) {
  const cleanSrc = src?.trim() || "";
  const label = (name || "U").trim();
  const initial = Array.from(label)[0]?.toUpperCase() || "U";

  const sizeClass =
    size === "sm"
      ? "h-8 w-8 text-xs"
      : size === "lg"
        ? "h-12 w-12 text-base"
        : size === "xl"
          ? "h-16 w-16 text-xl"
          : "h-9 w-9 sm:h-10 sm:w-10 text-sm";

  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      {cleanSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={optimizeCloudinaryUrl(cleanSrc, 160)}
          alt={label}
          className={`${sizeClass} rounded-full border border-[#006A4E]/25 bg-emerald-50 object-cover object-top shadow-xs`}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`${sizeClass} flex items-center justify-center rounded-full border border-[#006A4E]/30 bg-gradient-to-br from-[#006A4E] to-[#004D38] font-bold text-white shadow-xs`}
        >
          {initial}
        </span>
      )}
      {showOnlineDot && (
        <span
          aria-hidden="true"
          className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
        />
      )}
    </span>
  );
}
