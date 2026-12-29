import { cacheLife, cacheTag } from "next/cache";
import { toBengaliDigits } from "@/lib/utils/bengali";

export type WisdomType = "quran" | "hadith";

export interface WisdomEntry {
  id: string;
  type: WisdomType;
  topicBn: string;
  topicEn: string;
  bangla: string;
  referenceBn: string;
  referenceEn: string;
  gradeBn?: string;
  sourceName: string;
  sourceUrl: string;
}

export interface DailyWisdomBundle {
  dateKey: string;
  quran: WisdomEntry;
  hadith: WisdomEntry;
}

interface CuratedQuranSpec {
  key: string;
  topicBn: string;
  topicEn: string;
}

interface CuratedHadithSpec {
  id: string;
  topicBn: string;
  topicEn: string;
}

// Curated self-contained daily-life verses (verified with Taisirul Quran)
export const DAILY_QURAN_POOL: CuratedQuranSpec[] = [
  { key: "94:6", topicBn: "ধৈর্য ও আশাবাদ", topicEn: "Patience & Hope" },
  { key: "2:286", topicBn: "সহনশীলতা ও দোয়া", topicEn: "Mercy & Resilience" },
  { key: "2:153", topicBn: "ধৈর্য ও নামাজ", topicEn: "Patience & Prayer" },
  { key: "13:28", topicBn: "অন্তরের প্রশান্তি", topicEn: "Peace of Heart" },
  { key: "16:90", topicBn: "ন্যায়বিচার ও সদাচরণ", topicEn: "Justice & Kindness" },
  { key: "17:23", topicBn: "পিতা-মাতার সম্মান", topicEn: "Respect for Parents" },
  { key: "25:63", topicBn: "বিনয় ও শান্তি", topicEn: "Humility & Peace" },
  { key: "31:18", topicBn: "অহংকার বর্জন", topicEn: "Avoiding Arrogance" },
  { key: "3:134", topicBn: "ক্রোধ সংবরণ ও ক্ষমা", topicEn: "Forgiveness & Charity" },
  { key: "3:139", topicBn: "দৃঢ় মনোবল", topicEn: "Courage & Faith" },
  { key: "4:135", topicBn: "সত্য ও ন্যায়বিচার", topicEn: "Standing for Justice" },
  { key: "5:8", topicBn: "ইনসাফ প্রতিষ্ঠা", topicEn: "Upholding Fairness" },
  { key: "39:53", topicBn: "আশা ও ক্ষমা", topicEn: "Hope & Forgiveness" },
  { key: "65:3", topicBn: "আল্লাহর ওপর ভরসা", topicEn: "Trust in Allah" },
  { key: "14:7", topicBn: "কৃতজ্ঞতা ও বরকত", topicEn: "Gratitude" },
  { key: "2:201", topicBn: "দুনিয়া ও আখিরাতের কল্যাণ", topicEn: "Balanced Prayer" },
  { key: "49:11", topicBn: "পারস্পরিক সম্মান", topicEn: "Mutual Respect" },
  { key: "49:12", topicBn: "অনুমান ও গীবত বর্জন", topicEn: "Avoiding Backbiting" },
  { key: "49:10", topicBn: "ভ্রাতৃত্ব ও মীমাংসা", topicEn: "Brotherhood & Peace" },
  { key: "41:34", topicBn: "উত্তম আচরণে মন্দ দূর", topicEn: "Repelling Evil with Good" },
  { key: "17:53", topicBn: "সুন্দর ও সংযত কথা", topicEn: "Kind Speech" },
  { key: "17:36", topicBn: "সত্যতা ও দায়িত্বশীলতা", topicEn: "Accountability" },
  { key: "4:58", topicBn: "আমানত ও ন্যায়পরায়ণতা", topicEn: "Trustworthiness" },
  { key: "2:263", topicBn: "সুন্দর কথা ও ক্ষমা", topicEn: "Kind Words Over Charity" },
  { key: "2:195", topicBn: "জনকল্যাণ ও সৎকর্ম", topicEn: "Doing Good" },
  { key: "2:186", topicBn: "দোয়া কবুলের আশ্বাস", topicEn: "Nearness in Prayer" },
  { key: "3:159", topicBn: "কোমলতা ও পরামর্শ", topicEn: "Gentleness & Consultation" },
  { key: "3:173", topicBn: "অটল বিশ্বাস", topicEn: "Reliance in Hardship" },
  { key: "3:200", topicBn: "ধৈর্য ও অবিচলতা", topicEn: "Steadfastness" },
  { key: "7:199", topicBn: "ক্ষমাশীলতা ও প্রজ্ঞা", topicEn: "Forgiveness & Wisdom" },
  { key: "8:46", topicBn: "ঐক্য ও সংহতি", topicEn: "Unity & Patience" },
  { key: "13:11", topicBn: "আত্ম-পরিবর্তনের চেষ্টা", topicEn: "Self-Improvement" },
  { key: "16:97", topicBn: "সৎকর্ম ও উত্তম জীবন", topicEn: "Good Life" },
  { key: "28:77", topicBn: "সমাজকল্যাণ ও ভারসাম্য", topicEn: "Seeking Goodness" },
  { key: "31:19", topicBn: "সংযত চলাফেরা ও কণ্ঠ", topicEn: "Modesty in Conduct" },
  { key: "33:70", topicBn: "সঠিক ও সত্য কথা", topicEn: "Truthful Speech" },
  { key: "42:40", topicBn: "ক্ষমা ও সংশোধন", topicEn: "Pardon & Reconciliation" },
  { key: "49:6", topicBn: "সংবাদ যাচাই", topicEn: "Verifying Information" },
  { key: "49:13", topicBn: "মানবসমতা ও মর্যাদা", topicEn: "Human Equality" },
  { key: "55:60", topicBn: "উত্তমের প্রতিদান", topicEn: "Reward for Goodness" },
  { key: "59:18", topicBn: "আত্মসমালোচনা ও সচেতনতা", topicEn: "Mindfulness" },
  { key: "93:5", topicBn: "আগামী সুদিনের আশা", topicEn: "Optimism" },
  { key: "1:5", topicBn: "ইবাদত ও সাহায্য প্রার্থনা", topicEn: "Devotion & Reliance" },
];

