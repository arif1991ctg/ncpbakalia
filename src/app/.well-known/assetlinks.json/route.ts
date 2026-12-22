import { NextResponse } from "next/server";

/**
 * Android Digital Asset Links endpoint for Trusted Web Activity (TWA / APK).
 * Set ANDROID_APP_PACKAGE_NAME and ANDROID_APP_SHA256_FINGERPRINTS (comma-separated)
 * in Vercel Environment Variables after generating your signed APK with PWABuilder/Bubblewrap.
 */
export async function GET() {
  const packageName = (
    process.env.ANDROID_APP_PACKAGE_NAME ?? "app.vercel.ncpbakalia.twa"
  ).trim();
  const fingerprints = (process.env.ANDROID_APP_SHA256_FINGERPRINTS ?? "")
    .split(",")
    .map((fp) => fp.trim())
    .filter((fp) => /^[0-9A-Fa-f:]{64,120}$/.test(fp));

  const payload =
    fingerprints.length > 0
      ? [
          {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: {
              namespace: "android_app",
              package_name: packageName,
              sha256_cert_fingerprints: fingerprints,
            },
          },
        ]
      : [];

  return NextResponse.json(payload, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
