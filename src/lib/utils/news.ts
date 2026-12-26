import { NEWS_CATEGORIES, type NewsArticle } from "@/types/database";

export interface NewsCategoryGroup {
  name: string;
  count: number;
  items: NewsArticle[];
  latestMs: number;
}

/**
 * Groups published articles by category and ranks active categories by freshest post
 * so newly created custom categories surface automatically in mobile & desktop navigation.
 */
export function buildActiveCategoryGroups(
  articles: NewsArticle[]
): NewsCategoryGroup[] {
  const byName = new Map<string, NewsArticle[]>();

  for (const article of articles) {
    const clean = (article.category ?? "").trim() || NEWS_CATEGORIES[3] || "সংবাদ";
    const list = byName.get(clean);
    if (list) list.push(article);
    else byName.set(clean, [article]);
  }

  const groups: NewsCategoryGroup[] = [];
  for (const [name, items] of byName.entries()) {
    const latestMs = items.reduce((max, item) => {
      const ts = Date.parse(item.published_at || item.created_at || "") || 0;
      return ts > max ? ts : max;
    }, 0);
    groups.push({
      name,
      count: items.length,
      items,
      latestMs,
    });
  }

  return groups.sort((a, b) => b.latestMs - a.latestMs || b.count - a.count);
}
