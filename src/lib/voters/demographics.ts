export type AgeBucketKey =
  | "18-24"
  | "25-34"
  | "35-44"
  | "45-54"
  | "55-64"
  | "65+";

export type GenderFilter = "all" | "male" | "female";

export interface GenderPair {
  m: number;
  f: number;
}

export interface OccupationStatItem {
  occ: string;
  m: number;
  f: number;
}

export interface VoterAreaDemographics {
  area_no: string;
  ward: number;
  area_name: string;
  post_office: string | null;
  post_code: string | null;
  official_total: number;
  official_male: number;
  official_female: number;
  official_hijra: number;
  parsed_total: number;
  parsed_male: number;
  parsed_female: number;
  parsed_hijra: number;
  age_buckets: Record<string, GenderPair>;
  occupations: OccupationStatItem[];
}

export interface VoterDemographicsPayload {
  published_date: string;
  computed_on: string;
  area_count: number;
  official_total: number;
  official_male: number;
  official_female: number;
  official_hijra: number;
  parsed_total: number;
  top_occupations: OccupationStatItem[];
  areas: VoterAreaDemographics[];
}

export const BAKALIA_DEMOGRAPHIC_WARDS = [17, 18, 19, 35] as const;

export const DEMOGRAPHIC_WARD_META: Record<
  number,
  {
    nameBn: string;
    shortBn: string;
    nameEn: string;
    shortEn: string;
    slug: string;
  }
> = {
  17: {
    nameBn: "১৭নং পশ্চিম বাকলিয়া",
    shortBn: "ওয়ার্ড ১৭",
    nameEn: "Ward 17 — West Bakalia",
    shortEn: "Ward 17",
    slug: "17",
  },
  18: {
    nameBn: "১৮নং পূর্ব বাকলিয়া",
    shortBn: "ওয়ার্ড ১৮",
    nameEn: "Ward 18 — East Bakalia",
    shortEn: "Ward 18",
    slug: "18",
  },
  19: {
    nameBn: "১৯নং দক্ষিণ বাকলিয়া",
    shortBn: "ওয়ার্ড ১৯",
    nameEn: "Ward 19 — South Bakalia",
    shortEn: "Ward 19",
    slug: "19",
  },
  35: {
    nameBn: "৩৫নং বক্সিরহাট",
    shortBn: "ওয়ার্ড ৩৫",
    nameEn: "Ward 35 — Bakshirhat",
    shortEn: "Ward 35",
    slug: "35",
  },
};

export const AGE_BUCKET_META: Array<{
  key: AgeBucketKey;
  labelBn: string;
  labelEn: string;
  noteBn: string;
  noteEn: string;
}> = [
  { key: "18-24", labelBn: "১৮–২৪", labelEn: "18–24", noteBn: "নতুন ও তরুণ", noteEn: "New & Young" },
  { key: "25-34", labelBn: "২৫–৩৪", labelEn: "25–34", noteBn: "যুব ভোটার", noteEn: "Youth" },
  { key: "35-44", labelBn: "৩৫–৪৪", labelEn: "35–44", noteBn: "মধ্যবয়সী", noteEn: "Mid-age" },
  { key: "45-54", labelBn: "৪৫–৫৪", labelEn: "45–54", noteBn: "পরিণত", noteEn: "Mature" },
  { key: "55-64", labelBn: "৫৫–৬৪", labelEn: "55–64", noteBn: "জ্যেষ্ঠ", noteEn: "Senior" },
  { key: "65+", labelBn: "৬৫+", labelEn: "65+", noteBn: "প্রবীণ", noteEn: "Elderly" },
];

const OCCUPATION_CLEAN_MAP: Record<string, { bn: string; en: string }> = {
  "গৃহিনী": { bn: "গৃহিণী", en: "Homemaker" },
  "বেসরকারী চাকুরী": { bn: "বেসরকারি চাকরি", en: "Private Service" },
  "ছাত্র/ছাত্রী": { bn: "ছাত্র / ছাত্রী", en: "Student" },
  "শ্রমিক": { bn: "শ্রমিক", en: "Worker / Laborer" },
  "ব্যবসা": { bn: "ব্যবসায়ী", en: "Business" },
  "বেকার": { bn: "কর্মপ্রার্থী / বেকার", en: "Unemployed" },
  "ড্রাইভার": { bn: "ড্রাইভার / চালক", en: "Driver" },
  "মিস্ত্রী": { bn: "মিস্ত্রি / কারিগর", en: "Technician / Artisan" },
  "অন্যান্য": { bn: "অন্যান্য", en: "Others" },
  "দর্জি": { bn: "দর্জি", en: "Tailor" },
  "সরকারী চাকুরী": { bn: "সরকারি চাকরি", en: "Govt. Service" },
  "রিক্সা/ভ্যান চালক": { bn: "রিকশা / ভ্যান চালক", en: "Rickshaw / Van Driver" },
  "শিক্ষ্মীক": { bn: "শিক্ষক / শিক্ষিকা", en: "Teacher" },
  "শিক্ষক": { bn: "শিক্ষক / শিক্ষিকা", en: "Teacher" },
  "দিনমজুর": { bn: "দিনমজুর", en: "Day Laborer" },
  "প্রবাসী": { bn: "প্রবাসী", en: "Expatriate" },
  "কৃষক": { bn: "কৃষক", en: "Farmer" },
  "ডাক্তার": { bn: "চিকিৎসক", en: "Doctor" },
  "আইনজীবী": { bn: "আইনজীবী", en: "Lawyer" },
  "ইঞ্জিনিয়ার": { bn: "প্রকৌশলী", en: "Engineer" },
};

