import React from "react";
import Image from "next/image";

interface NcpLogoProps {
  variant?: "dark" | "light";
  compact?: boolean;
  iconOnly?: boolean;
}

export function NcpLogo({
  variant = "dark",
  compact = false,
  iconOnly = false,
}: NcpLogoProps) {
  const titleColor = variant === "light" ? "text-white" : "text-[#004D38]";
  const subColor =
    variant === "light" ? "text-emerald-100/90" : "text-[#E63946]";
  const metaColor =
    variant === "light" ? "text-emerald-200/75" : "text-slate-600";
  const ringClass =
    variant === "light"
      ? "bg-white ring-2 ring-white/80"
      : "bg-white ring-2 ring-[#006A4E]/15";

  return (
    <div className="inline-flex min-w-0 max-w-full items-center gap-2.5 select-none sm:gap-3">
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full p-0.5 shadow-sm ${ringClass} ${
          compact ? "h-10 w-10 sm:h-11 sm:w-11" : "h-10 w-10 sm:h-12 sm:w-12"
        }`}
      >
        <Image
          src="/images/ncp-logo.png"
          alt="জাতীয় নাগরিক পার্টি (এনসিপি) লোগো"
          width={96}
          height={96}
          priority
          className="h-full w-full rounded-full object-contain"
        />
      </div>

      {!iconOnly && (
        <div className="min-w-0 leading-tight">
          <div
            className={`font-bold tracking-tight ${
              compact ? "text-sm sm:text-base" : "text-[13px] leading-snug sm:text-lg"
            } ${titleColor}`}
          >
            জাতীয় নাগরিক পার্টি (এনসিপি)
          </div>
          <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-semibold sm:text-[13px]">
            <span className={subColor}>বাকলিয়া থানা কমিটি</span>
            {!compact && (
              <span className={`hidden 2xl:inline font-medium ${metaColor}`}>
                • চট্টগ্রাম মহানগর
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
