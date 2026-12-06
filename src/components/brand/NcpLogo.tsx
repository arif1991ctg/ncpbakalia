import React from "react";

interface NcpLogoProps {
  variant?: "dark" | "light";
  compact?: boolean;
}

export function NcpLogo({ variant = "dark", compact = false }: NcpLogoProps) {
  const titleColor = variant === "light" ? "text-white" : "text-[#004D38]";
  const subColor =
    variant === "light" ? "text-emerald-100/90" : "text-[#E63946]";
  const metaColor =
    variant === "light" ? "text-emerald-200/75" : "text-slate-600";

  return (
    <div className="inline-flex items-center gap-3 select-none">
      {/* Official-style Civic Crest SVG combining Bangladesh Green (#006A4E), Red (#E63946), and White */}
      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#006A4E] shadow-sm ring-2 ring-[#006A4E]/15">
        <svg
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
          className="h-8 w-8"
        >
          {/* Outer civic shield ring */}
          <circle
            cx="24"
            cy="24"
            r="20"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeOpacity="0.92"
          />
          {/* Rising crimson disc */}
          <circle cx="24" cy="22" r="9.5" fill="#E63946" />
          {/* Civic petals / unity rays */}
          <path
            d="M24 9L26.2 15.2H21.8L24 9Z"
            fill="#FFFFFF"
          />
          <path
            d="M12.5 29.5C15.8 33.2 19.7 35 24 35C28.3 35 32.2 33.2 35.5 29.5"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M17 26.5C19.2 28.8 21.5 30 24 30C26.5 30 28.8 28.8 31 26.5"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeOpacity="0.9"
          />
        </svg>
        <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#E63946]" />
      </div>

      <div className="leading-tight">
        <div
          className={`font-bold tracking-tight ${
            compact ? "text-base" : "text-base sm:text-lg"
          } ${titleColor}`}
        >
          জাতীয় নাগরিক পার্টি (এনসিপি)
        </div>
        <div className="flex flex-wrap items-center gap-x-2 text-xs sm:text-[13px] font-semibold">
          <span className={subColor}>বাকলিয়া থানা কমিটি</span>
          {!compact && (
            <span className={`hidden 2xl:inline font-medium ${metaColor}`}>
              • চট্টগ্রাম মহানগর
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