export function normalizeOccupationLabel(raw: string): { bn: string; en: string } {
  const key = (raw ?? "").trim();
  if (OCCUPATION_CLEAN_MAP[key]) return OCCUPATION_CLEAN_MAP[key];
  const cleaned = key.replace(/চাকুরী/g, "চাকরি").replace(/গৃহিনী/g, "গৃহিণী").replace(/শিক্ষ্মীক/g, "শিক্ষক");
  if (OCCUPATION_CLEAN_MAP[cleaned]) return OCCUPATION_CLEAN_MAP[cleaned];
  return { bn: cleaned || "অন্যান্য", en: cleaned || "Others" };
}

export function normalizeAreaNameDisplay(raw: string): string {
  return (raw ?? "")
    .replace(/\u00F6/g, "জ্র")
    .replace(/\u09AF\u09BC/g, "য়")
    .replace(/\u09A1\u09BC/g, "ড়")
    .replace(/\u09A2\u09BC/g, "ঢ়")
    .trim();
}

export function formatIsoDateBnEn(iso: string, lang: "bn" | "en"): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso ?? "").trim());
  if (!m) return iso;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const bnMonths = [
    "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
    "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
  ];
  const enMonths = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  if (monthIdx < 0 || monthIdx > 11) return iso;
  if (lang === "en") return `${day} ${enMonths[monthIdx]} ${year}`;
  const digits = "০১২৩৪৫৬৭৮৯";
  const toBn = (n: number) => String(n).replace(/\d/g, (d) => digits[Number(d)]);
  return `${toBn(day)} ${bnMonths[monthIdx]} ${toBn(year)}`;
}

export interface AggregatedDemographics {
  officialTotal: number;
  officialMale: number;
  officialFemale: number;
  officialHijra: number;
  parsedTotal: number;
  areaCount: number;
  ageRows: Array<{
    key: AgeBucketKey;
    labelBn: string;
    labelEn: string;
    noteBn: string;
    noteEn: string;
    male: number;
    female: number;
    total: number;
    displayCount: number;
  }>;
  unknownAge: number;
  youthTotal: number;
  youthMale: number;
  youthFemale: number;
  largestAgeGroup: {
    key: AgeBucketKey;
    labelBn: string;
    labelEn: string;
    count: number;
    pct: number;
  } | null;
  occupations: Array<{
    key: string;
    labelBn: string;
    labelEn: string;
    male: number;
    female: number;
    total: number;
    displayCount: number;
  }>;
  wardSummaries: Array<{
    ward: number;
    nameBn: string;
    shortBn: string;
    nameEn: string;
    shortEn: string;
    officialTotal: number;
    male: number;
    female: number;
    hijra: number;
    areaCount: number;
    youthTotal: number;
  }>;
  topArea: VoterAreaDemographics | null;
}

