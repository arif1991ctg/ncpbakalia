"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { NewsArticle } from "@/types/database";
import {
  CompactNewsCard,
  FeaturedNewsCard,
  NewsCard,
} from "@/components/news/NewsCard";
import { buildActiveCategoryGroups } from "@/lib/utils/news";
import { toBengaliDigits } from "@/lib/utils/bengali";

export function HomeNewsPortalClient({ articles }: { articles: NewsArticle[] }) {
  const categoryGroups = useMemo(
    () => buildActiveCategoryGroups(articles),
    [articles]
  );

  const [activeTab, setActiveTab] = useState<string>("all");

  const activeItems = useMemo(() => {
    if (activeTab === "all") return articles;
    return articles.filter((a) => a.category === activeTab);
  }, [articles, activeTab]);

  if (articles.length === 0) return null;

  const leadArticle =
    (activeTab === "all"
      ? activeItems.find((item) => item.is_featured)
      : undefined) ?? activeItems[0]!;
  const secondaryItems = activeItems
    .filter((item) => item.id !== leadArticle.id)
    .slice(0, 4);

  const showCategoryTabs = categoryGroups.length >= 2 && articles.length >= 4;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Mobile-First Swipeable News Portal Category Strip */}
      {showCategoryTabs && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "all"
                ? "bg-[#05513A] text-white shadow-xs"
                : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#05513A]/50 hover:text-[#05513A]"
            }`}
          >
            সর্বশেষ
          </button>

          {categoryGroups.slice(0, 7).map((group) => {
            const active = activeTab === group.name;
            return (
              <button
                key={group.name}
                type="button"
                onClick={() => setActiveTab(group.name)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:text-sm ${
                  active
                    ? "bg-[#05513A] text-white shadow-xs"
                    : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#05513A]/50 hover:text-[#05513A]"
                }`}
              >
                {group.name} ({toBengaliDigits(group.count)})
              </button>
            );
          })}

          {categoryGroups.length > 7 && (
            <Link
              href="/news"
              prefetch={false}
              className="shrink-0 whitespace-nowrap rounded-full border border-[#05513A]/30 bg-emerald-50 px-3.5 py-1.5 text-xs font-extrabold text-[#05513A] hover:bg-emerald-100 sm:text-sm"
            >
              সব বিভাগ →
            </Link>
          )}
        </div>
      )}

      {/* Adaptive News Portal Layout (Compact on Mobile, Pro Split on Desktop) */}
      {activeItems.length === 1 && <FeaturedNewsCard article={leadArticle} />}

      {activeItems.length === 2 && (
        <div className="grid gap-4 md:grid-cols-2 sm:gap-5">
          {activeItems.map((article) => (
            <NewsCard key={article.id} article={article} />
          ))}
        </div>
      )}

      {activeItems.length >= 3 && (
        <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
          <div className="lg:col-span-6">
            <NewsCard article={leadArticle} />
          </div>
          <div className="flex flex-col gap-2.5 sm:gap-3 lg:col-span-6">
            {secondaryItems.map((item) => (
              <CompactNewsCard
                key={item.id}
                article={item}
                showCategory={activeTab === "all"}
              />
            ))}
          </div>
        </div>
      )}

      {activeTab !== "all" && (
        <div className="flex justify-end pt-1">
          <Link
            href={`/news?category=${encodeURIComponent(activeTab)}`}
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#05513A] hover:underline sm:text-sm"
          >
            <span>{activeTab}-এর সব সংবাদ দেখুন</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
