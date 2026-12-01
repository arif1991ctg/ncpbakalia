"use client";

import React, { useMemo, useState } from "react";
import {
  Bell,
  Calendar,
  FileDown,
  Search,
  X,
  FileText,
} from "lucide-react";
import type { NoticeItem } from "@/types/database";
import { formatBengaliDate, getPriorityMeta, toBengaliDigits } from "@/lib/utils/bengali";
import { EmptyStateCard } from "@/components/ui/StateBlocks";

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
    <div className="space-y-8">
      {/* Filter Controls */}
      <div className="rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {[
              { id: "all", label: `সকল নোটিশ (${toBengaliDigits(notices.length)})` },
              { id: "urgent", label: "অতি জরুরি" },
              { id: "important", label: "গুরুত্বপূর্ণ" },
              { id: "normal", label: "সাধারণ নোটিশ" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPriorityFilter(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:text-sm ${
                  priorityFilter === tab.id
                    ? "bg-[#006A4E] text-white"
                    : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নোটিশ বা স্মারক নম্বর খুঁজুন..."
              aria-label="নোটিশ খুঁজুন"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2.5 pl-10 pr-4 text-sm focus:border-[#006A4E] focus:outline-hidden"
            />
          </div>
        </div>
      </div>

      {/* Notices List */}
      {filtered.length === 0 ? (
        <EmptyStateCard
          icon={<Bell className="h-6 w-6" />}
          title="কোনো নোটিশ পাওয়া যায়নি"
          description="এই মুহূর্তে কোনো দাপ্তরিক নোটিশ প্রকাশিত হয়নি অথবা আপনার ফিল্টারের সাথে মেলেনি।"
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((notice) => {
            const pMeta = getPriorityMeta(notice.priority);
            return (
              <article
                key={notice.id}
                className="rounded-2xl border border-[#DBE7E1] bg-white p-5 shadow-xs transition hover:border-[#006A4E]/45 hover:shadow-md sm:p-6"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`rounded-full px-3 py-0.5 text-xs font-bold ${pMeta.badgeClass}`}
                      >
                        {pMeta.label}
                      </span>
                      <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 text-xs font-semibold text-[#006A4E]">
                        {notice.category}
                      </span>
                      {notice.notice_number && (
                        <span className="text-xs font-medium text-slate-500">
                          স্মারক নং: {notice.notice_number}
                        </span>
                      )}
                    </div>

                    <h2 className="text-lg font-bold text-[#0D1B16] sm:text-xl">
                      {notice.title}
                    </h2>

                    {notice.summary && (
                      <p className="text-sm leading-relaxed text-slate-600">
                        {notice.summary}
                      </p>
                    )}

                    <div className="flex items-center gap-2 pt-1 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-[#006A4E]" />
                      <span>প্রকাশিত: {formatBengaliDate(notice.published_at)}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    <button
                      type="button"
                      onClick={() => setActiveNotice(notice)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#004D38] sm:text-sm"
                    >
                      <FileText className="h-4 w-4" />
                      <span>বিস্তারিত দেখুন</span>
                    </button>

                    {notice.attachment_url && (
                      <a
                        href={notice.attachment_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-2 text-xs font-semibold text-[#004D38] transition hover:border-[#006A4E]"
                      >
                        <FileDown className="h-4 w-4" />
                        <span>সংযুক্তি</span>
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Detail View */}
      {activeNotice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="notice-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setActiveNotice(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#DBE7E1] bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                      getPriorityMeta(activeNotice.priority).badgeClass
                    }`}
                  >
                    {getPriorityMeta(activeNotice.priority).label}
                  </span>
                  {activeNotice.notice_number && (
                    <span className="text-xs font-semibold text-slate-500">
                      স্মারক: {activeNotice.notice_number}
                    </span>
                  )}
                </div>
                <h3
                  id="notice-modal-title"
                  className="text-xl font-bold text-[#0D1B16] sm:text-2xl"
                >
                  {activeNotice.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  প্রকাশের তারিখ:{" "}
                  {formatBengaliDate(activeNotice.published_at, {
                    includeWeekday: true,
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveNotice(null)}
                aria-label="বন্ধ করুন"
                className="rounded-xl bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-700 sm:text-base">
              {activeNotice.content}
            </div>

            {activeNotice.attachment_url && (
              <div className="mt-6 border-t border-slate-100 pt-4">
                <a
                  href={activeNotice.attachment_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#004D38]"
                >
                  <FileDown className="h-4 w-4" />
                  <span>দাপ্তরিক সংযুক্তি খুলুন / ডাউনলোড করুন</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
