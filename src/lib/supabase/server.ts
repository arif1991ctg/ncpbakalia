import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "./config";

/**
 * Cookie-aware Supabase server client for authenticated Admin sessions and Server Actions.
 * Must be called inside <Suspense>, Server Actions, or Route Handlers.
 */
export async function createServerSupabaseClient() {
  const { url, anonKey, isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component render where setting cookies is not allowed.
          // proxy.ts refreshes auth cookies before rendering.
        }
      },
    },
  });
}
