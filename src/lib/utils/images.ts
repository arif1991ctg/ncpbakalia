/**
 * Rewrites raw Cloudinary `/image/upload/...` URLs to serve responsive, auto-format,
 * compressed images (e.g. WebP/AVIF at target width) for fast mobile loading.
 */
export function optimizeCloudinaryUrl(
  url: string,
  width: number,
  quality: "auto:eco" | "auto:good" = "auto:good"
): string {
  const clean = url?.trim();
  if (!clean) return "";
  if (!clean.includes("res.cloudinary.com") || !clean.includes("/image/upload/")) {
    return clean;
  }

  // Only inject transforms directly before `/v123456/` or plain path if no transform exists yet
  const marker = "/image/upload/";
  const idx = clean.indexOf(marker);
  if (idx === -1) return clean;

  const after = clean.slice(idx + marker.length);
  // Skip if transform flags already present (e.g. `f_auto` or `w_800`)
  const firstSeg = after.split("/")[0] || "";
  if (firstSeg.includes("_") && !/^v\d+$/.test(firstSeg)) {
    return clean;
  }

  const prefix = clean.slice(0, idx + marker.length);
  return `${prefix}f_auto,q_${quality},w_${width},c_limit/${after}`;
}
