export type AiContentType = "news" | "notice" | "program";
export type AiAssistMode = "draft" | "translate_en" | "translate_bn";

export interface AiAssistInput {
  contentType: AiContentType;
  mode: AiAssistMode;
  notes?: string;
  title?: string;
  summary?: string;
  body?: string;
}

export interface AiAssistOutput {
  title: string;
  summary: string;
  body: string;
  model: string;
}

const DEFAULT_MODEL = "google/gemini-2.5-flash";
const FALLBACK_MODEL = "openai/gpt-4o-mini";
const GATEWAY_ENDPOINT = "https://ai-gateway.vercel.sh/v1/chat/completions";

function getGatewayToken(): string | null {
  const key = process.env.AI_GATEWAY_API_KEY?.trim();
  if (key) return key;
  const oidc = process.env.VERCEL_OIDC_TOKEN?.trim();
  if (oidc) return oidc;
  return null;
}

function getTypeLabel(contentType: AiContentType): string {
  switch (contentType) {
    case "news":
      return "সংবাদ / প্রেস বিজ্ঞপ্তি";
    case "notice":
      return "দাপ্তরিক সাংগঠনিক নোটিশ";
    case "program":
      return "সাংগঠনিক কর্মসূচি বিবরণ";
  }
}

function buildMessages(input: AiAssistInput): Array<{ role: "system" | "user"; content: string }> {
  const typeLabel = getTypeLabel(input.contentType);

  if (input.mode === "draft") {
    return [
      {
        role: "system",
        content: [
          "তুমি 'জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর'-এর একজন দক্ষ, মার্জিত ও পেশাদার বাংলা সম্পাদক।",
          `ব্যবহারকারীর দেওয়া সংক্ষিপ্ত পয়েন্টগুলো থেকে একটি প্রাতিষ্ঠানিক ও সুন্দর ${typeLabel} খসড়া তৈরি করো।`,
          "কঠোর নিয়ম:",
          "- শুধুমাত্র প্রদত্ত তথ্য ব্যবহার করবে; কোনো কাল্পনিক তারিখ, মোবাইল নম্বর, বক্তব্য বা ব্যক্তির নাম নিজে থেকে বানাবে না।",
          "- বানান, বিরামচিহ্ন ও বাক্যগঠন স্পষ্ট ও প্রমিত বাংলায় হবে।",
          '- উত্তর অবশ্যই শুধু একটি বৈধ JSON অবজেক্ট হবে: {"title":"...","summary":"...","body":"..."}। কোনো markdown fence বা অতিরিক্ত কথা লিখবে না।',
          input.contentType === "notice"
            ? "- নোটিশে প্রাসঙ্গিক হলে সংক্ষিপ্ত সমাপনী 'বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর' উল্লেখ করবে।"
            : "- সংবাদ/কর্মসূচিতে summary হবে ১–২ বাক্যের সংক্ষিপ্ত সারাংশ।",
        ].join("\n"),
      },
      {
        role: "user",
        content: `বিষয়/মূল পয়েন্টসমূহ:\n${(input.notes ?? "").trim()}`,
      },
    ];
  }

  const targetLang = input.mode === "translate_en" ? "English" : "প্রমিত বাংলা (Bengali)";
  const rule =
    input.mode === "translate_en"
      ? "Translate accurately into natural, formal institutional English. Keep proper names, dates, ward numbers, and reference numbers accurate. Transliterate Bengali organizational titles cleanly (e.g., Convener, Member Secretary, Office Secretary, Bakalia Thana Committee, National Citizen Party (NCP))."
      : "ইংরেজি লেখাটি প্রাঞ্জল, প্রমিত ও প্রাতিষ্ঠানিক বাংলায় অনুবাদ করো। ব্যক্তির নাম, তারিখ, ওয়ার্ড নম্বর ও স্মারক নম্বর সঠিকভাবে রাখবে।";

  return [
    {
      role: "system",
      content: [
        `You are a professional bilingual translator (Bengali <-> English) for National Citizen Party (NCP), Bakalia Thana Committee, Chattogram Metropolitan.`,
        `Translate the provided ${typeLabel} fields into ${targetLang}.`,
        rule,
        'Return ONLY a valid JSON object: {"title":"...","summary":"...","body":"..."} with no markdown fences or extra commentary. Preserve empty fields as empty strings.',
      ].join("\n"),
    },
    {
      role: "user",
      content: JSON.stringify({
        title: (input.title ?? "").trim(),
        summary: (input.summary ?? "").trim(),
        body: (input.body ?? "").trim(),
      }),
    },
  ];
}

