"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Search, X, Newspaper } from "lucide-react";
import { NEWS_CATEGORIES, type NewsArticle } from "@/types/database";
import { FeaturedNewsCard, NewsCard } from "@/components/news/NewsCard";
import { EmptyStateCard } from "@/components/ui/StateBlocks";
import { toBengaliDigits } from "@/lib/utils/bengali";

export function NewsDirectoryClient({
  articles,
  initialCategory = "all",
  initialQuery = "",
}: {
  articles: NewsArticle[];
  initialCategory?: string;
  initialQuery?: string;
}) {
  const categories = useMemo(() => {
    const merged = new Set<string>(NEWS_CATEGORIES);
    for (const article of articles) {
      const clean = (article.category ?? "").trim();
      if (clean) merged.add(clean);
    }
    return Array.from(merged);
  }, [articles]);

  const [selectedCategory, setSelectedCategory] = useState<string>(
    categories.includes(initialCategory) ? initialCategory : "all"
  );
  const [searchQuery, setSearchQuery] = useState(initialQuery);

  // Read URL filters client-side so /news prerenders full news headlines in static HTML for SEO
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const cat = params.get("category");
    const q = params.get("q");
    if (!cat && !q) return;
    const rafId = window.requestAnimationFrame(() => {
      if (cat && categories.includes(cat)) {
        setSelectedCategory(cat);
      }
      if (q) setSearchQuery(q);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [categories]);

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
        item.content.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [articles, selectedCategory, searchQuery]);

  const featuredArticle = useMemo(() => {
    if (selectedCategory !== "all" || searchQuery.trim()) return null;
    return filtered.find((a) => a.is_featured) ?? null;
  }, [filtered, selectedCategory, searchQuery]);

  const gridArticles = useMemo(() => {
    if (!featuredArticle) return filtered;
    return filtered.filter((a) => a.id !== featuredArticle.id);
  }, [filtered, featuredArticle]);

  return (
    <div className="space-y-8">
      {/* Search & Category Filter Controls */}
      <div className="rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Categories */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:text-sm ${
                selectedCategory === "all"
                  ? "bg-[#006A4E] text-white shadow-xs"
                  : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E] hover:text-[#006A4E]"
              }`}
            >
              সকল সংবাদ ({toBengaliDigits(articles.length)})
            </button>
            {categories.map((cat) => {
              const count = articles.filter((a) => a.category === cat).length;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:text-sm ${
                    active
                      ? "bg-[#006A4E] text-white shadow-xs"
                      : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E] hover:text-[#006A4E]"
                  }`}
                >
                  {cat} ({toBengaliDigits(count)})
                </button>
              );
            })}
          </div>

          {/* Search Box */}
          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="সংবাদ খুঁজুন (শিরোনাম বা বিষয়)..."
              aria-label="সংবাদ খুঁজুন"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2.5 pl-10 pr-9 text-sm text-[#111C18] placeholder:text-slate-400 focus:border-[#006A4E] focus:outline-hidden focus:ring-2 focus:ring-[#006A4E]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="অনুসন্ধান মুছুন"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <EmptyStateCard
          icon={<Newspaper className="h-6 w-6" />}
          title="কোনো সংবাদ পাওয়া যায়নি"
          description={
            articles.length === 0
              ? "এই মুহূর্তে ডাটাবেসে কোনো প্রকাশিত সংবাদ নেই। এডমিন ড্যাশবোর্ড থেকে নতুন সংবাদ যোগ করুন।"
              : "আপনার নির্বাচিত বিভাগ বা অনুসন্ধানের সাথে কোনো সংবাদ মেলেনি। অন্য বিভাগ বা কীওয়ার্ড দিয়ে চেষ্টা করুন।"
          }
        />
      ) : (
        <div className="space-y-8">
          {featuredArticle && <FeaturedNewsCard article={featuredArticle} />}
          {gridArticles.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {gridArticles.map((article) => (
                <NewsCard key={article.id} article={article} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
