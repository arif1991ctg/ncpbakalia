import { connection, NextResponse } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

/**
 * Lightweight health check & Supabase keep-alive endpoint.
 * Triggered periodically by Vercel Cron to prevent Supabase Free tier 7-day auto-pause.
 */
export async function GET() {
  await connection();

  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return NextResponse.json(
      {
        ok: true,
        supabase: "unconfigured",
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  }

  const supabase = createPublicSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, supabase: "client_unavailable" },
      { status: 500 }
    );
  }

  const { error } = await supabase
    .from("site_settings")
    .select("id", { count: "exact", head: true })
    .limit(1);

  if (error) {
    return NextResponse.json(
      { ok: false, supabase: "error", message: error.message },
      { status: 503 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      supabase: "connected",
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
