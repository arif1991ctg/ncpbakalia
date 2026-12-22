"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Megaphone, Pause, Play } from "lucide-react";
import { PushSubscribeButton } from "@/components/push/PushSubscribeButton";
import type { TickerMessage } from "@/types/database";

export function TickerBarClient({
  messages,
  isConfigured,
}: {
  messages: TickerMessage[];
  isConfigured: boolean;
}) {
  const [paused, setPaused] = useState(false);

  // Repeat items enough so each half of the seamless marquee fills wide screens
  const { halfTrackItems, durationSec } = useMemo(() => {
    if (messages.length === 0) {
      return { halfTrackItems: [] as TickerMessage[], durationSec: 65 };
    }
    const baseChars = messages.reduce((sum, m) => sum + (m.text?.length ?? 0) + (m.tag?.length ?? 0) + 12, 0);
    const repeatCount = baseChars < 80 ? 4 : baseChars < 160 ? 2 : 1;
    const repeated: TickerMessage[] = [];
    for (let i = 0; i < repeatCount; i++) {
      repeated.push(...messages);
    }
    // Comfortable Bengali reading speed regardless of text length (~350ms per char)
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

  const renderTrackGroup = (prefix: string) => (
    <div className="flex shrink-0 items-center gap-7 pr-7 sm:gap-9 sm:pr-9">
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
      data-paused={paused ? "true" : "false"}
      className="ticker-wrapper relative max-w-full overflow-hidden border-b border-emerald-950/60 bg-gradient-to-r from-[#003325] via-[#004D38] to-[#003B2A] text-white shadow-xs print:hidden"
    >
      <div className="mx-auto flex min-w-0 max-w-7xl items-stretch">
        {/* Compact Smart Label Badge */}
        <div className="z-10 flex shrink-0 items-center gap-1.5 bg-gradient-to-r from-[#B91C1C] to-[#DC2626] pl-2.5 pr-3 py-1.5 text-[11px] font-extrabold tracking-wide text-white shadow-sm sm:gap-1.5 sm:pl-3.5 sm:pr-4 sm:text-xs">
          <span className="relative flex h-1.5 w-1.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
          </span>
          <Megaphone className="h-3.5 w-3.5 shrink-0" />
          <span>ঘোষণা</span>
        </div>

        {/* Continuous RIGHT-TO-LEFT Scrolling Track with smooth edge fades */}
        <div className="relative min-w-0 flex-1 overflow-hidden py-1.5 sm:py-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-5 bg-gradient-to-r from-[#003325] to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[#003B2A] to-transparent"
          />
          <div
            className="ticker-track-rtl"
            style={{ animationDuration: `${durationSec}s` }}
          >
            {renderTrackGroup("a")}
            {renderTrackGroup("b")}
          </div>
        </div>

        {/* Subtle Mobile-Friendly Pause/Play & Push Bell */}
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "ঘোষণা চালু করুন" : "ঘোষণা থামিয়ে পড়ুন"}
          title={paused ? "চালু করুন" : "থামিয়ে পড়ুন"}
          className="z-10 flex shrink-0 items-center justify-center border-l border-white/10 px-2.5 text-emerald-100/85 transition hover:bg-white/10 hover:text-white"
        >
          {paused ? (
            <Play className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Pause className="h-3.5 w-3.5" />
          )}
        </button>
        <PushSubscribeButton variant="ticker" />
      </div>
    </div>
  );
}
