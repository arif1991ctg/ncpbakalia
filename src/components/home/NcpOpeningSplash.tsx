"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Sparkles } from "lucide-react";

declare global {
  interface Window {
    __ncpIntroPlayedInSession?: boolean;
  }
}

const SPARKLE_POSITIONS = [
  { top: "14%", left: "16%", delay: "0s", size: "h-4 w-4" },
  { top: "20%", right: "18%", delay: "0.35s", size: "h-3.5 w-3.5" },
  { bottom: "26%", left: "12%", delay: "0.7s", size: "h-3 w-3" },
  { bottom: "20%", right: "14%", delay: "0.2s", size: "h-4 w-4" },
  { top: "48%", left: "7%", delay: "0.55s", size: "h-2.5 w-2.5" },
  { top: "44%", right: "8%", delay: "0.9s", size: "h-3 w-3" },
];

/**
 * Full-screen glittering "NCP" opening sequence displayed briefly on fresh
 * website open / hard refresh, then dismissed smoothly without blocking links.
 */
export function NcpOpeningSplash() {
  const [phase, setPhase] = useState<"idle" | "visible" | "fading" | "done">("idle");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.__ncpIntroPlayedInSession) {
      return;
    }

    window.__ncpIntroPlayedInSession = true;
    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

    const rafId = window.requestAnimationFrame(() => {
      setPhase("visible");
    });

    const fadeTimer = window.setTimeout(
      () => setPhase("fading"),
      prefersReducedMotion ? 180 : 450
    );
    const doneTimer = window.setTimeout(
      () => setPhase("done"),
      prefersReducedMotion ? 320 : 720
    );

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "idle" || phase === "done") {
    return null;
  }

  return (
    <div
      role="status"
      aria-label="জাতীয় নাগরিক পার্টি (এনসিপি) বাকলিয়া থানা"
      data-testid="ncp-opening-splash"
      onClick={() => setPhase("fading")}
      className={`fixed inset-0 z-[70] flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#021b14]/95 via-[#033a2b]/95 to-[#011710]/95 px-4 backdrop-blur-xs transition-all duration-300 ${
        phase === "fading"
          ? "pointer-events-none scale-105 opacity-0"
          : "opacity-100"
      }`}
    >
      {/* Ambient emerald & crimson aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-emerald-400/20 blur-3xl sm:h-[26rem] sm:w-[26rem]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-[#E63946]/20 blur-3xl"
      />

      {/* Twinkling star particles */}
      {SPARKLE_POSITIONS.map((dot, idx) => (
        <Sparkles
          key={idx}
          aria-hidden="true"
          style={{
            top: dot.top,
            left: dot.left,
            right: dot.right,
            bottom: dot.bottom,
            animationDelay: dot.delay,
          }}
          className={`ncp-sparkle-dot pointer-events-none absolute ${dot.size} text-amber-200 drop-shadow-[0_0_8px_rgba(253,230,138,0.85)]`}
        />
      ))}

      <div className="relative flex max-w-md flex-col items-center text-center">
        {/* Emblem ring */}
        <div className="relative mb-5 flex h-24 w-24 items-center justify-center rounded-full border border-emerald-200/40 bg-white/10 p-2 shadow-[0_0_45px_rgba(16,185,129,0.45)] backdrop-blur-md sm:h-28 sm:w-28">
          <div className="relative h-full w-full overflow-hidden rounded-full bg-white p-1">
            <Image
              src="/images/ncp-logo.png"
              alt="এনসিপি লোগো"
              fill
              sizes="112px"
              priority
              className="object-contain p-0.5"
            />
          </div>
          <span
            aria-hidden="true"
            className="absolute -inset-1.5 animate-ping rounded-full border border-emerald-300/30"
          />
        </div>

        {/* Sparkling holographic NCP wordmark */}
        <div className="relative inline-flex items-center gap-2">
          <Sparkles className="ncp-sparkle-dot h-5 w-5 text-amber-300 sm:h-6 sm:w-6" />
          <span className="ncp-shimmer-text select-none text-5xl font-black tracking-[0.26em] sm:text-7xl">
            NCP
          </span>
          <Sparkles
            style={{ animationDelay: "0.45s" }}
            className="ncp-sparkle-dot h-5 w-5 text-amber-300 sm:h-6 sm:w-6"
          />
        </div>

        <p className="mt-3 text-base font-extrabold tracking-wide text-white sm:text-xl">
          জাতীয় নাগরিক পার্টি (এনসিপি)
        </p>
        <p className="mt-1 text-xs font-medium text-emerald-200/90 sm:text-sm">
          বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর
        </p>

        {/* Subtle progress shimmer bar */}
        <div className="mt-6 h-1 w-40 overflow-hidden rounded-full bg-white/15">
          <div className="h-full w-full origin-left animate-[ncp-shimmer-sweep_1.4s_linear_infinite] bg-gradient-to-r from-emerald-400 via-amber-200 to-[#E63946]" />
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPhase("fading");
          }}
          className="mt-5 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[11px] font-semibold text-white/90 transition hover:bg-white/20"
        >
          প্রবেশ করুন →
        </button>
      </div>
    </div>
  );
}