export function aggregateDemographics(
  payload: VoterDemographicsPayload,
  filter: {
    ward?: number | null;
    areaNo?: string | null;
    gender?: GenderFilter;
  }
): AggregatedDemographics {
  const gender = filter.gender ?? "all";

  // Ward-level summaries always span all 4 wards so the comparison bar chart stays informative
  const wardMap = new Map<
    number,
    { officialTotal: number; male: number; female: number; hijra: number; areaCount: number; youthTotal: number }
  >();
  for (const w of BAKALIA_DEMOGRAPHIC_WARDS) {
    wardMap.set(w, { officialTotal: 0, male: 0, female: 0, hijra: 0, areaCount: 0, youthTotal: 0 });
  }
  for (const a of payload.areas) {
    const cur = wardMap.get(a.ward) ?? {
      officialTotal: 0,
      male: 0,
      female: 0,
      hijra: 0,
      areaCount: 0,
      youthTotal: 0,
    };
    cur.officialTotal += a.official_total;
    cur.male += a.official_male;
    cur.female += a.official_female;
    cur.hijra += a.official_hijra;
    cur.areaCount += 1;
    const b18 = a.age_buckets["18-24"] ?? { m: 0, f: 0 };
    const b25 = a.age_buckets["25-34"] ?? { m: 0, f: 0 };
    cur.youthTotal += b18.m + b18.f + b25.m + b25.f;
    wardMap.set(a.ward, cur);
  }

  const wardSummaries = BAKALIA_DEMOGRAPHIC_WARDS.map((w) => {
    const meta = DEMOGRAPHIC_WARD_META[w];
    const stat = wardMap.get(w)!;
    return {
      ward: w,
      nameBn: meta.nameBn,
      shortBn: meta.shortBn,
      nameEn: meta.nameEn,
      shortEn: meta.shortEn,
      officialTotal: stat.officialTotal,
      male: stat.male,
      female: stat.female,
      hijra: stat.hijra,
      areaCount: stat.areaCount,
      youthTotal: stat.youthTotal,
    };
  });

  // Filtered subset
  const selectedAreas = payload.areas.filter((a) => {
    if (filter.areaNo) return a.area_no === filter.areaNo;
    if (filter.ward) return a.ward === filter.ward;
    return true;
  });

  let officialTotal = 0;
  let officialMale = 0;
  let officialFemale = 0;
  let officialHijra = 0;
  let parsedTotal = 0;

  const ageAcc = new Map<string, GenderPair>();
  for (const b of AGE_BUCKET_META) ageAcc.set(b.key, { m: 0, f: 0 });
  ageAcc.set("unknown", { m: 0, f: 0 });

  const occAcc = new Map<string, { labelBn: string; labelEn: string; m: number; f: number }>();

  for (const a of selectedAreas) {
    officialTotal += a.official_total;
    officialMale += a.official_male;
    officialFemale += a.official_female;
    officialHijra += a.official_hijra;
    parsedTotal += a.parsed_total;

    for (const [k, pair] of Object.entries(a.age_buckets)) {
      const cur = ageAcc.get(k) ?? { m: 0, f: 0 };
      cur.m += pair?.m ?? 0;
      cur.f += pair?.f ?? 0;
      ageAcc.set(k, cur);
    }

    for (const item of a.occupations ?? []) {
      const norm = normalizeOccupationLabel(item.occ);
      const cur = occAcc.get(norm.bn) ?? {
        labelBn: norm.bn,
        labelEn: norm.en,
        m: 0,
        f: 0,
      };
      cur.m += item.m ?? 0;
      cur.f += item.f ?? 0;
      occAcc.set(norm.bn, cur);
    }
  }

  const pickGender = (m: number, f: number) =>
    gender === "male" ? m : gender === "female" ? f : m + f;

  const ageRows = AGE_BUCKET_META.map((b) => {
    const p = ageAcc.get(b.key) ?? { m: 0, f: 0 };
    return {
      ...b,
      male: p.m,
      female: p.f,
      total: p.m + p.f,
      displayCount: pickGender(p.m, p.f),
    };
  });

  const unk = ageAcc.get("unknown") ?? { m: 0, f: 0 };
  const unknownAge = unk.m + unk.f;

  const youth18 = ageAcc.get("18-24") ?? { m: 0, f: 0 };
  const youth25 = ageAcc.get("25-34") ?? { m: 0, f: 0 };
  const youthMale = youth18.m + youth25.m;
  const youthFemale = youth18.f + youth25.f;
  const youthTotal = youthMale + youthFemale;

  const ageSumForGender = ageRows.reduce((s, r) => s + r.displayCount, 0);
  const largestRow = [...ageRows].sort((a, b) => b.displayCount - a.displayCount)[0];
  const largestAgeGroup =
    largestRow && ageSumForGender > 0
      ? {
          key: largestRow.key,
          labelBn: largestRow.labelBn,
          labelEn: largestRow.labelEn,
          count: largestRow.displayCount,
          pct: Math.round((largestRow.displayCount / ageSumForGender) * 1000) / 10,
        }
      : null;

  const occupations = Array.from(occAcc.entries())
    .map(([key, v]) => ({
      key,
      labelBn: v.labelBn,
      labelEn: v.labelEn,
      male: v.m,
      female: v.f,
      total: v.m + v.f,
      displayCount: pickGender(v.m, v.f),
    }))
    .filter((o) => o.displayCount > 0)
    .sort((a, b) => b.displayCount - a.displayCount)
    .slice(0, 8);

  const topArea =
    selectedAreas.length > 0
      ? [...selectedAreas].sort((a, b) => b.official_total - a.official_total)[0]
      : null;

  return {
    officialTotal,
    officialMale,
    officialFemale,
    officialHijra,
    parsedTotal,
    areaCount: selectedAreas.length,
    ageRows,
    unknownAge,
    youthTotal,
    youthMale,
    youthFemale,
    largestAgeGroup,
    occupations,
    wardSummaries,
    topArea,
  };
}
