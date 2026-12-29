export type DeviceType = "mobile" | "tablet" | "desktop" | "bot";

export interface ParsedUserAgent {
  deviceType: DeviceType;
  deviceLabel: string;
  os: string;
  browser: string;
  isBot: boolean;
}

export interface VisitorGeo {
  country: string;
  countryCode: string | null;
  region: string | null;
  city: string | null;
  timezone: string | null;
  latitude: string | null;
  longitude: string | null;
  displayLabel: string;
}

export interface VisitorSessionPageHit {
  path: string;
  title: string;
  hits: number;
  refreshes: number;
  first_at: string;
  last_at: string;
}

export interface VisitorSessionRecord {
  id: string;
  date_key: string;
  visitor_hash: string;
  ip_address: string;
  device_type: DeviceType;
  device_label: string;
  os: string;
  browser: string;
  is_bot: boolean;
  user_agent: string;
  country: string;
  country_code: string | null;
  region: string | null;
  city: string | null;
  timezone: string | null;
  latitude: string | null;
  longitude: string | null;
  location_label: string;
  referrer_source: string;
  referrer_url: string | null;
  screen: string | null;
  total_hits: number;
  refresh_count: number;
  unique_pages_count: number;
  first_seen_at: string;
  last_seen_at: string;
  last_page_path: string;
  last_page_title: string;
  pages_visited: VisitorSessionPageHit[];
}

export interface AnalyticsBreakdownItem {
  label: string;
  key: string;
  sessions: number;
  hits: number;
}

export interface TopPageDetail {
  page_path: string;
  title: string;
  total_views: number;
  unique_views: number;
  refresh_hits: number;
}

export interface VisitorAnalyticsData {
  totals: {
    allTimeViews: number;
    allTimeUniqueVisits: number;
    allTimeRefreshHits: number;
    todayViews: number;
    todayUniqueVisitors: number;
    todayRefreshHits: number;
    todayBotHits: number;
    sampledSessionsCount: number;
    sampledHumanCount: number;
    sampledBotCount: number;
    mobileSharePct: number;
  };
  dailyTrend: Array<{
    date: string;
    views: number;
    unique_visitors: number;
    refresh_hits: number;
  }>;
  topPages: TopPageDetail[];
  devices: AnalyticsBreakdownItem[];
  browsers: AnalyticsBreakdownItem[];
  operatingSystems: AnalyticsBreakdownItem[];
  locations: AnalyticsBreakdownItem[];
  referrers: AnalyticsBreakdownItem[];
  sessions: VisitorSessionRecord[];
  todayDateKey: string;
  refreshWindowMinutes: number;
}

export const REFRESH_WINDOW_MINUTES = 30;
export const REFRESH_WINDOW_MS = REFRESH_WINDOW_MINUTES * 60 * 1000;
export const VISITOR_COOKIE_NAME = "ncp_vid";

const COUNTRY_NAMES: Record<string, string> = {
  BD: "বাংলাদেশ",
  IN: "ভারত",
  US: "যুক্তরাষ্ট্র",
  GB: "যুক্তরাজ্য",
  CA: "কানাডা",
  AU: "অস্ট্রেলিয়া",
  SA: "সৌদি আরব",
  AE: "সংযুক্ত আরব আমিরাত",
  QA: "কাতার",
  KW: "কুয়েত",
  OM: "ওমান",
  BH: "বাহরাইন",
  MY: "মালয়েশিয়া",
  SG: "সিঙ্গাপুর",
  IT: "ইতালি",
  DE: "জার্মানি",
  FR: "ফ্রান্স",
  JP: "জাপান",
  KR: "দক্ষিণ কোরিয়া",
  PK: "পাকিস্তান",
};

const BOT_REGEX =
  /bot|crawler|spider|slurp|facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|discordbot|bingpreview|googlebot|duckduckbot|yandex|baiduspider|semrush|ahrefs|mj12bot|headlesschrome|lighthouse|curl\/|wget\/|python-requests|python-urllib|aiohttp|httpx|axios\/|node-fetch|undici|okhttp|scrapy|phantomjs|playwright|puppeteer|selenium|postmanruntime|insomnia|httpie|gptbot|claudebot|oai-searchbot|bytespider|petalbot|amazonbot|applebot|dataprovider|censys|zgrab|nikto|nmap|masscan|check_http|go-http-client|uptime/i;

