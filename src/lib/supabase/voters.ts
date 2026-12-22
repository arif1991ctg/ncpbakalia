import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type VoterMatchTier = "exact" | "strong" | "partial" | "fuzzy" | "filter";
export type VoterSearchMode = "smart" | "strict";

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
  match_score?: number;
  matched_count?: number;
  total_terms?: number;
  matched_fields?: string[];
  matched_tokens?: string[];
  match_tier?: VoterMatchTier;
}

export interface SmartVoterQueryInput {
  q?: string | null;
  voterNo?: string | null;
  name?: string | null;
  father?: string | null;
  mother?: string | null;
  address?: string | null;
  ward?: string | number | null;
  gender?: string | null;
  areaNo?: string | null;
  mode?: string | null;
}

export interface ParsedSmartVoterQuery {
  qTokens: string[];
  voterNo: string;
  nameTokens: string[];
  fatherTokens: string[];
  motherTokens: string[];
  addressTokens: string[];
  namePhrase: string;
  fatherPhrase: string;
  motherPhrase: string;
  ignoredHonorifics: string[];
  ward: number | null;
  gender: "male" | "female" | "hijra" | null;
  areaNo: string;
  mode: VoterSearchMode;
  hasTextOrId: boolean;
  hasAnyCriteria: boolean;
  totalTerms: number;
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

/**
 * Mirrors public.bn_fold() in Postgres so TS tokenization & UI highlighting
 * match database matching character-for-character.
 */
export function foldBengaliText(input: string): string {
  const normalized = bnToAsciiDigits(input ?? "")
    .replace(/\u09AF\u09BC/g, "য়")
    .replace(/\u09A1\u09BC/g, "ড়")
    .replace(/\u09A2\u09BC/g, "ঢ়")
    .replace(/[\u200B\u200C\u200D\uFEFF]+/g, "");

  return normalized
    .replace(/ঈ/g, "ই")
    .replace(/ী/g, "ি")
    .replace(/ঊ/g, "উ")
    .replace(/ূ/g, "ু")
    .replace(/ণ/g, "ন")
    .replace(/[শষ]/g, "স")
    .toLowerCase();
}

export function sanitizeSearchText(raw: string): string {
  return bnToAsciiDigits(raw)
    .replace(/\u09AF\u09BC/g, "য়")
    .replace(/\u09A1\u09BC/g, "ড়")
    .replace(/\u09A2\u09BC/g, "ঢ়")
    .replace(/[\u200B\u200C\u200D\uFEFF]+/g, "")
    .replace(/[%*,()\\"'`;_]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

export function normalizeVoterNoInput(raw: string): string {
  return bnToAsciiDigits(raw).replace(/\D/g, "").slice(0, 20);
}

export function normalizeWardFilter(
  raw: string | number | null | undefined
): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const digits = bnToAsciiDigits(String(raw)).replace(/\D/g, "");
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

export function normalizeSearchMode(
  raw: string | null | undefined
): VoterSearchMode {
  return raw?.trim().toLowerCase() === "strict" ? "strict" : "smart";
}

// Common Bangladeshi honorifics & label noise words that differ wildly across EC PDFs
const HONORIFIC_STOPWORDS = new Set(
  [
    "মোঃ",
    "মো:",
    "মো.",
    "মো",
    "মোহাঃ",
    "মোহা:",
    "মোহা.",
    "মোহা",
    "মোহাম্মদ",
    "মোহম্মদ",
    "মুহাম্মদ",
    "মুহম্মদ",
    "মুহাঃ",
    "মুঃ",
    "মোসাঃ",
    "মোসা:",
    "মোসা.",
    "মোসা",
    "মোসাম্মৎ",
    "মোসম্মৎ",
    "মোছাঃ",
    "মোছা:",
    "মোছা.",
    "মোছা",
    "মোছাম্মৎ",
    "মোছামৎ",
    "মিসেস",
    "মিস্টার",
    "মৃত",
    "মরহুম",
    "মরহুমা",
    "হাজী",
    "হাজি",
    "আলহাজ্ব",
    "আলহাজ",
    "ডাঃ",
    "ডা:",
    "ড.",
    "ইঞ্জিঃ",
    "ইঞ্জিনিয়ার",
    "মাওঃ",
    "মাওলানা",
    "হাফেজ",
    "পিতা",
    "মাতা",
    "স্বামী",
    "নাম",
    "ঠিকানা",
    "ওয়ার্ড",
    "father",
    "mother",
    "husband",
    "name",
    "address",
    "ward",
    "md",
    "mohammad",
    "muhammad",
    "mst",
    "mrs",
    "mr",
    "late",
  ].map((w) => foldBengaliText(w.replace(/[:ঃ.\-]/g, "")))
);

function tokenizeField(raw: string, ignored: Set<string>, maxTokens = 6) {
  const cleaned = sanitizeSearchText(raw);
  if (!cleaned) return { tokens: [] as string[], phrase: "" };

  const rawWords = cleaned
    .split(/[\s,;/|।]+/)
    .map((w) => w.replace(/^[:ঃ.\-]+|[:ঃ.\-]+$/g, "").trim())
    .filter(Boolean);

  const meaningful: string[] = [];
  const allFolded: string[] = [];

  for (const w of rawWords) {
    const folded = foldBengaliText(w.replace(/[:ঃ.\-]+/g, "")).trim();
    if (folded.length < 2) continue;
    allFolded.push(folded);
    if (HONORIFIC_STOPWORDS.has(folded)) {
      ignored.add(w);
      continue;
    }
    meaningful.push(folded);
  }

  // Fallback to raw tokens if user ONLY typed an honorific (e.g. "মোহাম্মদ")
  const chosen = meaningful.length > 0 ? meaningful : allFolded;
  if (meaningful.length === 0) {
    for (const w of rawWords) ignored.delete(w);
  }
  const deduped = Array.from(new Set(chosen)).slice(0, maxTokens);
  return {
    tokens: deduped,
    phrase: deduped.length >= 2 ? deduped.join(" ") : "",
  };
}

// Inline labeled query parser so pasting "মোঃ আরিফ মাঈনুদ্দীন father মোঃ আকবর আলী"
// into the single omni-search box cleanly boosts name vs father fields!
const INLINE_LABEL_RE =
  /(?:^|\s+)(father|পিতা|স্বামী|mother|মাতা|address|ঠিকানা|name|নাম)\s*[:ঃ\-]?\s*/gi;

type SegmentKind = "q" | "name" | "father" | "mother" | "address";

function mapInlineLabel(label: string): SegmentKind {
  const l = foldBengaliText(label);
  if (l === "father" || l === foldBengaliText("পিতা") || l === foldBengaliText("স্বামী")) {
    return "father";
  }
  if (l === "mother" || l === foldBengaliText("মাতা")) {
    return "mother";
  }
  if (l === "address" || l === foldBengaliText("ঠিকানা")) {
    return "address";
  }
  if (l === "name" || l === foldBengaliText("নাম")) {
    return "name";
  }
  return "q";
}

function splitInlineLabeledSegments(
  rawQ: string
): Array<{ kind: SegmentKind; text: string }> {
  const cleaned = sanitizeSearchText(rawQ);
  if (!cleaned) return [];

  const matches = [...cleaned.matchAll(INLINE_LABEL_RE)];
  if (matches.length === 0) {
    return [{ kind: "q", text: cleaned }];
  }

  const segments: Array<{ kind: SegmentKind; text: string }> = [];
  const firstIdx = matches[0].index ?? 0;
  if (firstIdx > 0) {
    const before = cleaned.slice(0, firstIdx).trim();
    if (before) {
      // Text before an explicit father/mother label is almost always the voter's name
      const firstKind = mapInlineLabel(matches[0][1]);
      segments.push({
        kind: firstKind === "father" || firstKind === "mother" ? "name" : "q",
        text: before,
      });
    }
  }

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? cleaned.length) : cleaned.length;
    const chunk = cleaned.slice(start, end).trim();
    if (chunk) {
      segments.push({ kind: mapInlineLabel(m[1]), text: chunk });
    }
  }

  return segments;
}

export function buildSmartVoterQuery(
  input: SmartVoterQueryInput
): ParsedSmartVoterQuery {
  const ignored = new Set<string>();
  const ward = normalizeWardFilter(input.ward);
  const gender = normalizeGenderFilter(input.gender);
  const areaNo = String(input.areaNo ?? "").replace(/\D/g, "").slice(0, 12);
  const mode = normalizeSearchMode(input.mode);

  let voterNo = normalizeVoterNoInput(input.voterNo ?? "");
  const nameAcc: string[] = [];
  const fatherAcc: string[] = [];
  const motherAcc: string[] = [];
  const addressAcc: string[] = [];
  const qAcc: string[] = [];

  let namePhrase = "";
  let fatherPhrase = "";
  let motherPhrase = "";

  const pushUnique = (target: string[], items: string[], max = 6) => {
    for (const item of items) {
      if (target.length >= max) break;
      if (!target.includes(item)) target.push(item);
    }
  };

  // Dedicated structured fields
  if (input.name?.trim()) {
    const p = tokenizeField(input.name, ignored);
    pushUnique(nameAcc, p.tokens);
    namePhrase = p.phrase;
  }
  if (input.father?.trim()) {
    const p = tokenizeField(input.father, ignored);
    pushUnique(fatherAcc, p.tokens);
    fatherPhrase = p.phrase;
  }
  if (input.mother?.trim()) {
    const p = tokenizeField(input.mother, ignored);
    pushUnique(motherAcc, p.tokens);
    motherPhrase = p.phrase;
  }
  if (input.address?.trim()) {
    const p = tokenizeField(input.address, ignored);
    pushUnique(addressAcc, p.tokens);
  }

  // Global omni-search input (supports pure voter ID, mixed ID+text, or labeled text!)
  if (input.q?.trim()) {
    const qCleaned = sanitizeSearchText(input.q);
    // Extract embedded voter number if 4+ consecutive digits present
    const digitMatches = qCleaned.match(/\d{4,20}/g);
    let qWithoutId = qCleaned;
    if (!voterNo && digitMatches && digitMatches.length > 0) {
      const longest = digitMatches.sort((a, b) => b.length - a.length)[0];
      voterNo = longest.slice(0, 20);
      qWithoutId = qCleaned.replace(longest, " ").replace(/\s+/g, " ").trim();
    }

    if (qWithoutId) {
      const segments = splitInlineLabeledSegments(qWithoutId);
      for (const seg of segments) {
        const p = tokenizeField(seg.text, ignored);
        if (seg.kind === "name") {
          pushUnique(nameAcc, p.tokens);
          if (!namePhrase && p.phrase) namePhrase = p.phrase;
        } else if (seg.kind === "father") {
          pushUnique(fatherAcc, p.tokens);
          if (!fatherPhrase && p.phrase) fatherPhrase = p.phrase;
        } else if (seg.kind === "mother") {
          pushUnique(motherAcc, p.tokens);
          if (!motherPhrase && p.phrase) motherPhrase = p.phrase;
        } else if (seg.kind === "address") {
          pushUnique(addressAcc, p.tokens);
        } else {
          pushUnique(qAcc, p.tokens);
        }
      }
    }
  }

  const totalTerms =
    qAcc.length +
    nameAcc.length +
    fatherAcc.length +
    motherAcc.length +
    addressAcc.length +
    (voterNo.length >= 2 ? 1 : 0);

  const hasTextOrId = totalTerms > 0;
  const hasAnyCriteria = hasTextOrId || ward !== null || Boolean(gender) || Boolean(areaNo);

  return {
    qTokens: qAcc,
    voterNo,
    nameTokens: nameAcc,
    fatherTokens: fatherAcc,
    motherTokens: motherAcc,
    addressTokens: addressAcc,
    namePhrase,
    fatherPhrase,
    motherPhrase,
    ignoredHonorifics: Array.from(ignored).slice(0, 6),
    ward,
    gender,
    areaNo,
    mode,
    hasTextOrId,
    hasAnyCriteria,
    totalTerms,
  };
}

interface RpcVoterRow extends VoterRecordRow {
  total_count: number | string;
}

export async function runSmartVoterSearch(
  supabase: SupabaseClient,
  parsed: ParsedSmartVoterQuery,
  options: { limit: number; offset: number }
): Promise<{
  rows: VoterRecordRow[];
  total: number;
  error: Error | null;
}> {
  const { data, error } = await supabase.rpc("search_voters_smart", {
    p_q_tokens: parsed.qTokens,
    p_voter_no: parsed.voterNo,
    p_name_tokens: parsed.nameTokens,
    p_father_tokens: parsed.fatherTokens,
    p_mother_tokens: parsed.motherTokens,
    p_address_tokens: parsed.addressTokens,
    p_name_phrase: parsed.namePhrase,
    p_father_phrase: parsed.fatherPhrase,
    p_mother_phrase: parsed.motherPhrase,
    p_ward: parsed.ward,
    p_gender: parsed.gender,
    p_area_no: parsed.areaNo || null,
    p_mode: parsed.mode,
    p_limit: Math.max(1, Math.min(options.limit, 500)),
    p_offset: Math.max(0, options.offset),
  });

  if (error) {
    return { rows: [], total: 0, error: new Error(error.message) };
  }

  const rpcRows = (data ?? []) as RpcVoterRow[];
  const total = rpcRows.length > 0 ? Number(rpcRows[0].total_count ?? rpcRows.length) : 0;
  const rows: VoterRecordRow[] = rpcRows.map((r) => ({
    id: r.id,
    ward: r.ward,
    area_no: r.area_no,
    area_name: r.area_name,
    gender: r.gender,
    serial_no: r.serial_no,
    voter_no: r.voter_no,
    name_bn: r.name_bn,
    father_bn: r.father_bn,
    mother_bn: r.mother_bn,
    occupation_bn: r.occupation_bn,
    dob: r.dob,
    address_bn: r.address_bn,
    match_score: r.match_score,
    matched_count: r.matched_count,
    total_terms: r.total_terms,
    matched_fields: r.matched_fields ?? [],
    matched_tokens: r.matched_tokens ?? [],
    match_tier: r.match_tier ?? "filter",
  }));

  return { rows, total, error: null };
}

/**
 * Safely splits original Bengali text into highlighted / plain segments
 * using folded index mapping (so "মাইনুদ্দিন" highlights "মাঈনুদ্দীন" and "আলি" highlights "আলী").
 */
export function getFoldedHighlightSegments(
  text: string | null | undefined,
  tokens: string[] | undefined
): Array<{ text: string; hit: boolean }> {
  const src = text ?? "";
  if (!src || !tokens || tokens.length === 0) {
    return [{ text: src, hit: false }];
  }

  const cleanTokens = Array.from(
    new Set(
      tokens
        .map((t) => foldBengaliText(t).trim())
        .filter((t) => t.length >= 2)
    )
  ).sort((a, b) => b.length - a.length);

  if (cleanTokens.length === 0) {
    return [{ text: src, hit: false }];
  }

  // Build folded string alongside original start/end char positions
  const foldedChars: string[] = [];
  const origStarts: number[] = [];
  const origEnds: number[] = [];

  for (let i = 0; i < src.length; ) {
    // Handle decomposed nukta pairs (2 code units -> 1 folded char)
    const pair = src.slice(i, i + 2);
    if (pair === "\u09AF\u09BC" || pair === "\u09A1\u09BC" || pair === "\u09A2\u09BC") {
      const f = foldBengaliText(pair);
      if (f) {
        foldedChars.push(f);
        origStarts.push(i);
        origEnds.push(i + 2);
      }
      i += 2;
      continue;
    }
    const ch = src[i];
    const f = foldBengaliText(ch);
    if (f) {
      foldedChars.push(f);
      origStarts.push(i);
      origEnds.push(i + 1);
    }
    i += 1;
  }

  const folded = foldedChars.join("");
  const hitMask = new Array<boolean>(src.length).fill(false);
  let anyHit = false;

  for (const tok of cleanTokens) {
    let from = 0;
    while (from <= folded.length - tok.length) {
      const idx = folded.indexOf(tok, from);
      if (idx === -1) break;
      const startOrig = origStarts[idx];
      const endOrig = origEnds[idx + tok.length - 1];
      for (let k = startOrig; k < endOrig; k++) {
        hitMask[k] = true;
      }
      anyHit = true;
      from = idx + 1;
    }
  }

  if (!anyHit) return [{ text: src, hit: false }];

  const segments: Array<{ text: string; hit: boolean }> = [];
  let runStart = 0;
  let runHit = hitMask[0];
  for (let i = 1; i < src.length; i++) {
    if (hitMask[i] !== runHit) {
      segments.push({ text: src.slice(runStart, i), hit: runHit });
      runStart = i;
      runHit = hitMask[i];
    }
  }
  segments.push({ text: src.slice(runStart), hit: runHit });
  return segments;
}
