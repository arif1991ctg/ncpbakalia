import {
  parseGatewayJsonObject,
  requestAiGatewayCompletion,
  type AiContentType,
} from "@/lib/ai/gateway";
import { sanitizeCustomSlug } from "@/lib/utils/bengali";

export interface BilingualSeoInput {
  type: AiContentType;
  title: string;
  summary?: string;
  body?: string;
  category?: string;
  venue?: string;
}

export interface BilingualSeoResult {
  slugEn: string;
  titleEn: string;
  descriptionEn: string;
  keywords: string[];
}

const BN_EN_TOKEN_MAP: Array<[RegExp, string, string]> = [
  [/বাকলিয়া|bakalia/i, "Bakalia Chattogram", "bakalia"],
  [/চট্টগ্রাম|chattogram|chittagong/i, "Chattogram", "chattogram"],
  [/বক্সিরহাট|bakshirhat/i, "Bakshirhat Ward 35", "bakshirhat"],
  [/জাতীয়\s*নাগরিক\s*পার্টি|এনসিপি|ncp/i, "National Citizen Party (NCP)", "ncp"],
  [/জলাবদ্ধতা|পানি\s*জমা/i, "Bakalia waterlogging", "waterlogging"],
  [/রাস্তা|সড়ক|ড্রেন/i, "Bakalia road & drainage", "road-drainage"],
  [/বিদ্যুৎ|লোডশেডিং/i, "electricity issue Bakalia", "electricity"],
  [/ওয়াসা|পানি\s*সংকট/i, "Chattogram WASA water", "water"],
  [/ত্রাণ|সহায়তা|মানবিক/i, "humanitarian relief support", "relief-support"],
  [/সমাবেশ|জনসভা|পথসভা/i, "NCP Bakalia public rally", "public-rally"],
  [/মতবিনিময়|আলোচনা|বৈঠক|সভা/i, "organizational dialogue meeting", "meeting"],
  [/প্রতিবাদ|মানববন্ধন|বিক্ষোভ/i, "citizen protest Bakalia", "protest"],
  [/সদস্যপদ|সদস্য\s*সংগ্রহ/i, "NCP Bakalia membership", "membership"],
  [/ভোটার/i, "Bakalia voter list", "voter-info"],
  [/স্বাস্থ্য|চিকিৎসা|রক্তদান/i, "public health service", "health"],
  [/শিক্ষা|শিক্ষার্থী/i, "education & students", "education"],
  [/যুব/i, "youth wing Bakalia", "youth"],
  [/পরিচ্ছন্নতা|বর্জ্য|মশা/i, "cleanliness & civic drive", "civic-drive"],
];

function extractDeterministicBilingualMeta(
  input: BilingualSeoInput
): BilingualSeoResult {
  const combined = `${input.title} ${input.summary ?? ""} ${input.venue ?? ""} ${input.category ?? ""}`;
  const keywordSet = new Set<string>([
    "NCP Bakalia",
    "National Citizen Party Bakalia",
    "Bakalia Thana Chattogram",
  ]);
  const slugTokens: string[] = [];

  if (input.category?.trim()) {
    keywordSet.add(input.category.trim());
  }

  for (const [pattern, enKeyword, slugTok] of BN_EN_TOKEN_MAP) {
    if (pattern.test(combined)) {
      keywordSet.add(enKeyword);
      if (!slugTokens.includes(slugTok)) {
        slugTokens.push(slugTok);
      }
    }
  }

  // Extract Ward numbers (Bengali or English digits)
  const wardMatches = combined.matchAll(/ওয়ার্ড\s*([০-৯0-9]+)|ward\s*([0-9]+)/gi);
  for (const m of wardMatches) {
    const rawNum = (m[1] || m[2] || "").replace(/[০-৯]/g, (d) =>
      String("০১২৩৪৫৬৭৮৯".indexOf(d))
    );
    if (rawNum) {
      keywordSet.add(`Ward ${rawNum} Bakalia`);
      slugTokens.push(`ward-${rawNum}`);
    }
  }

  if (!slugTokens.includes("ncp")) slugTokens.unshift("ncp");
  if (!slugTokens.includes("bakalia")) slugTokens.splice(1, 0, "bakalia");

  const typeWord =
    input.type === "news"
      ? "news"
      : input.type === "notice"
        ? "notice"
        : "program";
  if (!slugTokens.includes(typeWord)) slugTokens.push(typeWord);

  const typeLabelEn =
    input.type === "news"
      ? "News Update"
      : input.type === "notice"
        ? "Official Notice"
        : "Organizational Program";

  const topicPhrase =
    Array.from(keywordSet)
      .filter(
        (k) =>
          ![
            "NCP Bakalia",
            "National Citizen Party Bakalia",
            "Bakalia Thana Chattogram",
          ].includes(k) && /^[A-Za-z0-9 ()&/-]+$/.test(k)
      )
      .slice(0, 3)
      .join(" • ") || "Bakalia Thana Committee, Chattogram";

  const titleEn = `NCP Bakalia ${typeLabelEn}: ${topicPhrase}`.slice(0, 140);
  const descriptionEn = `Official ${typeLabelEn.toLowerCase()} from National Citizen Party (NCP) Bakalia Thana Committee, Chattogram regarding ${topicPhrase}.`.slice(
    0,
    180
  );

  return {
    slugEn: sanitizeCustomSlug(slugTokens.slice(0, 6).join("-")),
    titleEn,
    descriptionEn,
    keywords: Array.from(keywordSet).slice(0, 10),
  };
}

