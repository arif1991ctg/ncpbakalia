import crypto from "node:crypto";
import * as webpush from "web-push";
import { DEFAULT_SITE_HOST, DEFAULT_SITE_URL } from "@/lib/seo/site";

export interface PushConfigStatus {
  isConfigured: boolean;
  publicKey: string | null;
  subject: string;
}

const ALLOWED_PUSH_HOST_SUFFIXES = [
  "fcm.googleapis.com",
  "android.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "push.apple.com",
  "notify.windows.com",
  "wns.windows.com",
  "push.samsungcloud.com",
  "push.opera.com",
  "cloudmessaging.edge.microsoft.com",
];

export function getWebPushConfig(): PushConfigStatus {
  const publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY ?? "").trim();
  const subjectRaw = (process.env.VAPID_SUBJECT ?? "mailto:ncpbakalia@gmail.com").trim();
  const subject =
    subjectRaw.startsWith("mailto:") || subjectRaw.startsWith("https://")
      ? subjectRaw
      : "mailto:ncpbakalia@gmail.com";

  return {
    isConfigured: Boolean(publicKey && privateKey),
    publicKey: publicKey || null,
    subject,
  };
}

export function getConfiguredWebPush(): { ok: true; client: typeof webpush; publicKey: string } | { ok: false } {
  const publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY ?? "").trim();
  if (!publicKey || !privateKey) {
    return { ok: false };
  }
  const { subject } = getWebPushConfig();
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return { ok: true, client: webpush, publicKey };
}

export function isAllowedPushEndpoint(rawEndpoint: string): boolean {
  try {
    const parsed = new URL(rawEndpoint);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_PUSH_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}

export function hashSubscriptionEndpoint(endpoint: string): string {
  return crypto.createHash("sha256").update(endpoint.trim()).digest("hex").slice(0, 32);
}

export function sanitizePushTargetUrl(rawUrl: string | null | undefined): string {
  const value = (rawUrl ?? "").trim();
  if (!value) return "/";
  // Only allow safe relative same-origin paths (prevents open-redirect / phishing via push)
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) {
    return value.slice(0, 240);
  }
  try {
    const parsed = new URL(value);
    const siteHost = (process.env.NEXT_PUBLIC_SITE_URL ?? DEFAULT_SITE_URL)
      .replace(/^https?:\/\//i, "")
      .replace(/\/.*$/, "")
      .toLowerCase();
    const host = parsed.hostname.toLowerCase();
    if (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      (host === siteHost ||
        host === DEFAULT_SITE_HOST ||
        host === `www.${DEFAULT_SITE_HOST}` ||
        host === "ncpbakalia.vercel.app")
    ) {
      return `${parsed.pathname}${parsed.search}`.slice(0, 240) || "/";
    }
  } catch {
    // Fallback below
  }
  return "/";
}

export function detectPushPlatform(ua: string): "android" | "ios" | "desktop" | "other" {
  const low = ua.toLowerCase();
  if (low.includes("android")) return "android";
  if (low.includes("iphone") || low.includes("ipad") || low.includes("ipod")) return "ios";
  if (low.includes("windows") || low.includes("macintosh") || low.includes("linux") || low.includes("cros")) {
    return "desktop";
  }
  return "other";
}
