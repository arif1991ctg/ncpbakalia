import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://ncp-bakalia.com";
  const routes = [
    "",
    "/about",
    "/committee",
    "/leaders",
    "/news",
    "/programs",
    "/notices",
    "/gallery",
    "/contact",
    "/join",
    "/join/track",
    "/privacy",
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    changeFrequency: route === "" || route === "/news" ? "daily" : "weekly",
    priority: route === "" ? 1.0 : 0.8,
  }));
}