export function parseUserAgent(rawUa: string | null | undefined): ParsedUserAgent {
  const ua = (rawUa ?? "").trim();
  if (!ua) {
    return {
      deviceType: "bot",
      deviceLabel: "অজ্ঞাত বট / স্ক্রিপ্ট",
      os: "অজানা",
      browser: "Bot",
      isBot: true,
    };
  }

  const isBot = BOT_REGEX.test(ua);
  if (isBot) {
    let botName = "বট / ক্রলার";
    if (/googlebot/i.test(ua)) botName = "Googlebot";
    else if (/facebookexternalhit/i.test(ua)) botName = "Facebook Preview Bot";
    else if (/whatsapp/i.test(ua)) botName = "WhatsApp Preview Bot";
    else if (/bingbot|bingpreview/i.test(ua)) botName = "Bingbot";
    else if (/telegrambot/i.test(ua)) botName = "Telegram Bot";
    else if (/lighthouse/i.test(ua)) botName = "Lighthouse Audit";
    return {
      deviceType: "bot",
      deviceLabel: botName,
      os: "বট",
      browser: botName,
      isBot: true,
    };
  }

  // OS detection
  let os = "অজানা OS";
  if (/android/i.test(ua)) {
    const match = ua.match(/Android\s+([0-9.]+)/i);
    os = match ? `Android ${match[1]}` : "Android";
  } else if (/iphone/i.test(ua)) {
    const match = ua.match(/OS\s+([0-9_]+)/i);
    os = match ? `iOS ${match[1].replace(/_/g, ".")}` : "iOS";
  } else if (/ipad/i.test(ua)) {
    const match = ua.match(/OS\s+([0-9_]+)/i);
    os = match ? `iPadOS ${match[1].replace(/_/g, ".")}` : "iPadOS";
  } else if (/windows nt 10/i.test(ua)) {
    os = "Windows 10/11";
  } else if (/windows nt/i.test(ua)) {
    os = "Windows";
  } else if (/mac os x|macintosh/i.test(ua)) {
    os = "macOS";
  } else if (/cros/i.test(ua)) {
    os = "ChromeOS";
  } else if (/linux/i.test(ua)) {
    os = "Linux";
  }

  // Browser / In-App browser detection (important for BD social traffic)
  let browser = "অন্যান্য ব্রাউজার";
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) {
    browser = /Messenger|Orca/i.test(ua) ? "Messenger App" : "Facebook App";
  } else if (/Instagram/i.test(ua)) {
    browser = "Instagram App";
  } else if (/WhatsApp/i.test(ua)) {
    browser = "WhatsApp App";
  } else if (/SamsungBrowser/i.test(ua)) {
    browser = "Samsung Internet";
  } else if (/Edg\/|EdgA\/|EdgiOS/i.test(ua)) {
    browser = "Microsoft Edge";
  } else if (/OPR\/|Opera/i.test(ua)) {
    browser = "Opera";
  } else if (/UCBrowser/i.test(ua)) {
    browser = "UC Browser";
  } else if (/Firefox\/|FxiOS/i.test(ua)) {
    browser = "Firefox";
  } else if (/CriOS|Chrome\//i.test(ua) && !/Chromium/i.test(ua)) {
    browser = "Google Chrome";
  } else if (/Safari\//i.test(ua) && !/Chrome|CriOS/i.test(ua)) {
    browser = "Safari";
  }

  // Device type & label
  const isTablet =
    /ipad|tablet|playbook|silk/i.test(ua) ||
    (/android/i.test(ua) && !/mobile/i.test(ua));
  const isMobile =
    !isTablet &&
    /mobile|iphone|ipod|android|blackberry|opera mini|iemobile|wpdesktop/i.test(ua);

  let deviceType: DeviceType = "desktop";
  let deviceLabel = "ডেস্কটপ / কম্পিউটার";

  if (isTablet) {
    deviceType = "tablet";
    deviceLabel = /ipad/i.test(ua) ? "iPad ট্যাবলেট" : "ট্যাবলেট";
  } else if (isMobile) {
    deviceType = "mobile";
    if (/iphone/i.test(ua)) deviceLabel = "iPhone";
    else if (/samsung|sm-/i.test(ua)) deviceLabel = "Samsung ফোন";
    else if (/redmi|xiaomi|poco|mi\s/i.test(ua)) deviceLabel = "Xiaomi / Redmi ফোন";
    else if (/oppo|cph/i.test(ua)) deviceLabel = "OPPO ফোন";
    else if (/vivo/i.test(ua)) deviceLabel = "Vivo ফোন";
    else if (/realme|rmx/i.test(ua)) deviceLabel = "Realme ফোন";
    else if (/pixel/i.test(ua)) deviceLabel = "Google Pixel";
    else deviceLabel = "মোবাইল ফোন";
  } else {
    if (/macintosh|mac os x/i.test(ua)) deviceLabel = "Mac কম্পিউটার";
    else if (/windows/i.test(ua)) deviceLabel = "Windows PC";
    else if (/linux/i.test(ua)) deviceLabel = "Linux PC";
    else if (/cros/i.test(ua)) deviceLabel = "Chromebook";
  }

  return { deviceType, deviceLabel, os, browser, isBot: false };
}

