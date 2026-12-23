"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import type { TickerMessage } from "@/types/database";

export function TickerBarClient({
  messages,
  isConfigured,
}: {
  messages: TickerMessage[];
  isConfigured: boolean;
}) {
  // Repeat items enough so each half of the seamless marquee fills wide screens
  const { halfTrackItems, durationSec } = useMemo(() => {
    if (messages.length === 0) {
      return { halfTrackItems: [] as TickerMessage[], durationSec: 65 };
    }
    const baseChars = messages.reduce(
      (sum, m) => sum + (m.text?.length ?? 0) + (m.tag?.length ?? 0) + 12,
      0
    );
    const repeatCount =
      baseChars < 60 ? 6 : baseChars < 120 ? 3 : baseChars < 220 ? 2 : 1;
    const repeated: TickerMessage[] = [];
    for (let i = 0; i < repeatCount; i++) {
      repeated.push(...messages);
    }
    // Comfortable Bengali reading speed regardless of text length (~360ms per char)
    const totalChars = repeated.reduce(
      (sum, m) => sum + (m.text?.length ?? 0) + (m.tag?.length ?? 0) + 12,
      0
    );
    const seconds = Math.max(48, Math.min(240, Math.round(totalChars * 0.36)));
    return { halfTrackItems: repeated, durationSec: seconds };
  }, [messages]);

  if (!isConfigured || messages.length === 0) {
    return null;
  }

  const renderTrackGroup = (prefix: "a" | "b") => (
    <div
      aria-hidden={prefix === "b" ? true : undefined}
      className="flex shrink-0 items-center gap-7 pr-7 sm:gap-9 sm:pr-9"
    >
      {halfTrackItems.map((item, idx) => {
        const inner = (
          <span className="inline-flex items-center gap-2 whitespace-nowrap text-[13px] font-medium tracking-[0.01em] text-emerald-50 sm:text-sm">
            {item.tag && (
              <span className="rounded-full border border-amber-300/30 bg-amber-300/15 px-2 py-0.5 text-[10px] font-bold leading-none text-amber-200">
                {item.tag}
              </span>
            )}
            <span className="transition hover:text-white">{item.text}</span>
            <span
              aria-hidden="true"
              className="ml-2 h-1.5 w-1.5 shrink-0 rotate-45 bg-[#E63946]"
            />
          </span>
        );

        return item.link_url ? (
          <Link
            key={`${prefix}-${item.id}-${idx}`}
            href={item.link_url}
            prefetch={false}
            tabIndex={prefix === "b" ? -1 : undefined}
            className="focus:outline-hidden focus-visible:underline"
          >
            {inner}
          </Link>
        ) : (
          <div key={`${prefix}-${item.id}-${idx}`}>{inner}</div>
        );
      })}
    </div>
  );

  return (
    <div
      role="region"
      aria-label="চলমান ঘোষণা"
      className="ticker-wrapper relative w-full overflow-hidden border-b border-emerald-950/60 bg-gradient-to-r from-[#003325] via-[#004D38] to-[#003B2A] py-1.5 text-white shadow-xs sm:py-2 print:hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-5 bg-gradient-to-r from-[#003325] to-transparent sm:w-8"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[#003B2A] to-transparent sm:w-9"
      />
      <div
        className="ticker-track-rtl"
        style={{ animationDuration: `${durationSec}s` }}
      >
        {renderTrackGroup("a")}
        {renderTrackGroup("b")}
      </div>
    </div>
  );
}
