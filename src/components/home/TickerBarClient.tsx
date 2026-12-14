"use client";

import React from "react";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import type { TickerMessage } from "@/types/database";

export function TickerBarClient({
  messages,
  isConfigured,
}: {
  messages: TickerMessage[];
  isConfigured: boolean;
}) {
  if (!isConfigured) {
    return (
      <div className="border-b border-[#004D38] bg-[#004D38] text-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 text-xs sm:px-6 lg:px-8">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#E63946] px-2.5 py-0.5 font-bold uppercase tracking-wide text-white">
            <Megaphone className="h-3.5 w-3.5" />
            ঘোষণা
          </span>
          <p className="truncate text-emerald-100">
            ডাটাবেস কনফিগার করার পর এডমিন প্যানেল থেকে চলমান ঘোষণা বার্তা প্রদর্শিত হবে।
          </p>
        </div>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="border-b border-[#004D38] bg-[#004D38] text-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 text-xs sm:px-6 lg:px-8">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#E63946] px-2.5 py-0.5 font-bold text-white">
            <Megaphone className="h-3.5 w-3.5" />
            ঘোষণা
          </span>
          <p className="truncate text-emerald-100">
            এই মুহূর্তে কোনো সক্রিয় ঘোষণা বার্তা প্রকাশিত হয়নি।
          </p>
        </div>
      </div>
    );
  }

  // Ensure each half of the seamless marquee track is wide enough on large monitors
  const repeatCount = messages.length < 3 ? 4 : messages.length < 5 ? 2 : 1;
  const halfTrackItems: TickerMessage[] = [];
  for (let i = 0; i < repeatCount; i++) {
    halfTrackItems.push(...messages);
  }

  const renderTrackGroup = (prefix: string) => (
    <div className="flex shrink-0 items-center gap-8 pr-8">
      {halfTrackItems.map((item, idx) => {
        const inner = (
          <span className="inline-flex items-center gap-2.5 whitespace-nowrap text-xs font-medium text-white sm:text-sm">
            <span className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-bold text-emerald-100">
              {item.tag || "আপডেট"}
            </span>
            <span className="transition hover:text-emerald-200">{item.text}</span>
            <span
              aria-hidden="true"
              className="ml-3 h-1.5 w-1.5 rounded-full bg-[#E63946]"
            />
          </span>
        );

        return item.link_url ? (
          <Link
            key={`${prefix}-${item.id}-${idx}`}
            href={item.link_url}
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
      aria-label="চলমান ঘোষণা ও সাংগঠনিক আপডেট"
      className="ticker-wrapper relative max-w-full overflow-hidden border-b border-[#004D38] bg-[#004D38] text-white"
    >
      <div className="mx-auto flex min-w-0 max-w-7xl items-center">
        {/* Left Fixed Badge */}
        <div className="z-10 flex shrink-0 items-center gap-1.5 border-r border-white/15 bg-[#E63946] px-2.5 py-2 text-[11px] font-bold tracking-wide text-white shadow-sm sm:gap-2 sm:px-4 sm:text-sm">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
          </span>
          <Megaphone className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span>জরুরি ঘোষণা</span>
        </div>

        {/* Continuous LEFT-TO-RIGHT Scrolling Track (Pause on hover) */}
        <div className="relative min-w-0 flex-1 overflow-hidden py-2">
          <div className="ticker-track-ltr">
            {renderTrackGroup("a")}
            {renderTrackGroup("b")}
          </div>
        </div>
      </div>
    </div>
  );
}