/**
 * Generates bilingual English+Bengali SEO slug, headline, summary, and search keywords
 * using AI Gateway when available, with an instant deterministic fallback so saves never fail.
 */
export async function generateBilingualSeoMeta(
  input: BilingualSeoInput
): Promise<BilingualSeoResult> {
  const fallback = extractDeterministicBilingualMeta(input);
  const titleClean = input.title.trim().slice(0, 240);
  const summaryClean = (input.summary ?? "").trim().slice(0, 400);
  const bodySnippet = (input.body ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 600);

  if (!titleClean) return fallback;

  try {
    const { content } = await requestAiGatewayCompletion({
      messages: [
        {
          role: "system",
          content: [
            "You are an expert bilingual SEO specialist for 'National Citizen Party (NCP) — Bakalia Thana Committee, Chattogram, Bangladesh' (ncpbakalia.site).",
            "Given a Bengali (or bilingual) news/notice/program post, generate accurate English SEO metadata so English searchers find this page cleanly.",
            "Rules:",
            "- Never invent names, dates, places, or claims not in the input.",
            "- slug_en: 3 to 7 lowercase ASCII hyphenated words summarizing the core topic (always include 'bakalia' or 'ncp' when relevant, e.g. 'ncp-bakalia-ward-19-waterlogging-meeting').",
            "- title_en: Concise natural English news headline (<= 110 chars).",
            "- description_en: Natural English summary for Google searchers (<= 155 chars).",
            "- keywords: 6 to 8 high-intent search keywords mixing English phrases & key Bengali phrases.",
            'Return ONLY valid JSON: {"slug_en":"...","title_en":"...","description_en":"...","keywords":["..."]}',
          ].join("\n"),
        },
        {
          role: "user",
          content: JSON.stringify({
            type: input.type,
            category: input.category ?? "",
            venue: input.venue ?? "",
            title: titleClean,
            summary: summaryClean,
            excerpt_body: bodySnippet,
          }),
        },
      ],
      temperature: 0.2,
      maxTokens: 320,
      timeoutMs: 7000,
    });

    const parsed = parseGatewayJsonObject(content);
    const slugEn =
      typeof parsed.slug_en === "string"
        ? sanitizeCustomSlug(parsed.slug_en)
        : "";
    const titleEn =
      typeof parsed.title_en === "string" ? parsed.title_en.trim().slice(0, 140) : "";
    const descriptionEn =
      typeof parsed.description_en === "string"
        ? parsed.description_en.trim().slice(0, 200)
        : "";
    const rawKeywords = Array.isArray(parsed.keywords)
      ? parsed.keywords
          .filter((k): k is string => typeof k === "string" && k.trim().length >= 2)
          .map((k) => k.trim().slice(0, 60))
      : [];

    const mergedKeywords = new Set<string>(rawKeywords);
    for (const k of fallback.keywords) {
      mergedKeywords.add(k);
    }

    return {
      slugEn: slugEn.length >= 4 ? slugEn : fallback.slugEn,
      titleEn: titleEn.length >= 8 ? titleEn : fallback.titleEn,
      descriptionEn:
        descriptionEn.length >= 16 ? descriptionEn : fallback.descriptionEn,
      keywords: Array.from(mergedKeywords).slice(0, 10),
    };
  } catch {
    return fallback;
  }
}
