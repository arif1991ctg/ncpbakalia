import { NextResponse } from "next/server";
import { getWebPushConfig } from "@/lib/push/config";

export async function GET() {
  const cfg = getWebPushConfig();
  return NextResponse.json(
    {
      configured: cfg.isConfigured,
      publicKey: cfg.publicKey,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}