function safeDecodeHeader(val: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.replace(/^::ffff:/, "").slice(0, 64);
  }
  const realIp =
    headers.get("cf-connecting-ip") ||
    headers.get("x-real-ip") ||
    headers.get("x-vercel-forwarded-for");
  if (realIp) {
    return realIp.split(",")[0]!.trim().replace(/^::ffff:/, "").slice(0, 64);
  }
  return "অজানা";
}

function isLocalIp(ip: string): boolean {
  return (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip.startsWith("192.168.") ||
    ip.startsWith("10.") ||
    ip === "localhost"
  );
}

export function parseGeoFromHeaders(headers: Headers, ip: string): VisitorGeo {
  const countryCodeRaw =
    headers.get("x-vercel-ip-country") || headers.get("cf-ipcountry") || "";
  const countryCode = countryCodeRaw.trim().toUpperCase() || null;
  const region = safeDecodeHeader(headers.get("x-vercel-ip-country-region"));
  const city = safeDecodeHeader(headers.get("x-vercel-ip-city"));
  const timezone = safeDecodeHeader(headers.get("x-vercel-ip-timezone"));
  const latitude = safeDecodeHeader(headers.get("x-vercel-ip-latitude"));
  const longitude = safeDecodeHeader(headers.get("x-vercel-ip-longitude"));

  if (!countryCode && !city && isLocalIp(ip)) {
    return {
      country: "স্থানীয় নেটওয়ার্ক",
      countryCode: null,
      region: null,
      city: "Localhost",
      timezone: "Asia/Dhaka",
      latitude: null,
      longitude: null,
      displayLabel: "স্থানীয় / লোকাল",
    };
  }

  const country = countryCode ? COUNTRY_NAMES[countryCode] ?? countryCode : "অজানা দেশ";
  const parts = [city, region && region !== city ? region : null, country].filter(Boolean);
  const displayLabel =
    countryCode || city ? parts.join(", ") : "অজানা অবস্থান";

  return {
    country,
    countryCode,
    region,
    city,
    timezone,
    latitude,
    longitude,
    displayLabel,
  };
}

const UTM_SAFE_PATTERN = /^[a-zA-Z0-9._\-\s]{2,40}$/;

const IN_APP_BROWSER_SOURCES: Record<string, string> = {
  "Facebook App": "Facebook (App)",
  "Messenger App": "Messenger (App)",
  "WhatsApp App": "WhatsApp (App)",
  "Instagram App": "Instagram (App)",
};

function sanitizeTrackingTag(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (!UTM_SAFE_PATTERN.test(trimmed)) return null;
  // Avoid accidentally recording numeric phone numbers/IDs from query strings
  if (/^\d{8,}$/.test(trimmed.replace(/[\s\-_.]/g, ""))) return null;
  return trimmed.slice(0, 40);
}

function safeReferrerUrl(rawReferrer: string | null | undefined): string | null {
  const clean = rawReferrer?.trim();
  if (!clean) return null;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return clean.slice(0, 300);
  } catch {
    return null;
  }
}

