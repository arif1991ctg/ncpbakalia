export type AiContentType = "news" | "notice" | "program";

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

export function parseGatewayJsonObject(rawText: string): Record<string, unknown> {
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
  return JSON.parse(cleaned) as Record<string, unknown>;
}

export class AiGatewayError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Shared Vercel AI Gateway JSON-completion requester with Gemini -> GPT-4o-mini fallback. */
export async function requestAiGatewayCompletion(params: {
  messages: Array<{ role: "system" | "user"; content: string }>;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<{ content: string; model: string }> {
  const token = getGatewayToken();
  if (!token) {
    throw new AiGatewayError("AI Gateway token not configured.", 503);
  }

  const configuredModel = process.env.AI_GATEWAY_MODEL?.trim() || DEFAULT_MODEL;
  const modelsToTry = Array.from(new Set([configuredModel, FALLBACK_MODEL]));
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
          messages: params.messages,
          temperature: params.temperature ?? 0.2,
          max_tokens: params.maxTokens ?? 400,
        }),
        signal: AbortSignal.timeout(params.timeoutMs ?? 8000),
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403 || response.status === 402 || response.status === 429) {
          throw new AiGatewayError(`AI HTTP ${response.status}`, response.status);
        }
        lastError = new AiGatewayError(`AI HTTP ${response.status}`, 502);
        continue;
      }

      const data = (await response.json()) as {
        model?: string;
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      const rawContent = data.choices?.[0]?.message?.content ?? "";
      if (!rawContent.trim()) {
        lastError = new AiGatewayError("Empty AI response", 502);
        continue;
      }

      return { content: rawContent, model: data.model || model };
    } catch (err) {
      if (err instanceof AiGatewayError) {
        if (err.status === 401 || err.status === 402 || err.status === 429) {
          throw err;
        }
        lastError = err;
        continue;
      }
      lastError = new AiGatewayError("AI connection failed", 502);
    }
  }

  throw lastError ?? new AiGatewayError("AI unavailable", 502);
}