// Curated concise, Sahih/Hasan daily-life Hadiths verified from HadeethEnc.com (categories: Akhlaq, Adab, Dua, Advices)
export const DAILY_HADITH_POOL: CuratedHadithSpec[] = [
  { id: "3716", topicBn: "আখলাক ও উত্তম চরিত্র", topicEn: "Good Character" },
  { id: "3753", topicBn: "সত্যবাদিতা ও আমানতদারি", topicEn: "Honesty & Trust" },
  { id: "5332", topicBn: "ক্রোধ নিয়ন্ত্রণ ও শক্তি", topicEn: "Self-Control" },
  { id: "5351", topicBn: "প্রতিবেশী ও মেহমানের হক", topicEn: "Rights of Neighbors" },
  { id: "5368", topicBn: "ভালো কাজের মর্যাদা", topicEn: "Every Good Deed Counts" },
  { id: "5439", topicBn: "হাসিমুখ ও সদাচরণ", topicEn: "Kindness & Warmth" },
  { id: "3017", topicBn: "সম্প্রীতি ও ভালোবাসা", topicEn: "Brotherhood" },
  { id: "3706", topicBn: "সংযত কথা ও নীরবতা", topicEn: "Guarding the Tongue" },
  { id: "5365", topicBn: "মানুষের সাথে সম্পর্ক", topicEn: "Maintaining Ties" },
  { id: "5733", topicBn: "ক্ষমা ও সহনশীলতা", topicEn: "Gentleness" },
  { id: "5798", topicBn: "নম্রতা ও কল্যাণ", topicEn: "Humility" },
  { id: "58120", topicBn: "দৈনন্দিন শিষ্টাচার", topicEn: "Daily Etiquette" },
  { id: "3014", topicBn: "অপরের প্রতি দয়া", topicEn: "Compassion" },
  { id: "3021", topicBn: "ভালো কাজের উদাহরণ", topicEn: "Beneficial Conduct" },
  { id: "3079", topicBn: "পরিচ্ছন্নতা ও শিষ্টাচার", topicEn: "Etiquette" },
  { id: "3317", topicBn: "উত্তম চরিত্রের ওজন", topicEn: "Weight of Character" },
  { id: "3356", topicBn: "উপদেশ ও শিষ্টাচার", topicEn: "Sincere Advice" },
  { id: "3567", topicBn: "সর্বোত্তম জিকির ও দোয়া", topicEn: "Remembrance & Dua" },
  { id: "5382", topicBn: "দৈনন্দিন দোয়া", topicEn: "Daily Supplication" },
  { id: "5475", topicBn: "প্রিয় তাসবিহসমূহ", topicEn: "Remembrance of Allah" },
  { id: "5507", topicBn: "অন্তরের দোয়া", topicEn: "Peace Through Dhikr" },
  { id: "5932", topicBn: "নিরাপত্তার দোয়া", topicEn: "Seeking Protection" },
  { id: "6211", topicBn: "ক্ষমা প্রার্থনা ও প্রশান্তি", topicEn: "Seeking Forgiveness" },
  { id: "6274", topicBn: "রাতের প্রশান্ত আমল", topicEn: "Nighttime Protection" },
  { id: "3231", topicBn: "কৃতজ্ঞতা ও বিনয়", topicEn: "Gratitude in Dua" },
  { id: "3236", topicBn: "সকাল-সন্ধ্যার দোয়া", topicEn: "Daily Protection" },
  { id: "3044", topicBn: "গুনাহ বর্জন ও নৈতিকতা", topicEn: "Moral Responsibility" },
  { id: "3342", topicBn: "পিতা-মাতার খেদমত", topicEn: "Serving Parents" },
  { id: "3418", topicBn: "সব অবস্থায় কল্যাণ", topicEn: "Patience & Gratitude" },
  { id: "4304", topicBn: "পরোপকার ও সহানুভূতি", topicEn: "Helping Others" },
  { id: "4555", topicBn: "হিংসা ও বিদ্বেষ বর্জন", topicEn: "Purity of Heart" },
  { id: "5331", topicBn: "সৎসঙ্গে চলাফেরা", topicEn: "Good Company" },
  { id: "5344", topicBn: "বিনয় ও মর্যাদা", topicEn: "Modesty" },
  { id: "5476", topicBn: "আত্মশুদ্ধি ও তাওবা", topicEn: "Self-Purification" },
  { id: "5348", topicBn: "সহজতা ও উদারতা", topicEn: "Ease & Kindness" },
  { id: "5437", topicBn: "ন্যায়পরায়ণতা", topicEn: "Fairness" },
  { id: "3135", topicBn: "অসহায়ের পাশে দাঁড়ানো", topicEn: "Helping the Needy" },
  { id: "4302", topicBn: "আল্লাহভীতি ও উত্তম আচরণ", topicEn: "Piety & Good Manners" },
];

