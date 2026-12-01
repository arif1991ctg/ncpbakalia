"use client";

import React, { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";

export function ShareButtons({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          url: window.location.href,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopy();
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBE7E1] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#006A4E] hover:text-[#006A4E]"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-[#006A4E]" />
            <span>লিঙ্ক কপি হয়েছে</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            <span>লিঙ্ক কপি করুন</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={handleShare}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#006A4E] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#004D38]"
      >
        <Share2 className="h-3.5 w-3.5" />
        <span>শেয়ার করুন</span>
      </button>
    </div>
  );
}