function parseJsonResponse(rawText: string): {
  title: string;
  summary: string;
  body: string;
} {
  let cleaned = rawText.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  const parsed = JSON.parse(cleaned) as Partial<{
    title: string;
    summary: string;
    body: string;
  }>;
  return {
    title: typeof parsed.title === "string" ? parsed.title.trim() : "",
    summary: typeof parsed.summary === "string" ? parsed.summary.trim() : "",
    body: typeof parsed.body === "string" ? parsed.body.trim() : "",
  };
}

export class AiGatewayError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function runAiContentAssist(
  input: AiAssistInput
): Promise<AiAssistOutput> {
  const token = getGatewayToken();
  if (!token) {
    throw new AiGatewayError(
      "AI Gateway কনফিগার করা হয়নি। Vercel Environment Variables বা .env.local-এ AI_GATEWAY_API_KEY সেট করুন।",
      503
    );
  }

  const configuredModel = process.env.AI_GATEWAY_MODEL?.trim() || DEFAULT_MODEL;
  const modelsToTry = Array.from(new Set([configuredModel, FALLBACK_MODEL]));
  const messages = buildMessages(input);

  let lastError: AiGatewayError | null = null;

  for (const model of modelsToTry) {
    try {
      const response = await fetch(GATEWAY_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: input.mode === "draft" ? 0.5 : 0.2,
          max_tokens: 1400,
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new AiGatewayError(
            "AI Gateway কী বা অনুমোদন সঠিক নয়। অনুগ্রহ করে AI_GATEWAY_API_KEY যাচাই করুন।",
            401
          );
        }
        if (response.status === 402) {
          throw new AiGatewayError(
            "Vercel AI Gateway ক্রেডিট বা বাজেট সীমা শেষ হয়ে গেছে।",
            402
          );
        }
        if (response.status === 429) {
          throw new AiGatewayError(
            "অনেক বেশি অনুরোধ এসেছে। কয়েক সেকেন্ড পর আবার চেষ্টা করুন।",
            429
          );
        }
        lastError = new AiGatewayError(
          `AI সেবায় সাময়িক সমস্যা হয়েছে (HTTP ${response.status})।`,
          502
        );
        continue;
      }

      const data = (await response.json()) as {
        model?: string;
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      const rawContent = data.choices?.[0]?.message?.content ?? "";
      if (!rawContent.trim()) {
        lastError = new AiGatewayError(
          "AI থেকে খালি উত্তর এসেছে। আবার চেষ্টা করুন।",
          502
        );
        continue;
      }

      const parsed = parseJsonResponse(rawContent);
      if (!parsed.title && !parsed.summary && !parsed.body) {
        lastError = new AiGatewayError(
          "AI উত্তরটি পড়া যায়নি। আবার চেষ্টা করুন।",
          502
        );
        continue;
      }

      return {
        ...parsed,
        model: data.model || model,
      };
    } catch (err) {
      if (err instanceof AiGatewayError) {
        if (err.status === 401 || err.status === 402 || err.status === 429) {
          throw err;
        }
        lastError = err;
        continue;
      }
      lastError = new AiGatewayError(
        err instanceof Error && err.name === "TimeoutError"
          ? "AI উত্তর আসতে বেশি সময় লেগেছে। আবার চেষ্টা করুন।"
          : "AI সেবার সাথে সংযোগ করা যায়নি।",
        502
      );
    }
  }

  throw (
    lastError ??
    new AiGatewayError("AI সহায়তা এই মুহূর্তে পাওয়া যাচ্ছে না।", 502)
  );
}