const STANDARD_SURAH_NAMES_BN: Record<number, string> = {
  1: "আল-ফাতিহা",
  2: "আল-বাকারাহ",
  3: "আলে ইমরান",
  4: "আন-নিসা",
  5: "আল-মায়িদাহ",
  7: "আল-আ‘রাফ",
  8: "আল-আনফাল",
  13: "আর-রা‘দ",
  14: "ইবরাহীম",
  16: "আন-নাহল",
  17: "বনী ইসরাঈল",
  25: "আল-ফুরকান",
  28: "আল-কাসাস",
  31: "লুকমান",
  33: "আল-আহযাব",
  39: "আয-যুমার",
  41: "হা-মীম সাজদাহ",
  42: "আশ-শূরা",
  49: "আল-হুজুরাত",
  55: "আর-রহমান",
  59: "আল-হাশর",
  65: "আত-তালাক",
  93: "আদ-দুহা",
  94: "আশ-শারহ",
  103: "আল-আসর",
};

const FALLBACK_QURAN_ITEMS: WisdomEntry[] = [
  {
    id: "94:6",
    type: "quran",
    topicBn: "ধৈর্য ও আশাবাদ",
    topicEn: "Patience & Hope",
    bangla: "নিঃসন্দেহে কষ্টের সাথেই স্বস্তি আছে।",
    referenceBn: "সূরা আশ-শারহ (৯৪) • আয়াত ৬ — তাইসীরুল কুরআন",
    referenceEn: "Surah Ash-Sharh 94:6 — Taisirul Quran",
    sourceName: "Quran.com",
    sourceUrl: "https://quran.com/94/6",
  },
  {
    id: "2:153",
    type: "quran",
    topicBn: "ধৈর্য ও নামাজ",
    topicEn: "Patience & Prayer",
    bangla:
      "হে মু’মিনগণ! ধৈর্য ও সলাতের মাধ্যমে সাহায্য প্রার্থনা কর, নিশ্চয় আল্লাহ ধৈর্যশীলদের সঙ্গে আছেন।",
    referenceBn: "সূরা আল-বাকারাহ (২) • আয়াত ১৫৩ — তাইসীরুল কুরআন",
    referenceEn: "Surah Al-Baqarah 2:153 — Taisirul Quran",
    sourceName: "Quran.com",
    sourceUrl: "https://quran.com/2/153",
  },
];

