/**
 * Resolves the trusted client IP prioritizing Vercel's edge-stamped
 * `x-vercel-forwarded-for` header before generic proxy headers so external
 * callers cannot bypass rate limits by forging `cf-connecting-ip` or XFF.
 */
export function getTrustedClientIp(
  headers: Headers,
  fallback = "unknown"
): string {
  const candidates = [
    headers.get("x-vercel-forwarded-for"),
    headers.get("x-real-ip"),
    headers.get("x-forwarded-for"),
    headers.get("cf-connecting-ip"),
    headers.get("true-client-ip"),
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    const first = raw.split(",")[0]?.trim();
    if (first) {
      return first.replace(/^::ffff:/i, "").slice(0, 64);
    }
  }

  return fallback;
}
