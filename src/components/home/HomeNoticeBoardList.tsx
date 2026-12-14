"use client";

import React, { useState } from "react";
import { ArrowRight, Paperclip, Eye } from "lucide-react";
import type { NoticeItem } from "@/types/database";
import { formatBengaliDate, getPriorityMeta } from "@/lib/utils/bengali";
import { NoticeDetailModal } from "@/components/notices/NoticeDetailModal";

export function HomeNoticeBoardList({ notices }: { notices: NoticeItem[] }) {
  const [activeNotice, setActiveNotice] = useState<NoticeItem | null>(null);

  return (
    <>
      <div className="space-y-3.5">
        {notices.map((notice) => {
          const priority = getPriorityMeta(notice.priority);
          return (
            <button
              key={notice.id}
              type="button"
              onClick={() => setActiveNotice(notice)}
              className="group block w-full rounded-2xl border border-[#DBE7E1] bg-white p-4 text-left shadow-xs transition hover:border-[#006A4E]/45 hover:shadow-md focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#006A4E] sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${priority.badgeClass}`}
                  >
                    {priority.label}
                  </span>
                  {notice.notice_number && (
                    <span className="text-xs font-medium text-slate-500">
                      স্মারক: {notice.notice_number}
                    </span>
                  )}
                  {notice.attachment_url && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-[#006A4E]">
                      <Paperclip className="h-3 w-3" />
                      <span>সংযুক্তি</span>
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-500">
                  {formatBengaliDate(notice.published_at)}
                </span>
              </div>

              <h3 className="mt-2.5 flex items-start justify-between gap-2 text-base font-bold text-[#0D1B16] group-hover:text-[#006A4E]">
                <span className="line-clamp-2">{notice.title}</span>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#006A4E] opacity-60 transition group-hover:translate-x-1 group-hover:opacity-100" />
              </h3>

              {notice.summary ? (
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {notice.summary}
                </p>
              ) : (
                <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#006A4E]">
                  <Eye className="h-3.5 w-3.5" />
                  <span>
                    {notice.attachment_url
                      ? "খুলতে ও ফাইল দেখতে ক্লিক করুন"
                      : "বিস্তারিত পড়তে ক্লিক করুন"}
                  </span>
                </p>
              )}
            </button>
          );
        })}
      </div>

      <NoticeDetailModal
        notice={activeNotice}
        onClose={() => setActiveNotice(null)}
      />
    </>
  );
}