const FALLBACK_HADITH_ITEMS: WisdomEntry[] = [
  {
    id: "hadith-3135",
    type: "hadith",
    topicBn: "অসহায়ের পাশে দাঁড়ানো",
    topicEn: "Helping the Needy",
    bangla:
      "আবূ হুরায়রা (রাঃ) থেকে বর্ণিত, নবী সাল্লাল্লাহু আলাইহি ওয়াসাল্লাম বলেছেন: “বিধবা ও মিসকিনের ভরণপোষণের জন্য চেষ্টাকারী ব্যক্তি আল্লাহর পথে জিহাদকারীর মতো।”",
    referenceBn: "সহীহ বুখারী ও মুসলিম",
    referenceEn: "Sahih al-Bukhari & Muslim",
    gradeBn: "সহীহ",
    sourceName: "HadeethEnc.com",
    sourceUrl: "https://hadeethenc.com/bn/browse/hadith/3135",
  },
  {
    id: "hadith-5332",
    type: "hadith",
    topicBn: "ক্রোধ নিয়ন্ত্রণ ও শক্তি",
    topicEn: "Self-Control",
    bangla:
      "আবূ হুরায়রা (রাঃ) থেকে বর্ণিত, রাসূলুল্লাহ সাল্লাল্লাহু আলাইহি ওয়াসাল্লাম বলেছেন: “প্রকৃত বীর সে নয়, যে কুস্তিতে অন্যকে হারিয়ে দেয়; বরং প্রকৃত বীর সেই, যে রাগের সময় নিজেকে সংযত রাখতে পারে।”",
    referenceBn: "সহীহ বুখারী ও মুসলিম",
    referenceEn: "Sahih al-Bukhari & Muslim",
    gradeBn: "সহীহ",
    sourceName: "HadeethEnc.com",
    sourceUrl: "https://hadeethenc.com/bn/browse/hadith/5332",
  },
];

