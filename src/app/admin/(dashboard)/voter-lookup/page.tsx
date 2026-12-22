import React from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { requirePermission } from "@/lib/data/admin-auth";
import {
  getVoterSupabaseClient,
  getVoterSupabaseConfig,
  type VoterAreaRow,
} from "@/lib/supabase/voters";
import { VoterLookupClient } from "@/components/admin/VoterLookupClient";

export const metadata: Metadata = {
  title: "ভোটার তালিকা যাচাই",
  robots: { index: false, follow: false },
};

export default async function AdminVoterLookupPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    voterNo?: string;
    name?: string;
    father?: string;
    mother?: string;
    address?: string;
    dob?: string;
    ward?: string;
  }>;
}) {
  await connection();
  await requirePermission("voter_list");

  const sp = await searchParams;
  const isConfigured = getVoterSupabaseConfig().isConfigured;
  let areas: VoterAreaRow[] = [];

  if (isConfigured) {
    const supabase = getVoterSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from("voter_areas")
        .select("*")
        .order("ward", { ascending: true })
        .order("area_no", { ascending: true });
      areas = (data ?? []) as VoterAreaRow[];
    }
  }

  return (
    <VoterLookupClient
      isConfigured={isConfigured}
      areas={areas}
      initialParams={{
        q: sp?.q,
        voterNo: sp?.voterNo,
        name: sp?.name,
        father: sp?.father,
        mother: sp?.mother,
        address: sp?.address,
        dob: sp?.dob,
        ward: sp?.ward,
      }}
    />
  );
}
