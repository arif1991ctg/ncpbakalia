import type { Metadata } from "next";
import { isPdfAttachment } from "@/lib/utils/attachments";

export const DEFAULT_SITE_URL = "https://ncpbakalia.site";
export const DEFAULT_SITE_HOST = "ncpbakalia.site";

const LEGACY_HOSTS = new Set([
  "ncp-bakalia.com",
  "www.ncp-bakalia.com",
  "ncpbakalia.com",
  "www.ncpbakalia.com",
  "ncpbakalia.vercel.app",
]);

/**
 * Normalizes a configured website string or legacy domain to `ncpbakalia.site`.
 */
export function resolveOfficialWebsiteHost(raw?: string | null): string {
  const cleaned = (raw ?? "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
  if (!cleaned || LEGACY_HOSTS.has(cleaned)) {
    return DEFAULT_SITE_HOST;
  }
  return cleaned;
}
export const SITE_NAME_BN = "এনসিপি বাকলিয়া থানা কমিটি";
export const SITE_TITLE_DEFAULT =
  "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি | চট্টগ্রাম মহানগর";
export const SITE_DESCRIPTION_DEFAULT =
  "জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর, বাংলাদেশের অফিসিয়াল ওয়েবসাইট (ncpbakalia.site)। সর্বশেষ সংবাদ, সাংগঠনিক কর্মসূচি, নোটিশ বোর্ড, ভোটার তথ্য, নাগরিক সেবা ও নেতৃত্ব পরিচিতি।";
export const DEFAULT_OG_IMAGE_PATH = "/images/ncp-hero-unity.jpg";

function normalizeOrigin(raw: string | undefined | null): string | null {
  const value = raw?.trim();
  if (!value) return null;
  const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const parsed = new URL(withProtocol);
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Resolves the canonical custom domain origin (`https://ncpbakalia.site`) for SEO,
 * sitemap, robots, RSS, and Open Graph tags. Prefers non-vercel.app origins.
 */
export function getSiteUrl(): string {
  const envUrl = normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  if (envUrl && !envUrl.includes(".vercel.app")) {
    return envUrl;
  }
  const prodUrl = normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  if (prodUrl && !prodUrl.includes(".vercel.app")) {
    return prodUrl;
  }
  return envUrl || prodUrl || DEFAULT_SITE_URL;
}

export function absoluteUrl(path = "/"): string {
  const base = getSiteUrl();
  if (!path) return base;
  if (/^https?:\/\//i.test(path)) return path;
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${cleanPath}`;
}

export type OgImageFit = "cover" | "contain";

/**
 * Converts a page or media image URL into a social-crawler-friendly 1200x630 JPEG URL.
 * Facebook, WhatsApp, Messenger, and LinkedIn crawlers frequently fail to render WebP/AVIF
 * or crop portrait notice documents; Cloudinary `f_jpg` solves both cleanly.
 */
export function buildOgImageUrl(
  rawUrl?: string | null,
  fit: OgImageFit = "cover"
): string {
  const clean = rawUrl?.split("#")[0]?.trim();
  if (!clean || isPdfAttachment(clean)) {
    return absoluteUrl(DEFAULT_OG_IMAGE_PATH);
  }

  if (clean.includes("res.cloudinary.com") && clean.includes("/image/upload/")) {
    const marker = "/image/upload/";
    const idx = clean.indexOf(marker);
    if (idx !== -1) {
      const prefix = clean.slice(0, idx + marker.length);
      let after = clean.slice(idx + marker.length);
      // Replace any existing leading transform segment so crawlers always get 1200x630 JPEG
      const firstSeg = after.split("/")[0] || "";
      if (firstSeg.includes("_") && !/^v\d+$/.test(firstSeg)) {
        after = after.slice(firstSeg.length + 1);
      }
      const transform =
        fit === "contain"
          ? "f_jpg,q_auto:good,w_1200,h_630,c_pad,b_rgb:004D38"
          : "f_jpg,q_auto:good,w_1200,h_630,c_fill,g_auto";
      // Also normalize image extension to .jpg so strict link-preview crawlers (WhatsApp/FB) accept it
      const normalizedAfter = after.replace(/\.(webp|avif|png|jpeg|gif)$/i, ".jpg");
      return `${prefix}${transform}/${normalizedAfter}`;
    }
  }

  return absoluteUrl(clean);
}

export function buildPageMetadata(input: {
  title: string;
  description: string;
  path?: string;
  image?: string | null;
  imageAlt?: string;
  imageFit?: OgImageFit;
  type?: "website" | "article";
  publishedTime?: string;
  keywords?: string[];
  noIndex?: boolean;
}): Metadata {
  const url = absoluteUrl(input.path ?? "/");
  const ogImageUrl = buildOgImageUrl(input.image, input.imageFit ?? "cover");
  const imageAlt = input.imageAlt || input.title;
  const fullTitle =
    input.path === "/" ? input.title : `${input.title} | ${SITE_NAME_BN}`;

  return {
    title: input.title,
    description: input.description,
    keywords: input.keywords,
    alternates: {
      canonical: url,
      types: {
        "application/rss+xml": [
          {
            url: absoluteUrl("/feed.xml"),
            title: `${SITE_NAME_BN} — সংবাদ ও নোটিশ RSS`,
          },
        ],
      },
    },
    ...(input.noIndex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      type: input.type ?? "website",
      locale: "bn_BD",
      siteName: SITE_NAME_BN,
      url,
      title: fullTitle,
      description: input.description,
      ...(input.type === "article" && input.publishedTime
        ? { publishedTime: input.publishedTime }
        : {}),
      images: [
        {
          url: ogImageUrl,
          secureUrl: ogImageUrl.startsWith("https://") ? ogImageUrl : undefined,
          width: 1200,
          height: 630,
          alt: imageAlt,
          type: "image/jpeg",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: input.description,
      images: [ogImageUrl],
    },
  };
}

/**
 * Safely serializes JSON-LD structured data for inline <script> rendering.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
