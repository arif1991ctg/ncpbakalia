import {
  getPublishedNews,
  getPublishedNotices,
} from "@/lib/data/public-queries";
import {
  absoluteUrl,
  getSiteUrl,
  SITE_DESCRIPTION_DEFAULT,
  SITE_NAME_BN,
} from "@/lib/seo/site";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toRssDate(input?: string | null): string | null {
  if (!input) return null;
  const d = new Date(input);
  return Number.isNaN(d.getTime()) ? null : d.toUTCString();
}

export async function GET() {
  const siteUrl = getSiteUrl();
  const [newsRes, noticesRes] = await Promise.all([
    getPublishedNews({ limit: 30 }),
    getPublishedNotices({ limit: 20 }),
  ]);

  const items: Array<{
    title: string;
    link: string;
    description: string;
    category: string;
    guid: string;
    pubDate: string;
    sortMs: number;
  }> = [];

  for (const n of newsRes.data) {
    const rawDate = n.published_at || n.updated_at || n.created_at;
    const pubDate = toRssDate(rawDate) || new Date().toUTCString();
    const link = absoluteUrl(`/news/${encodeURIComponent(n.slug)}`);
    items.push({
      title: n.title,
      link,
      description: n.excerpt || n.title,
      category: n.category || "সংবাদ",
      guid: link,
      pubDate,
      sortMs: Date.parse(rawDate) || 0,
    });
  }

  for (const notice of noticesRes.data) {
    const rawDate = notice.published_at || notice.updated_at || notice.created_at;
    const pubDate = toRssDate(rawDate) || new Date().toUTCString();
    const link = absoluteUrl(`/notices/${encodeURIComponent(notice.id)}`);
    items.push({
      title: `[নোটিশ] ${notice.title}`,
      link,
      description: notice.summary?.trim() || notice.content.slice(0, 220).replace(/\s+/g, " ").trim(),
      category: notice.category || "নোটিশ",
      guid: link,
      pubDate,
      sortMs: Date.parse(rawDate) || 0,
    });
  }

  items.sort((a, b) => b.sortMs - a.sortMs);
  const feedItems = items.slice(0, 40);
  const lastBuildDate = feedItems[0]?.pubDate || new Date().toUTCString();
  const feedUrl = absoluteUrl("/feed.xml");

  const xmlItems = feedItems
    .map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(item.guid)}</guid>
      <description>${escapeXml(item.description)}</description>
      <category>${escapeXml(item.category)}</category>
      <pubDate>${escapeXml(item.pubDate)}</pubDate>
    </item>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_NAME_BN)}</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>${escapeXml(SITE_DESCRIPTION_DEFAULT)}</description>
    <language>bn</language>
    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${xmlItems}
  </channel>
</rss>`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
