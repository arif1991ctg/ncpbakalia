"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Eye, MapPin, Wrench } from "lucide-react";
import {
  CITIZEN_ISSUE_STATUS_META,
  getIssueWardLabelBn,
  type PublicCitizenIssue,
} from "@/lib/issues/constants";
import { optimizeCloudinaryUrl } from "@/lib/utils/images";

const LazyIssueDetailModal = dynamic(
  () =>
    import("@/components/issues/IssueDetailModal").then(
      (m) => m.IssueDetailModal
    ),
  { ssr: false }
);

export function HomeIssuesClient({ issues }: { issues: PublicCitizenIssue[] }) {
  const [activeIssue, setActiveIssue] = useState<PublicCitizenIssue | null>(null);

  if (issues.length === 0) return null;

  return (
    <section
      aria-label="নাগরিক সমস্যা ও সমাধান আপডেট"
      className="border-b border-[#E1ECE7] bg-[#F7FAF8] py-7 sm:py-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#05513A] text-white shadow-2xs">
              <Wrench className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[#0D1B16] sm:text-2xl">
                নাগরিক সমস্যা ও সমাধান আপডেট
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/issues?report=1"
              prefetch={false}
              className="inline-flex items-center gap-1 rounded-full bg-[#05513A] px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:bg-[#033F2D]"
            >
              <span>সমস্যা জানান</span>
            </Link>
            <Link
              href="/issues"
              prefetch={false}
              className="inline-flex items-center gap-1 rounded-full border border-[#05513A]/25 bg-white px-3 py-1.5 text-xs font-bold text-[#05513A] transition hover:bg-[#05513A] hover:text-white"
            >
              <span>সব দেখুন</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {issues.map((issue) => {
            const st =
              CITIZEN_ISSUE_STATUS_META[issue.status] ??
              CITIZEN_ISSUE_STATUS_META.received;
            const thumb = issue.after_photo_url || issue.before_photo_url;

            return (
              <article
                key={issue.id}
                role="button"
                tabIndex={0}
                onClick={() => setActiveIssue(issue)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveIssue(issue);
                  }
                }}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-2xs transition hover:-translate-y-0.5 hover:border-[#05513A]/45 hover:shadow-md focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#05513A]"
              >
                {thumb && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={optimizeCloudinaryUrl(thumb, 600)}
                      alt={issue.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                )}

                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-bold ${st.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${st.dotClass}`} />
                      {st.labelBn}
                    </span>
                    <span className="rounded-full bg-[#05513A]/10 px-2.5 py-0.5 font-bold text-[#044532]">
                      {getIssueWardLabelBn(issue.ward)}
                    </span>
                  </div>

                  <h3 className="line-clamp-2 text-sm font-extrabold leading-snug text-[#0D1B16] group-hover:text-[#05513A] sm:text-base">
                    {issue.title}
                  </h3>

                  <div className="flex items-center gap-1 text-xs font-medium text-slate-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C82834]" />
                    <span className="truncate">{issue.area_name}</span>
                  </div>

                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px]">
                    <span className="font-mono font-semibold text-slate-500">
                      {issue.tracking_id}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#05513A]">
                      <Eye className="h-3.5 w-3.5" />
                      <span>বিস্তারিত দেখুন</span>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {activeIssue && (
        <LazyIssueDetailModal
          issue={activeIssue}
          onClose={() => setActiveIssue(null)}
        />
      )}
    </section>
  );
}