function cleanQuranTranslationHtml(raw: string): string {
  return raw
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanAttribution(raw: string): string {
  const s = raw
    .replace(/\s*\.\s*$/g, "")
    .replace(/[।.]+\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (/^এটি\s*বুখারী\s*বর্ণনা\s*করেছেন$/i.test(s)) return "সহীহ বুখারী";
  if (
    /^(ইমাম\s*)?মুসলিম\s*(এটি\s*)?বর্ণনা\s*করেছেন$/i.test(s) ||
    /^এটি\s*মুসলিম\s*বর্ণনা\s*করেছেন$/i.test(s)
  ) {
    return "সহীহ মুসলিম";
  }
  if (/^এটি\s*তিরমিযী\s*বর্ণনা\s*করেছেন$/i.test(s)) return "সুনানে তিরমিযী";

  return s
    .replace(
      /মুত্তাফাকুন\s*‘?আলাইহি\s*\(বুখারী ও মুসলিম\)/i,
      "মুত্তাফাকুন আলাইহি (সহীহ বুখারী ও মুসলিম)"
    )
    .replace(/[।.]\s*-\s*/g, ", ")
    .replace(/\s*এটি\s+/g, " ")
    .replace(/^এটি\s+/g, "")
    .replace(/\s*বর্ণনা\s*করেছেন/g, "")
    .replace(/[।.]+\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function getDhakaDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function hashDayKey(dateKey: string, salt: number): number {
  let hash = salt;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return hash;
}

async function fetchChaptersBnMapCached(): Promise<
  Record<number, { bn: string; en: string }>
> {
  "use cache";
  cacheLife({ stale: 86400, revalidate: 604800, expire: 2592000 });
  cacheTag("daily-wisdom");

  const map: Record<number, { bn: string; en: string }> = {};
  try {
    const res = await fetch(
      "https://api.quran.com/api/v4/chapters?language=bn",
      { signal: AbortSignal.timeout(4500) }
    );
    if (!res.ok) return map;
    const data = (await res.json()) as {
      chapters?: Array<{
        id: number;
        name_simple?: string;
        translated_name?: { name?: string };
      }>;
    };
    for (const ch of data.chapters ?? []) {
      map[ch.id] = {
        bn:
          ch.translated_name?.name?.trim() ||
          STANDARD_SURAH_NAMES_BN[ch.id] ||
          "",
        en: ch.name_simple?.trim() || `Surah ${ch.id}`,
      };
    }
  } catch {
    // Silent fallback to built-in chapter names
  }
  return map;
}

export async function fetchQuranVerseByKeyCached(
  key: string,
  topicBn = "কুরআনের বাণী",
  topicEn = "Quran Reflection"
): Promise<WisdomEntry | null> {
  "use cache";
  cacheLife({ stale: 86400, revalidate: 604800, expire: 2592000 });
  cacheTag("daily-wisdom");

  const [chapterStr, verseStr] = key.split(":");
  const chapterNum = Number(chapterStr);
  const verseNum = Number(verseStr);
  if (!chapterNum || !verseNum) return null;

  const chaptersMap = await fetchChaptersBnMapCached();
  const chapterMeta = chaptersMap[chapterNum];
  const standardBnName = STANDARD_SURAH_NAMES_BN[chapterNum];
  const surahTitleBn = standardBnName
    ? `সূরা ${standardBnName} (${toBengaliDigits(chapterNum)})`
    : chapterMeta?.bn
      ? `সূরা ${chapterMeta.bn} (${toBengaliDigits(chapterNum)})`
      : `সূরা ${toBengaliDigits(chapterNum)}`;
  const surahTitleEn = chapterMeta?.en
    ? `Surah ${chapterMeta.en}`
    : `Surah ${chapterNum}`;

  // 1. Primary: Quran.com API v4 — Taisirul Quran (ID 161)
  try {
    const res = await fetch(
      `https://api.quran.com/api/v4/verses/by_key/${encodeURIComponent(
        key
      )}?translations=161&fields=chapter_id,verse_number`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        verse?: {
          translations?: Array<{ text?: string }>;
        };
      };
      const bangla = cleanQuranTranslationHtml(
        json.verse?.translations?.[0]?.text || ""
      );
      if (bangla) {
        return {
          id: key,
          type: "quran",
          topicBn,
          topicEn,
          bangla,
          referenceBn: `${surahTitleBn} • আয়াত ${toBengaliDigits(verseNum)} — তাইসীরুল কুরআন`,
          referenceEn: `${surahTitleEn} ${chapterNum}:${verseNum} — Taisirul Quran`,
          sourceName: "Quran.com",
          sourceUrl: `https://quran.com/${chapterNum}/${verseNum}`,
        };
      }
    }
  } catch {
    // Fall through cleanly to AlQuran Cloud backup
  }

  // 2. Backup: AlQuran Cloud API (Muhiuddin Khan Bangla)
  try {
    const res = await fetch(
      `https://api.alquran.cloud/v1/ayah/${encodeURIComponent(
        key
      )}/bn.bengali`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        data?: {
          text?: string;
          surah?: { englishName?: string };
        };
      };
      const bangla = cleanQuranTranslationHtml(json.data?.text || "");
      if (bangla) {
        const sEn = json.data?.surah?.englishName || surahTitleEn;
        return {
          id: key,
          type: "quran",
          topicBn,
          topicEn,
          bangla,
          referenceBn: `${surahTitleBn} • আয়াত ${toBengaliDigits(verseNum)} — আল-কুরআন বাংলা`,
          referenceEn: `${sEn} ${chapterNum}:${verseNum}`,
          sourceName: "AlQuran Cloud",
          sourceUrl: `https://quran.com/${chapterNum}/${verseNum}`,
        };
      }
    }
  } catch {
    // Fall through to local fallback
  }

  return null;
}

export async function fetchHadithByIdCached(
  id: string,
  topicBn = "নবীজির বাণী",
  topicEn = "Prophetic Wisdom"
): Promise<WisdomEntry | null> {
  "use cache";
  cacheLife({ stale: 86400, revalidate: 604800, expire: 2592000 });
  cacheTag("daily-wisdom");

  try {
    const res = await fetch(
      `https://hadeethenc.com/api/v1/hadeeths/one/?language=bn&id=${encodeURIComponent(
        id
      )}`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        id?: string;
        hadeeth?: string;
        attribution?: string;
        grade?: string;
      };
      const bangla = (json.hadeeth || "").replace(/\s+/g, " ").trim();
      const grade = (json.grade || "").trim();
      const attr = cleanAttribution(json.attribution || "হাদীস শরীফ");
      if (bangla) {
        const cleanGrade = grade.includes("হাসান সহীহ")
          ? "হাসান সহীহ"
          : grade.includes("সহীহ")
            ? "সহীহ"
            : grade.includes("হাসান")
              ? "হাসান"
              : grade || undefined;

        return {
          id: `hadith-${json.id || id}`,
          type: "hadith",
          topicBn,
          topicEn,
          bangla,
          referenceBn: attr,
          referenceEn: `${attr} (HadeethEnc #${json.id || id})`,
          gradeBn: cleanGrade,
          sourceName: `HadeethEnc #${toBengaliDigits(json.id || id)}`,
          sourceUrl: `https://hadeethenc.com/bn/browse/hadith/${id}`,
        };
      }
    }
  } catch {
    // Fall through to backup CDN
  }

  // Backup: jsDelivr CDN (Imam Nawawi's 40 Hadith in Bengali)
  try {
    const nawawiNo = (Number(id) % 42) + 1;
    const res = await fetch(
      `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ben-nawawi/${nawawiNo}.min.json`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        hadiths?: Array<{ hadithnumber?: number; text?: string }>;
      };
      const text = json.hadiths?.[0]?.text?.replace(/\s+/g, " ").trim();
      if (text) {
        return {
          id: `nawawi-${nawawiNo}`,
          type: "hadith",
          topicBn,
          topicEn,
          bangla: text,
          referenceBn: `চল্লিশ হাদীস (ইমাম নববী) • হাদীস ${toBengaliDigits(nawawiNo)}`,
          referenceEn: `40 Hadith Nawawi #${nawawiNo}`,
          gradeBn: "সহীহ",
          sourceName: "Hadith API",
          sourceUrl: "https://hadeethenc.com/bn",
        };
      }
    }
  } catch {
    // Fall through cleanly
  }

  return null;
}

