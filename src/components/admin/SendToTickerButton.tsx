"use client";

import React, { useMemo, useState, useTransition } from "react";
import { Check, Loader2, Radio } from "lucide-react";
import { toggleHeadlineInTickerAction } from "@/app/actions/admin";
import { normalizeTickerLink } from "@/lib/utils/ticker";

/** Tracks active ticker URLs with instant local feedback synchronized to server props. */
export function useActiveTickerUrls(serverUrls: string[]) {
  const serverSig = useMemo(() => [...serverUrls].sort().join("|"), [serverUrls]);
  const [overrides, setOverrides] = useState<
    Record<string, { sig: string; active: boolean }>
  >({});

  const serverSet = useMemo(() => {
    const next = new Set<string>();
    for (const u of serverUrls) {
      const norm = normalizeTickerLink(u);
      if (norm) next.add(norm);
    }
    return next;
  }, [serverUrls]);

  const isUrlInTicker = (url: string): boolean => {
    const norm = normalizeTickerLink(url);
    if (!norm) return false;
    const entry = overrides[norm];
    if (entry && entry.sig === serverSig) return entry.active;
    return serverSet.has(norm);
  };

  const applyTickerOverride = (url: string, active: boolean) => {
    const norm = normalizeTickerLink(url);
    if (!norm) return;
    setOverrides((prev) => ({ ...prev, [norm]: { sig: serverSig, active } }));
  };

  return { isUrlInTicker, applyTickerOverride };
}

export function SendToTickerButton({
  title,
  tag,
  linkUrl,
  isPublished,
  isActiveInTicker,
  onFeedback,
  onToggled,
  compact = false,
}: {
  title: string;
  tag: string;
  linkUrl: string;
  isPublished: boolean;
  isActiveInTicker: boolean;
  onFeedback: (res: { ok: boolean; msg: string }) => void;
  onToggled: (url: string, nowActive: boolean) => void;
  compact?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const padClass = compact ? "px-2.5 py-1.5" : "px-3 py-1.5";

  const handleClick = () => {
    if (!isPublished) {
      onFeedback({
        ok: false,
        msg: "প্রথমে কন্টেন্টটি প্রকাশ করুন, তারপর ঘোষণা স্লাইডারে পাঠাতে পারবেন।",
      });
      return;
    }

    startTransition(async () => {
      const res = await toggleHeadlineInTickerAction({ title, tag, linkUrl });
      onFeedback({ ok: res.success, msg: res.message });
      if (res.success && typeof res.inTicker === "boolean") {
        onToggled(linkUrl, res.inTicker);
      }
    });
  };

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={handleClick}
      title={
        !isPublished
          ? "প্রথমে প্রকাশ করুন"
          : isActiveInTicker
            ? "স্লাইডার থেকে সরাতে ক্লিক করুন"
            : "শিরোনামটি ঘোষণা স্লাইডারে পাঠান"
      }
      className={`inline-flex items-center gap-1 rounded-lg border text-xs font-bold transition disabled:opacity-60 ${padClass} ${
        !isPublished
          ? "border-slate-200 bg-slate-100 text-slate-400 hover:bg-slate-200/70"
          : isActiveInTicker
            ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            : "border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100"
      }`}
    >
      {isPending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : isActiveInTicker ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <Radio className="h-3.5 w-3.5" />
      )}
      <span>{isActiveInTicker ? "স্লাইডারে চলছে" : "স্লাইডারে দিন"}</span>
    </button>
  );
}
