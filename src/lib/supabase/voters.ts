import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface VoterAreaRow {
  area_no: string;
  ward: number;
  area_name: string;
  post_office: string | null;
  post_code: string | null;
  total_voters: number;
  male_voters: number;
  female_voters: number;
  hijra_voters: number;
  published_date: string;
}

export interface VoterRecordRow {
  id: number;
  ward: number;
  area_no: string;
  area_name: string;
  gender: "male" | "female" | "hijra";
  serial_no: string;
  voter_no: string;
  name_bn: string;
  father_bn: string | null;
  mother_bn: string | null;
  occupation_bn: string | null;
  dob: string | null;
  address_bn: string | null;
}

let cachedClient: SupabaseClient | null = null;

export function getVoterSupabaseConfig() {
  const url = (process.env.SUPABASE_URL ?? "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  return {
    isConfigured: Boolean(url && serviceKey),
    url,
  };
}

export function getVoterSupabaseClient(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL ?? "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!url || !serviceKey) return null;
  if (!cachedClient) {
    cachedClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export function bnToAsciiDigits(input: string): string {
  let out = "";
  for (const ch of input) {
    const idx = BN_DIGITS.indexOf(ch);
    out += idx >= 0 ? String(idx) : ch;
  }
  return out;
}

export function sanitizeSearchText(raw: string): string {
  return bnToAsciiDigits(raw)
    .replace(/[\u09AF]\u09BC/g, "য়")
    .replace(/[\u09A1]\u09BC/g, "ড়")
    .replace(/[\u09A2]\u09BC/g, "ঢ়")
    .replace(/[%*,()\\"'`;]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

export function normalizeVoterNoInput(raw: string): string {
  return bnToAsciiDigits(raw).replace(/\D/g, "").slice(0, 20);
}

export function normalizeWardFilter(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const digits = bnToAsciiDigits(raw).replace(/\D/g, "");
  const num = Number(digits);
  if (num === 17 || num === 18 || num === 19 || num === 35) return num;
  return null;
}

export function normalizeGenderFilter(
  raw: string | null | undefined
): "male" | "female" | "hijra" | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === "male" || v === "female" || v === "hijra") return v;
  return null;
}