export async function getInitialDailyWisdomCached(): Promise<DailyWisdomBundle> {
  "use cache";
  // Revalidate every 15 minutes so SSR updates promptly after Dhaka midnight
  cacheLife({ stale: 300, revalidate: 900, expire: 86400 });
  cacheTag("daily-wisdom");

  return getDailyWisdomForDate(getDhakaDateKey());
}

export async function getDailyWisdomForDate(
  dateKey: string
): Promise<DailyWisdomBundle> {
  const qIndex = hashDayKey(dateKey, 17) % DAILY_QURAN_POOL.length;
  const hIndex = hashDayKey(dateKey, 43) % DAILY_HADITH_POOL.length;

  const qSpec = DAILY_QURAN_POOL[qIndex]!;
  const hSpec = DAILY_HADITH_POOL[hIndex]!;

  const [quranRes, hadithRes] = await Promise.all([
    fetchQuranVerseByKeyCached(qSpec.key, qSpec.topicBn, qSpec.topicEn),
    fetchHadithByIdCached(hSpec.id, hSpec.topicBn, hSpec.topicEn),
  ]);

  return {
    dateKey,
    quran: quranRes ?? FALLBACK_QURAN_ITEMS[0]!,
    hadith: hadithRes ?? FALLBACK_HADITH_ITEMS[0]!,
  };
}