function mapUtmSourceLabel(
  rawSource: string | null,
  rawCampaign: string | null
): string | null {
  const campaignSuffix = rawCampaign ? ` (${rawCampaign})` : "";
  if (!rawSource) {
    return rawCampaign ? `Campaign: ${rawCampaign}` : null;
  }

  const clean = rawSource.toLowerCase();
  if (clean === "messenger" || clean === "msg" || clean === "fb_messenger") {
    return `Messenger${campaignSuffix}`;
  }
  if (clean === "fb" || clean === "facebook") {
    return `Facebook${campaignSuffix}`;
  }
  if (clean.startsWith("fb_") || clean.startsWith("fb-") || clean.startsWith("facebook_")) {
    return `Facebook (${rawSource})`;
  }
  if (clean === "wa" || clean === "whatsapp") {
    return `WhatsApp${campaignSuffix}`;
  }
  if (clean.startsWith("wa_") || clean.startsWith("wa-") || clean.startsWith("whatsapp_")) {
    return `WhatsApp (${rawSource})`;
  }
  if (clean === "ig" || clean === "instagram") {
    return `Instagram${campaignSuffix}`;
  }
  if (clean.startsWith("ig_") || clean.startsWith("ig-") || clean.startsWith("instagram_")) {
    return `Instagram (${rawSource})`;
  }
  if (clean === "tg" || clean === "telegram") {
    return `Telegram${campaignSuffix}`;
  }
  if (clean === "yt" || clean === "youtube") {
    return `YouTube${campaignSuffix}`;
  }
  if (clean === "google" || clean === "gsc" || clean === "google_search") {
    return `Google Search${campaignSuffix}`;
  }
  if (clean === "x" || clean === "twitter") {
    return `X / Twitter${campaignSuffix}`;
  }
  if (clean === "bing") {
    return `Bing Search${campaignSuffix}`;
  }
  return `Campaign: ${rawSource}`;
}

export function parseReferrerSource(
  rawReferrer: string | null | undefined,
  siteHost?: string | null,
  rawUtmSource?: string | null,
  browserLabel?: string | null,
  rawUtmCampaign?: string | null
): { source: string; url: string | null } {
  const safeUrl = safeReferrerUrl(rawReferrer);

  // 1. Explicit UTM / ref tag (highest accuracy for shared links & campaigns)
  const utmLabel = mapUtmSourceLabel(
    sanitizeTrackingTag(rawUtmSource),
    sanitizeTrackingTag(rawUtmCampaign)
  );
  if (utmLabel) {
    return { source: utmLabel.slice(0, 60), url: safeUrl };
  }

  // 2. Standard HTTP/document referrer detection
  const clean = rawReferrer?.trim();
  if (clean) {
    try {
      const parsed = new URL(clean);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
      if (siteHost && host === siteHost.toLowerCase().replace(/^www\./, "")) {
        return { source: "Internal (সাইটের ভেতর)", url: safeUrl };
      }
      if (host.includes("facebook.com") || host.includes("fb.com") || host === "l.facebook.com" || host === "m.facebook.com") {
        return { source: "Facebook", url: safeUrl };
      }
      if (host.includes("messenger.com")) {
        return { source: "Messenger", url: safeUrl };
      }
      if (host.includes("whatsapp.com") || host.includes("wa.me")) {
        return { source: "WhatsApp", url: safeUrl };
      }
      if (host.includes("google.")) {
        return { source: "Google Search", url: safeUrl };
      }
      if (host.includes("youtube.com") || host === "youtu.be") {
        return { source: "YouTube", url: safeUrl };
      }
      if (host.includes("instagram.com")) {
        return { source: "Instagram", url: safeUrl };
      }
      if (host.includes("t.me") || host.includes("telegram.org")) {
        return { source: "Telegram", url: safeUrl };
      }
      if (host.includes("twitter.com") || host === "x.com" || host === "t.co") {
        return { source: "X / Twitter", url: safeUrl };
      }
      if (host.includes("bing.com")) {
        return { source: "Bing Search", url: safeUrl };
      }
      return { source: host.slice(0, 60), url: safeUrl };
    } catch {
      return { source: "অন্যান্য", url: null };
    }
  }

  // 3. In-app browser fallback when social apps strip document.referrer
  if (browserLabel && IN_APP_BROWSER_SOURCES[browserLabel]) {
    return { source: IN_APP_BROWSER_SOURCES[browserLabel]!, url: null };
  }

  return { source: "Direct (সরাসরি)", url: null };
}

export function getDhakaDateKey(date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date);
}

export function getRecentDhakaDateKeys(days: number): string[] {
  const result: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000);
    result.push(getDhakaDateKey(d));
  }
  return result;
}
