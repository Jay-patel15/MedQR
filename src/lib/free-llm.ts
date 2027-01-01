export interface FreeLlmConfig {
  baseUrl: string;
  token: string;
  model: string;
  configured: boolean;
}

export function getFreeLlmConfig(): FreeLlmConfig {
  const rawBaseUrl =
    process.env.FREELLM_BASE_URL ||
    process.env.ANTHROPIC_BASE_URL ||
    "http://127.0.0.1:31415";
  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  const token =
    process.env.FREELLM_AUTH_TOKEN ||
    process.env.ANTHROPIC_AUTH_TOKEN ||
    process.env.ANTHROPIC_API_KEY ||
    "";
  const model =
    process.env.FREELLM_MODEL ||
    process.env.ANTHROPIC_MODEL ||
    "google/gemma-4-26b-a4b-it:free";

  return {
    baseUrl,
    token,
    model,
    configured: Boolean(baseUrl && token && !token.startsWith("your-")),
  };
}

export function getPublicFreeLlmStatus() {
  const { baseUrl, model, configured } = getFreeLlmConfig();
  return { baseUrl, model, configured };
}

export class FreeLlmError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = "FreeLlmError";
    this.status = status;
  }
}

interface AnthropicMessagesResponse {
  content?: Array<{ type?: string; text?: string }>;
  error?: { message?: string };
  model?: string;
}

export async function callFreeLlm({
  system,
  prompt,
  model,
  maxTokens = 2048,
  temperature = 0.1,
  timeoutMs = 30_000,
}: {
  system?: string;
  prompt: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}): Promise<{ text: string; model: string }> {
  const config = getFreeLlmConfig();
  if (!config.configured) {
    throw new FreeLlmError(
      "Free LLM API is not configured. Set FREELLM_AUTH_TOKEN (or ANTHROPIC_AUTH_TOKEN) in .env.local.",
      503
    );
  }

  const targetModel = model || config.model;
  const endpoint = `${config.baseUrl}/v1/messages`;

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "anthropic-version": "2023-06-01",
        Authorization: `Bearer ${config.token}`,
      },
      body: JSON.stringify({
        model: targetModel,
        max_tokens: maxTokens,
        temperature,
        ...(system ? { system } : {}),
        messages: [{ role: "user", content: prompt }],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    throw new FreeLlmError(
      isTimeout
        ? `Free LLM API gateway timed out after ${Math.round(timeoutMs / 1000)}s.`
        : `Could not reach Free LLM API gateway at ${config.baseUrl}. Make sure it is running.`,
      502
    );
  }

  let data: AnthropicMessagesResponse | null = null;
  try {
    data = (await res.json()) as AnthropicMessagesResponse;
  } catch {
    throw new FreeLlmError(
      `Invalid response from Free LLM API gateway (HTTP ${res.status}).`,
      502
    );
  }

  if (!res.ok) {
    const detail = data?.error?.message || `HTTP ${res.status}`;
    throw new FreeLlmError(`Free LLM API error: ${detail}`, res.status >= 500 ? 502 : res.status);
  }

  const text = (data?.content ?? [])
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text!)
    .join("")
    .trim();

  if (!text) {
    throw new FreeLlmError("Free LLM API returned an empty response.", 502);
  }

  return { text, model: data?.model || targetModel };
}

function extractJsonArray<T>(raw: string): T[] {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (Array.isArray(parsed)) return parsed as T[];
  } catch {
    // Fall back to slicing the first [...] block if the model added prose.
  }

  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start !== -1 && end > start) {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
    if (Array.isArray(parsed)) return parsed as T[];
  }

  throw new FreeLlmError("Model did not return valid JSON translations.", 502);
}

export interface TranslationInput {
  name_en: string;
  notes?: string | null;
}

export interface TranslationOutput {
  name_mr: string;
  name_hi: string;
}

const TRANSLATION_SYSTEM_PROMPT = `You are a precise medical translator for Indian clinic, hospital, and diagnostic lab rate cards.
Translate each English healthcare service/test name into:
1. Natural, patient-friendly Marathi (Devanagari script) as "name_mr".
2. Natural, patient-friendly Hindi (Devanagari script) as "name_hi".

Rules:
- Keep standard medical acronyms and codes in Latin script inside parentheses or inline when commonly used in India (e.g., OPD, CBC, ECG, HbA1c, MRI, CT, X-Ray, T3, T4, TSH, USG, ICU).
- Return ONLY a valid JSON array matching the exact input length and order.
- Each element must be an object with exactly two string keys: "name_mr" and "name_hi".
- Do not add explanations, markdown, or extra keys.`;

export async function translateRateItemsToDevanagari(
  items: TranslationInput[]
): Promise<{ translations: TranslationOutput[]; model: string }> {
  if (items.length === 0) {
    return { translations: [], model: getFreeLlmConfig().model };
  }

  const CHUNK_SIZE = 15;
  const translations: TranslationOutput[] = [];
  let usedModel = getFreeLlmConfig().model;

  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const chunk = items.slice(i, i + CHUNK_SIZE);
    const prompt = JSON.stringify(
      chunk.map((item, idx) => ({
        index: idx,
        name_en: item.name_en,
        ...(item.notes ? { notes: item.notes } : {}),
      })),
      null,
      2
    );

    const result = await callFreeLlm({
      system: TRANSLATION_SYSTEM_PROMPT,
      prompt: `Translate these ${chunk.length} medical rate-card items:\n${prompt}`,
      temperature: 0.1,
      maxTokens: Math.max(512, chunk.length * 160),
    });
    usedModel = result.model;

    const parsed = extractJsonArray<{ name_mr?: unknown; name_hi?: unknown }>(
      result.text
    );
    if (parsed.length !== chunk.length) {
      throw new FreeLlmError(
        `Translation count mismatch (expected ${chunk.length}, got ${parsed.length}). Please retry.`,
        502
      );
    }

    for (const row of parsed) {
      translations.push({
        name_mr: String(row?.name_mr ?? "").trim(),
        name_hi: String(row?.name_hi ?? "").trim(),
      });
    }
  }

  return { translations, model: usedModel };
}
