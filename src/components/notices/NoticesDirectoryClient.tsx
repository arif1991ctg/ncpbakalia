"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Bell,
  Calendar,
  ChevronRight,
  FileImage,
  FileText,
  Paperclip,
  Search,
  X,
} from "lucide-react";
import type { NoticeItem } from "@/types/database";
import {
  formatBengaliDate,
  getPriorityMeta,
  toBengaliDigits,
} from "@/lib/utils/bengali";
import { isPdfAttachment } from "@/lib/utils/attachments";
import { EmptyStateCard } from "@/components/ui/StateBlocks";

const LazyNoticeDetailModal = dynamic(
  () =>
    import("@/components/notices/NoticeDetailModal").then(
      (m) => m.NoticeDetailModal
    ),
  { ssr: false }
);

export function NoticesDirectoryClient({
  notices,
  initialSelectedId,
}: {
  notices: NoticeItem[];
  initialSelectedId?: string;
}) {
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeNotice, setActiveNotice] = useState<NoticeItem | null>(() => {
    if (!initialSelectedId) return null;
    return notices.find((n) => n.id === initialSelectedId) ?? null;
  });

  // Read optional ?id=... client-side so the full notice list prerenders in static HTML (faster & SEO-friendly)
  useEffect(() => {
    if (initialSelectedId || typeof window === "undefined") return;
    const idParam = new URLSearchParams(window.location.search).get("id");
    if (!idParam) return;
    const match = notices.find((n) => n.id === idParam);
    if (!match) return;
    const rafId = window.requestAnimationFrame(() => setActiveNotice(match));
    return () => window.cancelAnimationFrame(rafId);
  }, [initialSelectedId, notices]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notices.filter((n) => {
      const pMatch = priorityFilter === "all" || n.priority === priorityFilter;
      if (!pMatch) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        (n.summary ?? "").toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        (n.notice_number ?? "").toLowerCase().includes(q)
      );
    });
  }, [notices, priorityFilter, searchQuery]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Sleek Modern Filter & Search Toolbar */}
      <div className="rounded-2xl border border-[#DBE7E1] bg-[#F5F9F7] p-3.5 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {[
              { id: "all", label: `সকল (${toBengaliDigits(notices.length)})` },
              { id: "urgent", label: "অতি জরুরি" },
              { id: "important", label: "গুরুত্বপূর্ণ" },
              { id: "normal", label: "সাধারণ" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPriorityFilter(tab.id)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  priorityFilter === tab.id
                    ? "bg-[#05513A] text-white shadow-2xs"
                    : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#05513A]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="শিরোনাম বা স্মারক নং খুঁজুন..."
              aria-label="নোটিশ খুঁজুন"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2 pl-9 pr-8 text-xs font-medium text-slate-800 focus:border-[#05513A] focus:outline-hidden sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="মুছুন"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Unified Modern Notice Ledger (List View) */}
      {filtered.length === 0 ? (
        <EmptyStateCard
          icon={<Bell className="h-6 w-6" />}
          title="কোনো নোটিশ পাওয়া যায়নি"
          description="এই মুহূর্তে ফিল্টারের সাথে মিল থাকা কোনো নোটিশ নেই।"
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#D7E4DE] bg-white shadow-sm sm:rounded-3xl">
          <div className="flex items-center justify-between border-b border-[#E7F0EC] bg-[#F6FAF8] px-4 py-2.5 text-xs font-bold text-[#044532] sm:px-6">
            <span className="inline-flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5 text-[#05513A]" />
              <span>সাংগঠনিক নোটিশ তালিকা</span>
            </span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px]">
              মোট {toBengaliDigits(filtered.length)}টি
            </span>
          </div>

          <ul className="divide-y divide-[#E7F0EC]">
            {filtered.map((notice, idx) => {
              const pMeta = getPriorityMeta(notice.priority);
              const isAlert =
                notice.priority === "urgent" || notice.priority === "important";
              const hasFile = Boolean(notice.attachment_url);
              const isPdf = isPdfAttachment(notice.attachment_url);
              const serial = toBengaliDigits(String(idx + 1).padStart(2, "0"));
              const preview = notice.summary?.trim() || "";

              return (
                <li key={notice.id}>
                  <button
                    type="button"
                    onClick={() => setActiveNotice(notice)}
                    className={`group flex w-full items-center justify-between gap-3 border-l-4 px-3.5 py-3.5 text-left transition hover:bg-[#F3F8F5] focus:outline-hidden focus-visible:bg-[#F3F8F5] sm:px-6 sm:py-4 ${
                      notice.priority === "urgent"
                        ? "border-l-[#C82834]"
                        : notice.priority === "important"
                          ? "border-l-[#E63946]/80"
                          : "border-l-[#05513A]/45"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EFF6F2] font-mono text-xs font-black text-[#044532] tabular-nums sm:mt-0 sm:h-9 sm:w-9">
                        {serial}
                      </span>

                      <div className="min-w-0 flex-1 space-y-1">
                        <h2 className="text-sm font-extrabold leading-snug text-[#0D1B16] transition group-hover:text-[#05513A] sm:text-base">
                          {notice.title}
                        </h2>

                        {preview && (
                          <p className="line-clamp-1 text-xs text-slate-500 sm:text-[13px]">
                            {preview}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[11px]">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${
                              isAlert
                                ? "bg-rose-50 text-[#B21F2A] ring-1 ring-rose-200/80"
                                : pMeta.badgeClass
                            }`}
                          >
                            {isAlert && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#C82834]" />
                            )}
                            <span>{pMeta.label}</span>
                          </span>

                          {notice.category && (
                            <span className="rounded-full bg-[#05513A]/8 px-2 py-0.5 font-semibold text-[#044532]">
                              {notice.category}
                            </span>
                          )}

                          {notice.notice_number && (
                            <span className="font-semibold text-slate-600">
                              স্মারক: {notice.notice_number}
                            </span>
                          )}

                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Calendar className="h-3 w-3 shrink-0 text-[#05513A]" />
                            <span>{formatBengaliDate(notice.published_at)}</span>
                          </span>

                          {hasFile && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 font-bold text-[#044532]">
                              {isPdf ? (
                                <FileText className="h-3 w-3 text-[#C82834]" />
                              ) : (
                                <FileImage className="h-3 w-3 text-[#05513A]" />
                              )}
                              <span>{isPdf ? "PDF ফাইল" : "সংযুক্ত ফাইল"}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="hidden items-center gap-1 rounded-xl bg-[#05513A] px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition group-hover:bg-[#033F2D] sm:inline-flex">
                        {hasFile && <Paperclip className="h-3 w-3" />}
                        <span>{hasFile ? "ফাইল দেখুন" : "বিস্তারিত"}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#05513A]" />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {activeNotice && (
        <LazyNoticeDetailModal
          notice={activeNotice}
          onClose={() => setActiveNotice(null)}
        />
      )}
    </div>
  );
}
