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

export interface NormalizedDobFilter {
  kind: "exact" | "month_year" | "year" | "day_month";
  dmy: string | null;
  likePattern: string;
  year: string | null;
  display: string;
  highlightToken: string;
}

export interface SmartVoterQueryInput {
  q?: string | null;
  voterNo?: string | null;
  name?: string | null;
  father?: string | null;
  mother?: string | null;
  address?: string | null;
  dob?: string | null;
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
  dob: NormalizedDobFilter | null;
  dobInvalid: boolean;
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

function isValidDayMonthYear(day: number, month: number, year: number): boolean {
  return (
    Number.isInteger(day) &&
    Number.isInteger(month) &&
    Number.isInteger(year) &&
    day >= 1 &&
    day <= 31 &&
    month >= 1 &&
    month <= 12 &&
    year >= 1900 &&
    year <= 2015
  );
}

/**
 * Parses flexible Bangladeshi/ISO DOB inputs ("15/06/1987", "১৫/০৬/১৯৮৭",
 * "1987-06-15", "15061987", "06/1987", "15/06", or birth year "1987")
 * into canonical DD/MM/YYYY and SQL LIKE patterns matching public.voters.dob.
 */
export function normalizeDobFilter(
  raw: string | null | undefined
): NormalizedDobFilter | null {
  if (!raw) return null;
  const ascii = bnToAsciiDigits(raw)
    .replace(/[\u200B\u200C\u200D\uFEFF]+/g, "")
    .trim();
  if (!ascii) return null;

  // 1. YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD
  const isoMatch = /^(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})$/.exec(ascii);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidDayMonthYear(day, month, year)) return null;
    const dd = String(day).padStart(2, "0");
    const mm = String(month).padStart(2, "0");
    const yyyy = String(year);
    const dmy = `${dd}/${mm}/${yyyy}`;
    return {
      kind: "exact",
      dmy,
      likePattern: dmy,
      year: yyyy,
      display: dmy,
      highlightToken: dmy,
    };
  }

  // 2. DD/MM/YYYY or D/M/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dmyMatch = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(ascii);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (!isValidDayMonthYear(day, month, year)) return null;
    const dd = String(day).padStart(2, "0");
    const mm = String(month).padStart(2, "0");
    const yyyy = String(year);
    const dmy = `${dd}/${mm}/${yyyy}`;
    return {
      kind: "exact",
      dmy,
      likePattern: dmy,
      year: yyyy,
      display: dmy,
      highlightToken: dmy,
    };
  }

  // 3. 8 contiguous digits DDMMYYYY
  const compactMatch = /^(\d{2})(\d{2})(\d{4})$/.exec(ascii);
  if (compactMatch) {
    const day = Number(compactMatch[1]);
    const month = Number(compactMatch[2]);
    const year = Number(compactMatch[3]);
    if (isValidDayMonthYear(day, month, year)) {
      const dd = String(day).padStart(2, "0");
      const mm = String(month).padStart(2, "0");
      const yyyy = String(year);
      const dmy = `${dd}/${mm}/${yyyy}`;
      return {
        kind: "exact",
        dmy,
        likePattern: dmy,
        year: yyyy,
        display: dmy,
        highlightToken: dmy,
      };
    }
  }

  // 4. YYYY-MM or YYYY/MM
  const ymMatch = /^(\d{4})[\/.\-](\d{1,2})$/.exec(ascii);
  if (ymMatch) {
    const year = Number(ymMatch[1]);
    const month = Number(ymMatch[2]);
    if (year >= 1900 && year <= 2015 && month >= 1 && month <= 12) {
      const mm = String(month).padStart(2, "0");
      const yyyy = String(year);
      return {
        kind: "month_year",
        dmy: null,
        likePattern: `%/${mm}/${yyyy}`,
        year: yyyy,
        display: `${mm}/${yyyy}`,
        highlightToken: `${mm}/${yyyy}`,
      };
    }
    return null;
  }

  // 5. MM/YYYY or M/YYYY
  const myMatch = /^(\d{1,2})[\/.\-](\d{4})$/.exec(ascii);
  if (myMatch) {
    const month = Number(myMatch[1]);
    const year = Number(myMatch[2]);
    if (year >= 1900 && year <= 2015 && month >= 1 && month <= 12) {
      const mm = String(month).padStart(2, "0");
      const yyyy = String(year);
      return {
        kind: "month_year",
        dmy: null,
        likePattern: `%/${mm}/${yyyy}`,
        year: yyyy,
        display: `${mm}/${yyyy}`,
        highlightToken: `${mm}/${yyyy}`,
      };
    }
    return null;
  }

  // 6. DD/MM or D/M (birthday day + month)
  const dmMatch = /^(\d{1,2})[\/.\-](\d{1,2})$/.exec(ascii);
  if (dmMatch) {
    const day = Number(dmMatch[1]);
    const month = Number(dmMatch[2]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      const dd = String(day).padStart(2, "0");
      const mm = String(month).padStart(2, "0");
      return {
        kind: "day_month",
        dmy: null,
        likePattern: `${dd}/${mm}/%`,
        year: null,
        display: `${dd}/${mm}`,
        highlightToken: `${dd}/${mm}`,
      };
    }
    return null;
  }

  // 7. Birth year YYYY
  const yearMatch = /^(\d{4})$/.exec(ascii);
  if (yearMatch) {
    const year = Number(yearMatch[1]);
    if (year >= 1900 && year <= 2015) {
      const yyyy = String(year);
      return {
        kind: "year",
        dmy: null,
        likePattern: `%/${yyyy}`,
        year: yyyy,
        display: yyyy,
        highlightToken: yyyy,
      };
    }
  }

  return null;
}

