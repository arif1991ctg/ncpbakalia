import React from "react";
import Link from "next/link";
import { Globe, Tag } from "lucide-react";

/**
 * Displays crisp topic tags and an optional collapsible English Summary for international
 * and English-query searchers without cluttering the primary Bengali reading layout.
 */
export function BilingualSeoCard({
  titleEn,
  descriptionEn,
  keywords,
  linkBasePath,
}: {
  titleEn?: string | null;
  descriptionEn?: string | null;
  keywords?: string[] | null;
  linkBasePath?: "/news";
}) {
  const cleanKeywords = Array.isArray(keywords)
    ? keywords.map((k) => k.trim()).filter(Boolean).slice(0, 8)
    : [];
  const hasEnglish = Boolean(titleEn?.trim() || descriptionEn?.trim());

  if (!hasEnglish && cleanKeywords.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="প্রাসঙ্গিক বিষয় ও ইংরেজি সারসংক্ষেপ"
      className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-[#F8FBFA] p-4 sm:p-5"
    >
      {cleanKeywords.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-xs font-extrabold text-[#004D38]">
            <Tag className="h-3.5 w-3.5" />
            <span>সংশ্লিষ্ট বিষয়:</span>
          </span>
          {cleanKeywords.map((kw) =>
            linkBasePath ? (
              <Link
                key={kw}
                href={`${linkBasePath}?q=${encodeURIComponent(kw)}`}
                prefetch={false}
                className="rounded-full border border-[#DBE7E1] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 transition hover:border-[#006A4E] hover:text-[#006A4E]"
              >
                {kw}
              </Link>
            ) : (
              <span
                key={kw}
                className="rounded-full border border-[#DBE7E1] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700"
              >
                {kw}
              </span>
            )
          )}
        </div>
      )}

      {hasEnglish && (
        <details className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs text-slate-600">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-bold text-[#004D38]">
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-[#006A4E]" />
              <span>English Summary &amp; Global Reference</span>
            </span>
            <span className="text-[11px] font-semibold text-slate-400">
              View
            </span>
          </summary>
          <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
            {titleEn && (
              <p className="font-bold text-[#0D1B16]">{titleEn}</p>
            )}
            {descriptionEn && (
              <p className="leading-relaxed text-slate-600">{descriptionEn}</p>
            )}
          </div>
        </details>
      )}
    </section>
  );
}
