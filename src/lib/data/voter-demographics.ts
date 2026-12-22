import { cacheLife, cacheTag } from "next/cache";
import { getVoterSupabaseClient, getVoterSupabaseConfig } from "@/lib/supabase/voters";
import {
  normalizeAreaNameDisplay,
  type VoterDemographicsPayload,
} from "@/lib/voters/demographics";

const DEMOGRAPHICS_CACHE_PROFILE = {
  stale: 3600,
  revalidate: 86400,
  expire: 604800,
};

async function readCachedDemographics(): Promise<VoterDemographicsPayload | null> {
  "use cache";
  cacheLife(DEMOGRAPHICS_CACHE_PROFILE);
  cacheTag("public-voter-stats");

  const supabase = getVoterSupabaseClient();
  if (!supabase) return null;

  // Fast 1-row precomputed snapshot read (<10 ms); fallback to live RPC if empty
  const snap = await supabase
    .from("voter_demographics_cache")
    .select("payload")
    .eq("id", 1)
    .maybeSingle();

  let rawPayload = snap.data?.payload as VoterDemographicsPayload | undefined;

  if (!rawPayload) {
    const rpc = await supabase.rpc("get_public_voter_demographics");
    if (rpc.error || !rpc.data) return null;
    rawPayload = rpc.data as VoterDemographicsPayload;
  }

  return {
    ...rawPayload,
    areas: (rawPayload.areas ?? []).map((a) => ({
      ...a,
      area_name: normalizeAreaNameDisplay(a.area_name),
    })),
  };
}

export async function getPublicVoterDemographics(): Promise<VoterDemographicsPayload | null> {
  if (!getVoterSupabaseConfig().isConfigured) return null;
  try {
    return await readCachedDemographics();
  } catch {
    return null;
  }
}