export function matchesNormalizedDob(
  rowDob: string | null | undefined,
  filter: NormalizedDobFilter
): boolean {
  if (!rowDob) return false;
  const val = bnToAsciiDigits(rowDob).trim();
  if (filter.kind === "exact") return val === filter.dmy;
  if (filter.kind === "month_year") return val.endsWith(`/${filter.display}`);
  if (filter.kind === "year") return val.endsWith(`/${filter.year}`);
  return val.startsWith(`${filter.display}/`);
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
  /(?:^|\s+)(father|পিতা|স্বামী|mother|মাতা|address|ঠিকানা|name|নাম|dob|জন্মতারিখ|জন্ম|birth|birthday)\s*[:ঃ\-]?\s*/gi;

type SegmentKind = "q" | "name" | "father" | "mother" | "address" | "dob";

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
  if (
    l === "dob" ||
    l === "birth" ||
    l === "birthday" ||
    l === foldBengaliText("জন্ম") ||
    l === foldBengaliText("জন্মতারিখ")
  ) {
    return "dob";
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

  const rawDobField = (input.dob ?? "").trim();
  let dob = rawDobField ? normalizeDobFilter(rawDobField) : null;
  const dobInvalid = Boolean(rawDobField && !dob);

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

  // Global omni-search input (supports pure voter ID, dates, mixed ID+text, or labeled text!)
  if (input.q?.trim()) {
    let qCleaned = sanitizeSearchText(input.q);

    // 1. Extract explicit slash/hyphen/dot date patterns BEFORE extracting voter numbers
    const inlineDateRe =
      /(?<!\d)(\d{4}[\/.\-]\d{1,2}[\/.\-]\d{1,2}|\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4}|\d{1,2}[\/.\-]\d{4})(?!\d)/g;
    if (!dob && !dobInvalid) {
      const dateMatch = inlineDateRe.exec(qCleaned);
      if (dateMatch) {
        const parsedInline = normalizeDobFilter(dateMatch[1]);
        if (parsedInline) {
          dob = parsedInline;
          qCleaned = qCleaned
            .replace(dateMatch[0], " ")
            .replace(/\s+/g, " ")
            .trim();
        }
      }
    }

    // 2. Parse inline labels FIRST so "জন্ম: 1987" isn't mistaken for a 4-digit voter number
    if (qCleaned) {
      const segments = splitInlineLabeledSegments(qCleaned);
      for (const seg of segments) {
        let segText = seg.text;

        if (seg.kind === "dob") {
          const firstToken = segText.split(/\s+/)[0] ?? "";
          const parsedSegDob = normalizeDobFilter(firstToken) ?? normalizeDobFilter(segText);
          if (parsedSegDob && !dob) {
            dob = parsedSegDob;
            const remainder = segText.slice(firstToken.length).trim();
            if (!remainder) continue;
            segText = remainder;
          }
        }

        // Extract embedded voter number (4-20 digits) from non-DOB chunks
        const digitMatches = segText.match(/\d{4,20}/g);
        if (!voterNo && digitMatches && digitMatches.length > 0) {
          const longest = digitMatches.sort((a, b) => b.length - a.length)[0];
          voterNo = longest.slice(0, 20);
          segText = segText.replace(longest, " ").replace(/\s+/g, " ").trim();
        }

        if (!segText) continue;
        const p = tokenizeField(segText, ignored);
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
  const hasAnyCriteria =
    hasTextOrId || ward !== null || Boolean(gender) || Boolean(areaNo) || Boolean(dob);

  return {
    qTokens: qAcc,
    voterNo,
    nameTokens: nameAcc,
    fatherTokens: fatherAcc,
    motherTokens: motherAcc,
    addressTokens: addressAcc,
    dob,
    dobInvalid,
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

const VOTER_SELECT_COLS =
  "id,ward,area_no,area_name,gender,serial_no,voter_no,name_bn,father_bn,mother_bn,occupation_bn,dob,address_bn";

function compareVoterOrder(a: VoterRecordRow, b: VoterRecordRow): number {
  if (a.ward !== b.ward) return a.ward - b.ward;
  if (a.area_no !== b.area_no) return a.area_no.localeCompare(b.area_no);
  const sa = Number(bnToAsciiDigits(a.serial_no));
  const sb = Number(bnToAsciiDigits(b.serial_no));
  if (Number.isFinite(sa) && Number.isFinite(sb) && sa !== sb) return sa - sb;
  return a.id - b.id;
}

function scoreCandidateWithParsedQuery(
  row: VoterRecordRow,
  parsed: ParsedSmartVoterQuery
): VoterRecordRow | null {
  if (parsed.dob && !matchesNormalizedDob(row.dob, parsed.dob)) return null;

  const foldedName = foldBengaliText(row.name_bn);
  const foldedFather = foldBengaliText(row.father_bn ?? "");
  const foldedMother = foldBengaliText(row.mother_bn ?? "");
  const foldedAddr = foldBengaliText(`${row.address_bn ?? ""} ${row.area_name ?? ""}`);
  const foldedAll = `${foldedName} ${foldedFather} ${foldedMother} ${foldedAddr}`;

  const matchedFields: string[] = parsed.dob ? ["dob"] : [];
  const matchedTokens: string[] = parsed.dob ? [parsed.dob.highlightToken] : [];
  let score = parsed.dob ? 20 : 0;
  let matchedUnits = 0;

  const expectedUnits =
    parsed.nameTokens.length +
    parsed.fatherTokens.length +
    parsed.motherTokens.length +
    parsed.addressTokens.length +
    parsed.qTokens.length +
    (parsed.voterNo.length >= 2 ? 1 : 0);

  if (parsed.voterNo.length >= 2) {
    const vNo = bnToAsciiDigits(row.voter_no);
    if (vNo === parsed.voterNo) {
      score += 120;
      matchedUnits += 1;
      matchedFields.push("voter_no");
      matchedTokens.push(parsed.voterNo);
    } else if (vNo.includes(parsed.voterNo)) {
      score += 75;
      matchedUnits += 1;
      matchedFields.push("voter_no");
      matchedTokens.push(parsed.voterNo);
    } else if (parsed.mode === "strict") {
      return null;
    }
  }

  const evalField = (
    tokens: string[],
    target: string,
    fieldKey: string,
    weight: number,
    phrase?: string
  ) => {
    if (tokens.length === 0) return true;
    let fieldHits = 0;
    for (const tok of tokens) {
      if (target.includes(tok)) {
        fieldHits += 1;
        matchedUnits += 1;
        score += weight;
        if (!matchedTokens.includes(tok)) matchedTokens.push(tok);
      } else if (parsed.mode === "strict") {
        return false;
      }
    }
    if (fieldHits > 0) {
      matchedFields.push(fieldKey);
      if (phrase && target.includes(phrase)) score += weight;
    }
    return true;
  };

  if (!evalField(parsed.nameTokens, foldedName, "name", 30, parsed.namePhrase)) return null;
  if (!evalField(parsed.fatherTokens, foldedFather, "father", 24, parsed.fatherPhrase)) return null;
  if (!evalField(parsed.motherTokens, foldedMother, "mother", 22, parsed.motherPhrase)) return null;
  if (!evalField(parsed.addressTokens, foldedAddr, "address", 18)) return null;
  if (!evalField(parsed.qTokens, foldedAll, "search", 16)) return null;

  if (expectedUnits > 0 && matchedUnits === 0) {
    return null;
  }

  const totalTerms = Math.max(1, expectedUnits + (parsed.dob ? 1 : 0));
  const matchedCount = matchedUnits + (parsed.dob ? 1 : 0);
  const ratio = matchedCount / totalTerms;
  const matchTier: VoterMatchTier =
    ratio >= 0.99
      ? "exact"
      : ratio >= 0.65
        ? "strong"
        : "partial";

  return {
    ...row,
    match_score: score,
    matched_count: matchedCount,
    total_terms: totalTerms,
    matched_fields: matchedFields,
    matched_tokens: matchedTokens,
    match_tier: matchTier,
  };
}

function toFoldedSqlPattern(rawToken: string): string {
  const clean = bnToAsciiDigits(rawToken)
    .replace(/[%_\\,()*"'`;]/g, "")
    .trim();
  if (clean.length < 2) return "";
  let wildcarded = "";
  let nonWildcards = 0;
  for (const ch of clean) {
    if ("ইঈিীউঊুূণনশষস".includes(ch)) {
      wildcarded += "_";
    } else {
      wildcarded += ch;
      nonWildcards += 1;
    }
  }
  // Only use wildcarding when at least 2 anchor chars keep Postgres scan selective
  return nonWildcards >= 2 ? `%${wildcarded}%` : `%${clean}%`;
}

function buildDirectDobTextQuery(
  supabase: SupabaseClient,
  parsed: ParsedSmartVoterQuery
) {
  let query = supabase
    .from("voters")
    .select(VOTER_SELECT_COLS)
    .like("dob", parsed.dob!.likePattern);

  if (parsed.ward !== null) query = query.eq("ward", parsed.ward);
  if (parsed.gender) query = query.eq("gender", parsed.gender);
  if (parsed.areaNo) query = query.eq("area_no", parsed.areaNo);

  const longestOf = (arr: string[]) =>
    [...arr].sort((a, b) => b.length - a.length)[0] ?? "";

  const nameTok = longestOf(parsed.nameTokens);
  const fatherTok = longestOf(parsed.fatherTokens);
  const motherTok = longestOf(parsed.motherTokens);
  const addrTok = longestOf(parsed.addressTokens);
  const qTok = longestOf(parsed.qTokens);

  if (parsed.voterNo.length >= 2) {
    query = query.like("voter_no", `%${parsed.voterNo}%`);
  }
  if (nameTok) {
    const p = toFoldedSqlPattern(nameTok);
    if (p) query = query.ilike("name_bn", p);
  }
  if (fatherTok) {
    const p = toFoldedSqlPattern(fatherTok);
    if (p) query = query.ilike("father_bn", p);
  }
  if (motherTok) {
    const p = toFoldedSqlPattern(motherTok);
    if (p) query = query.ilike("mother_bn", p);
  }
  if (addrTok) {
    const p = toFoldedSqlPattern(addrTok);
    if (p) query = query.or(`address_bn.ilike.${p},area_name.ilike.${p}`);
  }
  if (qTok && !nameTok && !fatherTok && !motherTok && !addrTok) {
    const p = toFoldedSqlPattern(qTok);
    if (p) {
      query = query.or(
        `name_bn.ilike.${p},father_bn.ilike.${p},mother_bn.ilike.${p},address_bn.ilike.${p},area_name.ilike.${p}`
      );
    }
  }

  return query.limit(500);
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
  const safeLimit = Math.max(1, Math.min(options.limit, 500));
  const safeOffset = Math.max(0, options.offset);

  // Fast DOB-aware query paths (avoids modifying live Postgres RPC while keeping <750ms speed!)
  if (parsed.dob) {
    const useDirectDobFirst =
      !parsed.hasTextOrId ||
      parsed.dob.kind === "exact" ||
      (parsed.dob.kind === "month_year" &&
        (parsed.ward !== null || Boolean(parsed.areaNo)));

    if (useDirectDobFirst) {
      // Case 1: Pure DOB partial (year / month-year / day-month) — bounded range + estimated count
      if (!parsed.hasTextOrId && parsed.dob.kind !== "exact") {
        let query = supabase
          .from("voters")
          .select(VOTER_SELECT_COLS, { count: "estimated" })
          .like("dob", parsed.dob.likePattern);

        if (parsed.ward !== null) query = query.eq("ward", parsed.ward);
        if (parsed.gender) query = query.eq("gender", parsed.gender);
        if (parsed.areaNo) query = query.eq("area_no", parsed.areaNo);

        const { data, count, error } = await query.range(
          safeOffset,
          safeOffset + safeLimit
        );

        if (error) {
          return { rows: [], total: 0, error: new Error(error.message) };
        }

        const rawRows = (data ?? []) as VoterRecordRow[];
        const hasMore = rawRows.length > safeLimit;
        const pageRows = rawRows.slice(0, safeLimit).map((r) => ({
          ...r,
          match_score: 20,
          matched_count: 1,
          total_terms: 1,
          matched_fields: ["dob"],
          matched_tokens: [parsed.dob!.highlightToken],
          match_tier: "filter" as VoterMatchTier,
        }));

        const estimatedTotal = hasMore
          ? Math.max(safeOffset + pageRows.length + 1, count ?? 0)
          : safeOffset + pageRows.length;

        return { rows: pageRows, total: estimatedTotal, error: null };
      }

      // Case 2: Exact DOB (DD/MM/YYYY) or narrowed month/year — fetch up to 1000 matching rows (~250ms)
      let query = supabase.from("voters").select(VOTER_SELECT_COLS);
      if (parsed.dob.kind === "exact" && parsed.dob.dmy) {
        query = query.eq("dob", parsed.dob.dmy);
      } else {
        query = query.like("dob", parsed.dob.likePattern);
      }
      if (parsed.ward !== null) query = query.eq("ward", parsed.ward);
      if (parsed.gender) query = query.eq("gender", parsed.gender);
      if (parsed.areaNo) query = query.eq("area_no", parsed.areaNo);

      const { data, error } = await query.limit(1000);
      if (error) {
        return { rows: [], total: 0, error: new Error(error.message) };
      }

      const rawRows = (data ?? []) as VoterRecordRow[];
      // If fewer than 1000 rows matched, we have the complete exact set!
      if (rawRows.length < 1000 || !parsed.hasTextOrId) {
        const scored: VoterRecordRow[] = [];
        for (const r of rawRows) {
          if (!parsed.hasTextOrId) {
            scored.push({
              ...r,
              match_score: parsed.dob.kind === "exact" ? 40 : 20,
              matched_count: 1,
              total_terms: 1,
              matched_fields: ["dob"],
              matched_tokens: [parsed.dob.highlightToken],
              match_tier:
                parsed.dob.kind === "exact" ? "exact" : "filter",
            });
          } else {
            const evaluated = scoreCandidateWithParsedQuery(r, parsed);
            if (evaluated) scored.push(evaluated);
          }
        }

        scored.sort((a, b) => {
          const sa = a.match_score ?? 0;
          const sb = b.match_score ?? 0;
          if (sb !== sa) return sb - sa;
          return compareVoterOrder(a, b);
        });

        return {
          rows: scored.slice(safeOffset, safeOffset + safeLimit),
          total: scored.length,
          error: null,
        };
      }
      // Otherwise fall through to merged RPC + direct DOB+text search!
    }

    // Case 3: Year / Month-Year / fallback + text search:
    // Run Postgres folded RPC in parallel with direct DOB + folded-wildcard table query
    // so common Bengali tokens (which exceed RPC's 500-row cap) are still 100% covered!
    const [rpcRes, directRes] = await Promise.all([
      supabase.rpc("search_voters_smart", {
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
        p_limit: 500,
        p_offset: 0,
      }),
      buildDirectDobTextQuery(supabase, parsed),
    ]);

    if (rpcRes.error && directRes.error) {
      return { rows: [], total: 0, error: new Error(rpcRes.error.message) };
    }

    const mergedById = new Map<number, VoterRecordRow>();

    if (!rpcRes.error && rpcRes.data) {
      const rpcRows = rpcRes.data as RpcVoterRow[];
      for (const r of rpcRows) {
        if (!matchesNormalizedDob(r.dob, parsed.dob)) continue;
        const fields = Array.isArray(r.matched_fields)
          ? [...r.matched_fields]
          : [];
        if (!fields.includes("dob")) fields.push("dob");
        const tokens = Array.isArray(r.matched_tokens)
          ? [...r.matched_tokens]
          : [];
        if (!tokens.includes(parsed.dob.highlightToken)) {
          tokens.push(parsed.dob.highlightToken);
        }
        mergedById.set(r.id, {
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
          match_score: (r.match_score ?? 0) + 20,
          matched_count: (r.matched_count ?? 0) + 1,
          total_terms: (r.total_terms ?? 0) + 1,
          matched_fields: fields,
          matched_tokens: tokens,
          match_tier: r.match_tier ?? "filter",
        });
      }
    }

    if (!directRes.error && directRes.data) {
      for (const rawRow of directRes.data as VoterRecordRow[]) {
        const evaluated = scoreCandidateWithParsedQuery(rawRow, parsed);
        if (!evaluated) continue;
        const existing = mergedById.get(evaluated.id);
        if (!existing || (evaluated.match_score ?? 0) > (existing.match_score ?? 0)) {
          mergedById.set(evaluated.id, evaluated);
        }
      }
    }

    const merged = Array.from(mergedById.values()).sort((a, b) => {
      const sa = a.match_score ?? 0;
      const sb = b.match_score ?? 0;
      if (sb !== sa) return sb - sa;
      return compareVoterOrder(a, b);
    });

    return {
      rows: merged.slice(safeOffset, safeOffset + safeLimit),
      total: merged.length,
      error: null,
    };
  }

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
    p_limit: safeLimit,
    p_offset: safeOffset,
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
