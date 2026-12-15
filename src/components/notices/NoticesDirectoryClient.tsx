"use client";

import React, { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  Calendar,
  Download,
  Search,
  FileText,
  Eye,
  Paperclip,
  Loader2,
} from "lucide-react";
import type { NoticeItem } from "@/types/database";
import { formatBengaliDate, getPriorityMeta, toBengaliDigits } from "@/lib/utils/bengali";
import {
  buildNoticeDownloadFilename,
  triggerAttachmentDownload,
} from "@/lib/utils/attachments";
import { EmptyStateCard } from "@/components/ui/StateBlocks";
import { NoticeDetailModal } from "@/components/notices/NoticeDetailModal";

export function NoticesDirectoryClient({
  notices,
  initialSelectedId,
}: {
  notices: NoticeItem[];
  initialSelectedId?: string;
}) {
  const searchParams = useSearchParams();
  const urlSelectedId = initialSelectedId ?? searchParams.get("id") ?? undefined;
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [activeNotice, setActiveNotice] = useState<NoticeItem | null>(() => {
    if (!urlSelectedId) return null;
    return notices.find((n) => n.id === urlSelectedId) ?? null;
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

  const handleDownload = async (e: React.MouseEvent, notice: NoticeItem) => {
    e.stopPropagation();
    if (!notice.attachment_url || downloadingId) return;
    setDownloadingId(notice.id);
    try {
      await triggerAttachmentDownload(
        notice.attachment_url,
        buildNoticeDownloadFilename(notice, notice.attachment_url)
      );
    } finally {
      setDownloadingId(null);
    }
  };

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
                onClick={() => setActiveNotice(notice)}
                className="group cursor-pointer rounded-2xl border border-[#DBE7E1] bg-white p-5 shadow-xs transition hover:border-[#006A4E]/50 hover:shadow-md sm:p-6"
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
                      {notice.attachment_url && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#006A4E]">
                          <Paperclip className="h-3 w-3" />
                          <span>ফাইল সংযুক্ত</span>
                        </span>
                      )}
                    </div>

                    <h2 className="text-lg font-bold text-[#0D1B16] transition group-hover:text-[#006A4E] sm:text-xl">
                      {notice.title}
                    </h2>

                    {notice.summary ? (
                      <p className="text-sm leading-relaxed text-slate-600">
                        {notice.summary}
                      </p>
                    ) : (
                      <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">
                        {notice.content}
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
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveNotice(notice);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#004D38] sm:text-sm"
                    >
                      {notice.attachment_url ? (
                        <Eye className="h-4 w-4" />
                      ) : (
                        <FileText className="h-4 w-4" />
                      )}
                      <span>
                        {notice.attachment_url
                          ? "নোটিশ ও ফাইল দেখুন"
                          : "বিস্তারিত দেখুন"}
                      </span>
                    </button>

                    {notice.attachment_url && (
                      <button
                        type="button"
                        onClick={(e) => handleDownload(e, notice)}
                        disabled={downloadingId === notice.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-2 text-xs font-semibold text-[#004D38] transition hover:border-[#006A4E] hover:bg-[#006A4E]/10 disabled:opacity-60"
                      >
                        {downloadingId === notice.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                        <span>ডাউনলোড</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <NoticeDetailModal
        notice={activeNotice}
        onClose={() => setActiveNotice(null)}
      />
    </div>
  );
}
