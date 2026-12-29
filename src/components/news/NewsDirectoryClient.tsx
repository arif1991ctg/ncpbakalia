"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Layers,
  Newspaper,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type { NewsArticle } from "@/types/database";
import {
  CompactNewsCard,
  FeaturedNewsCard,
  NewsCard,
} from "@/components/news/NewsCard";
import { EmptyStateCard } from "@/components/ui/StateBlocks";
import { getCategoryStyle, toBengaliDigits } from "@/lib/utils/bengali";
import { buildActiveCategoryGroups } from "@/lib/utils/news";
import { stripHtmlToPlainText } from "@/lib/news/rich-content";

const PAGE_STEP = 12;
const INITIAL_CATEGORY_SECTIONS = 5;
const QUICK_PILL_LIMIT = 5;

export function NewsDirectoryClient({
  articles,
  initialCategory = "all",
  initialQuery = "",
}: {
  articles: NewsArticle[];
  initialCategory?: string;
  initialQuery?: string;
}) {
  const categoryGroups = useMemo(
    () => buildActiveCategoryGroups(articles),
    [articles]
  );

  const activeCategoryNames = useMemo(
    () => categoryGroups.map((g) => g.name),
    [categoryGroups]
  );

  const [selectedCategory, setSelectedCategory] = useState<string>(
    activeCategoryNames.includes(initialCategory) ? initialCategory : "all"
  );
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_STEP);
  const [showAllSections, setShowAllSections] = useState(false);

  // Read URL filters client-side so /news prerenders full news headlines cleanly for SEO
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const cat = params.get("category");
    const q = params.get("q");
    if (!cat && !q) return;
    const rafId = window.requestAnimationFrame(() => {
      if (cat && activeCategoryNames.includes(cat)) {
        setSelectedCategory(cat);
      }
      if (q) setSearchQuery(q);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [activeCategoryNames]);

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat);
    setVisibleLimit(PAGE_STEP);
    setDrawerOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (cat === "all") url.searchParams.delete("category");
      else url.searchParams.set("category", cat);
      window.history.replaceState({}, "", url.toString());
    }
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setVisibleLimit(PAGE_STEP);
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((item) => {
      const catMatch =
        selectedCategory === "all" || item.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.excerpt.toLowerCase().includes(q) ||
        (item.content
          ? stripHtmlToPlainText(item.content).toLowerCase().includes(q)
          : false) ||
        item.category.toLowerCase().includes(q) ||
        (item.seo_title_en ?? "").toLowerCase().includes(q) ||
        (item.seo_description_en ?? "").toLowerCase().includes(q) ||
        (item.seo_keywords ?? []).some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [articles, selectedCategory, searchQuery]);

  const isPortalAllView =
    selectedCategory === "all" && searchQuery.trim().length === 0;

  // Portal Top Block: Lead Featured + Latest Headlines
  const featuredLead = useMemo(
    () => articles.find((a) => a.is_featured) ?? articles[0] ?? null,
    [articles]
  );

  const latestSideItems = useMemo(() => {
    if (!featuredLead) return [];
    return articles.filter((a) => a.id !== featuredLead.id).slice(0, 4);
  }, [articles, featuredLead]);

  const visibleSections = useMemo(() => {
    if (showAllSections) return categoryGroups;
    return categoryGroups.slice(0, INITIAL_CATEGORY_SECTIONS);
  }, [categoryGroups, showAllSections]);

  // Focused filtered/search pagination
  const paginatedFiltered = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit]
  );

  const hasManyCategories = categoryGroups.length > QUICK_PILL_LIMIT;
  const quickPills = categoryGroups.slice(0, QUICK_PILL_LIMIT);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Mobile-First Sticky-Feel Portal Filter & Search Bar */}
      <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search First on Mobile -> Fast Jump */}
          <div className="relative w-full lg:order-2 lg:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="শিরোনাম বা বিষয় খুঁজুন..."
              aria-label="সংবাদ খুঁজুন"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2.5 pl-10 pr-9 text-sm text-[#111C18] placeholder:text-slate-400 focus:border-[#006A4E] focus:outline-hidden focus:ring-2 focus:ring-[#006A4E]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => handleSearchChange("")}
                aria-label="অনুসন্ধান মুছুন"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Horizontal Swipeable Category Strip (Mobile-Friendly) */}
          <div className="flex items-center gap-2 lg:order-1 lg:min-w-0 lg:flex-1">
            <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 sm:gap-2">
              <button
                type="button"
                onClick={() => handleSelectCategory("all")}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-extrabold transition sm:text-sm ${
                  selectedCategory === "all"
                    ? "bg-[#006A4E] text-white shadow-xs"
                    : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E] hover:text-[#006A4E]"
                }`}
              >
                সকল ({toBengaliDigits(articles.length)})
              </button>

              {quickPills.map((group) => {
                const active = selectedCategory === group.name;
                return (
                  <button
                    key={group.name}
                    type="button"
                    onClick={() => handleSelectCategory(group.name)}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                      active
                        ? "bg-[#006A4E] text-white shadow-xs"
                        : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E] hover:text-[#006A4E]"
                    }`}
                  >
                    {group.name} ({toBengaliDigits(group.count)})
                  </button>
                );
              })}

              {/* Keep selected category visible if it's beyond quick pills */}
              {selectedCategory !== "all" &&
                !quickPills.some((q) => q.name === selectedCategory) && (
                  <button
                    type="button"
                    onClick={() => handleSelectCategory(selectedCategory)}
                    className="shrink-0 whitespace-nowrap rounded-full bg-[#006A4E] px-3.5 py-2 text-xs font-bold text-white shadow-xs sm:text-sm"
                  >
                    {selectedCategory} (
                    {toBengaliDigits(
                      categoryGroups.find((g) => g.name === selectedCategory)
                        ?.count ?? 0
                    )}
                    )
                  </button>
                )}
            </div>

            {hasManyCategories && (
              <button
                type="button"
                onClick={() => setDrawerOpen((o) => !o)}
                aria-expanded={drawerOpen}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-2 text-xs font-extrabold transition sm:text-sm ${
                  drawerOpen
                    ? "border-[#004D38] bg-[#004D38] text-white"
                    : "border-[#006A4E]/35 bg-white text-[#004D38] hover:bg-emerald-50"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>সব বিভাগ</span>
                {drawerOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* All Categories Expandable Grid Drawer (Handles 10-30+ Categories Cleanly on Phone) */}
        {drawerOpen && (
          <div className="grid grid-cols-2 gap-2 border-t border-[#DBE7E1] pt-3 sm:grid-cols-3 lg:grid-cols-4">
            {categoryGroups.map((group) => {
              const style = getCategoryStyle(group.name);
              const active = selectedCategory === group.name;
              return (
                <button
                  key={group.name}
                  type="button"
                  onClick={() => handleSelectCategory(group.name)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                    active
                      ? "border-[#006A4E] bg-[#006A4E] text-white shadow-xs"
                      : `bg-white hover:border-[#006A4E]/50 ${style.text} border-[#DBE7E1]`
                  }`}
                >
                  <span className="truncate">{group.name}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      active
                        ? "bg-white/20 text-white"
                        : `${style.bg} ${style.text}`
                    }`}
                  >
                    {toBengaliDigits(group.count)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Content Area */}
      {filtered.length === 0 ? (
        <EmptyStateCard
          icon={<Newspaper className="h-6 w-6" />}
          title="কোনো সংবাদ পাওয়া যায়নি"
          description={
            articles.length === 0
              ? "এই মুহূর্তে ডাটাবেসে কোনো প্রকাশিত সংবাদ নেই।"
              : "আপনার নির্বাচিত বিভাগ বা অনুসন্ধানের সাথে কোনো সংবাদ মেলেনি। অন্য বিভাগ দিয়ে চেষ্টা করুন।"
          }
        />
      ) : isPortalAllView && categoryGroups.length >= 2 && articles.length >= 4 ? (
        /* NEWS PORTAL SMART SECTIONED VIEW */
        <div className="space-y-9 sm:space-y-11">
          {/* 1. Top Portal Lead + Latest Feed */}
          {featuredLead && (
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#DBE7E1] pb-2.5">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0D1B16] sm:text-xl">
                  <span className="h-5 w-1.5 rounded-full bg-[#E63946]" />
                  <span>শীর্ষ ও সর্বশেষ সংবাদ</span>
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#006A4E]">
                  <Sparkles className="h-3 w-3" />
                  মোট {toBengaliDigits(articles.length)}টি
                </span>
              </div>

              <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
                <div className="lg:col-span-7">
                  <NewsCard article={featuredLead} />
                </div>
                {latestSideItems.length > 0 && (
                  <div className="flex flex-col gap-2.5 sm:gap-3 lg:col-span-5">
                    {latestSideItems.map((item) => (
                      <CompactNewsCard key={item.id} article={item} />
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 2. Category-Wise Portal Sections */}
          <div className="space-y-9 sm:space-y-10">
            {visibleSections.map((group) => {
              const catLead = group.items[0]!;
              const catRest = group.items.slice(1, 5);
              const catStyle = getCategoryStyle(group.name);

              return (
                <section
                  key={group.name}
                  className="space-y-3.5 border-t border-slate-200/80 pt-6 sm:space-y-4 sm:pt-7"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="h-5 w-1.5 rounded-full bg-[#006A4E]" />
                      <h2 className="text-base font-extrabold text-[#0D1B16] sm:text-xl">
                        {group.name}
                      </h2>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
                      >
                        {toBengaliDigits(group.count)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        handleSelectCategory(group.name);
                        window.scrollTo({ top: 180, behavior: "smooth" });
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#DBE7E1] bg-white px-3 py-1.5 text-xs font-extrabold text-[#006A4E] transition hover:border-[#006A4E] hover:bg-emerald-50"
                    >
                      <span>আরও দেখুন</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {catRest.length === 0 ? (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3">
                      <NewsCard article={catLead} />
                    </div>
                  ) : (
                    <div className="grid gap-3.5 lg:grid-cols-12 lg:gap-5">
                      <div className="lg:col-span-5">
                        <NewsCard article={catLead} />
                      </div>
                      <div className="flex flex-col gap-2.5 sm:gap-3 lg:col-span-7">
                        {catRest.map((item) => (
                          <CompactNewsCard
                            key={item.id}
                            article={item}
                            showCategory={false}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          {categoryGroups.length > INITIAL_CATEGORY_SECTIONS && !showAllSections && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setShowAllSections(true)}
                className="inline-flex items-center gap-2 rounded-2xl border border-[#006A4E]/30 bg-emerald-50/70 px-5 py-3 text-xs font-extrabold text-[#004D38] transition hover:bg-emerald-100 sm:text-sm"
              >
                <Layers className="h-4 w-4" />
                <span>
                  আরও{" "}
                  {toBengaliDigits(
                    categoryGroups.length - INITIAL_CATEGORY_SECTIONS
                  )}
                  টি বিভাগ দেখুন
                </span>
              </button>
            </div>
          )}
        </div>
      ) : (
        /* FOCUSED CATEGORY OR SEARCH RESULTS VIEW WITH LOAD MORE */
        <div className="space-y-5 sm:space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm">
            <span className="font-bold text-[#0D1B16]">
              {selectedCategory !== "all" ? `${selectedCategory} • ` : ""}
              মোট {toBengaliDigits(filtered.length)}টি সংবাদ
            </span>
            <button
              type="button"
              onClick={() => {
                handleSelectCategory("all");
                handleSearchChange("");
              }}
              className="font-extrabold text-[#006A4E] hover:underline"
            >
              সব সংবাদে ফিরুন
            </button>
          </div>

          {/* Mobile-optimized: Hero first item if >= 2, then compact rows on mobile / 3-col cards on desktop */}
          {paginatedFiltered.length > 0 && (
            <div className="space-y-5">
              {selectedCategory !== "all" &&
                !searchQuery.trim() &&
                paginatedFiltered.length >= 2 && (
                  <FeaturedNewsCard article={paginatedFiltered[0]!} />
                )}

              {(() => {
                const restItems =
                  selectedCategory !== "all" &&
                  !searchQuery.trim() &&
                  paginatedFiltered.length >= 2
                    ? paginatedFiltered.slice(1)
                    : paginatedFiltered;

                if (restItems.length === 0) return null;

                return (
                  <>
                    {/* Mobile Compact News Feed (3-4 stories per screen) */}
                    <div className="flex flex-col gap-2.5 sm:hidden">
                      {restItems.map((article) => (
                        <CompactNewsCard
                          key={article.id}
                          article={article}
                          showCategory={selectedCategory === "all"}
                        />
                      ))}
                    </div>

                    {/* Tablet & Desktop 2-3 Column Cards */}
                    <div className="hidden gap-5 sm:grid sm:grid-cols-2 lg:grid-cols-3">
                      {restItems.map((article) => (
                        <NewsCard key={article.id} article={article} />
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {filtered.length > visibleLimit && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + PAGE_STEP)}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#006A4E] px-6 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#004D38] active:scale-95 sm:text-sm"
              >
                <span>
                  আরও সংবাদ দেখুন (বাকি{" "}
                  {toBengaliDigits(filtered.length - visibleLimit)}টি)
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
