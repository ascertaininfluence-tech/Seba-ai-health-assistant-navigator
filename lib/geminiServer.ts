import { GoogleGenAI, GenerateContentResponse, Schema, ThinkingLevel } from "@google/genai";

export const aiClient = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

export interface ResilientGenerateParams {
  contents: Parameters<typeof aiClient.models.generateContent>[0]["contents"];
  systemInstruction?: string;
  responseSchema?: Schema;
  responseMimeType?: string;
  enableSearchGrounding?: boolean;
  timeoutMs?: number;
}

export interface ResilientGenerateResult {
  response: GenerateContentResponse;
  modelUsed: string;
  usedSearchGrounding: boolean;
}

function getErrorInfo(err: unknown): {
  status?: number;
  message: string;
  isQuota: boolean;
  isUnavailable: boolean;
  isBadArg: boolean;
} {
  const message = err instanceof Error ? err.message : String(err || "Unknown error");
  const status = (err as { status?: number })?.status;
  const lower = message.toLowerCase();
  const isQuota =
    status === 429 ||
    message.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota");
  const isUnavailable =
    status === 503 ||
    status === 500 ||
    message.includes("503") ||
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("timed out");
  const isBadArg =
    status === 400 ||
    message.includes("400") ||
    lower.includes("invalid_argument");
  return { status, message, isQuota, isUnavailable, isBadArg };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`AI request timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

const modelCooldownUntil = new Map<string, number>();
const COOLDOWN_MS = 60_000;

export function safeParseGeminiJson<T>(rawText: string | undefined | null, fallback: T): T {
  if (!rawText || typeof rawText !== "string") return fallback;
  let cleaned = rawText.trim();
  cleaned = cleaned
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const firstBracket = cleaned.indexOf("[");
    let start = -1;
    let end = -1;
    if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
      start = firstBrace;
      end = cleaned.lastIndexOf("}");
    } else if (firstBracket !== -1) {
      start = firstBracket;
      end = cleaned.lastIndexOf("]");
    }
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

export async function generateContentResilient(
  params: ResilientGenerateParams
): Promise<ResilientGenerateResult> {
  const perAttemptTimeout = params.timeoutMs ?? 12000;
  const attempts: Array<{
    model: string;
    useSearch: boolean;
    thinkingLevel: ThinkingLevel;
    delayMs: number;
  }> = [];

  if (params.enableSearchGrounding) {
    attempts.push({
      model: "gemini-4-hydrogen",
      useSearch: true,
      thinkingLevel: ThinkingLevel.LOW,
      delayMs: 0,
    });
  }

  // Primary direct inference with Gemini 4 Hydrogen (LOW thinking) and Gemini 3.5 Flash Lite exponential-backoff fallbacks
  attempts.push({
    model: "gemini-4-hydrogen",
    useSearch: false,
    thinkingLevel: ThinkingLevel.LOW,
    delayMs: 0,
  });
  attempts.push({
    model: "gemini-3.5-flash-lite",
    useSearch: false,
    thinkingLevel: ThinkingLevel.MINIMAL,
    delayMs: 300,
  });
  attempts.push({
    model: "gemini-3.5-flash-lite",
    useSearch: false,
    thinkingLevel: ThinkingLevel.LOW,
    delayMs: 900,
  });
  attempts.push({
    model: "gemini-3.5-flash-lite",
    useSearch: false,
    thinkingLevel: ThinkingLevel.MINIMAL,
    delayMs: 1800,
  });

  const now = Date.now();
  const activeAttempts = attempts.filter((a) => {
    const until = modelCooldownUntil.get(a.model) ?? 0;
    return now >= until;
  });
  const finalAttempts = activeAttempts.length > 0 ? activeAttempts : attempts;

  let lastError: unknown = null;

  for (const attempt of finalAttempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }

    try {
      const config: Record<string, unknown> = {};
      if (attempt.model.startsWith("gemini-4") || attempt.model.startsWith("gemini-3")) {
        config.thinkingConfig = { thinkingLevel: attempt.thinkingLevel };
      }
      if (params.systemInstruction) {
        config.systemInstruction = params.systemInstruction;
      }
      if (params.responseMimeType) {
        config.responseMimeType = params.responseMimeType;
      }
      if (params.responseSchema) {
        config.responseSchema = params.responseSchema;
      }
      if (attempt.useSearch) {
        config.tools = [{ googleSearch: {} }];
      }

      const response = await withTimeout(
        aiClient.models.generateContent({
          model: attempt.model,
          contents: params.contents,
          config,
        }),
        attempt.useSearch ? Math.min(perAttemptTimeout, 12000) : perAttemptTimeout
      );

      modelCooldownUntil.delete(attempt.model);
      return {
        response,
        modelUsed: attempt.model,
        usedSearchGrounding: attempt.useSearch,
      };
    } catch (err) {
      lastError = err;
      const info = getErrorInfo(err);
      if (info.isBadArg) {
        try {
          const retryConfig: Record<string, unknown> = {};
          if (params.systemInstruction) retryConfig.systemInstruction = params.systemInstruction;
          if (params.responseMimeType) retryConfig.responseMimeType = params.responseMimeType;
          if (params.responseSchema) retryConfig.responseSchema = params.responseSchema;
          const response = await withTimeout(
            aiClient.models.generateContent({
              model: attempt.model,
              contents: params.contents,
              config: retryConfig,
            }),
            perAttemptTimeout
          );
          modelCooldownUntil.delete(attempt.model);
          return { response, modelUsed: attempt.model, usedSearchGrounding: false };
        } catch (retryErr) {
          lastError = retryErr;
        }
      }
      if (
        info.status === 401 ||
        info.status === 403 ||
        info.message.includes("API_KEY_INVALID")
      ) {
        throw err;
      }
      if (info.isUnavailable || info.isQuota) {
        const isDailyQuota =
          info.isQuota &&
          (info.message.includes("PerDay") || info.message.includes("FreeTier"));
        modelCooldownUntil.set(
          attempt.model,
          Date.now() + (isDailyQuota ? 15 * 60_000 : COOLDOWN_MS)
        );
      }
      continue;
    }
  }

  throw lastError;
}

export function extractApiErrorPayload(
  error: unknown,
  fallbackMessage: string
): { status: number; error: string; details?: string[] } {
  const info = getErrorInfo(error);
  const details = (error as { attemptNotes?: string[] })?.attemptNotes;
  if (
    info.status === 401 ||
    info.status === 403 ||
    info.message.includes("API_KEY_INVALID")
  ) {
    return {
      status: info.status || 403,
      error:
        "Gemini API key permission denied or invalid. Please check Settings > Secrets.",
      details,
    };
  }
  if (info.isQuota) {
    return {
      status: 429,
      error:
        "API quota exceeded (429). Please check your Gemini API plan or billing in Settings > Secrets.",
      details,
    };
  }
  if (info.isUnavailable) {
    return {
      status: 503,
      error:
        "AI service is temporarily experiencing high demand (503). Please try again in a few seconds.",
      details,
    };
  }
  return {
    status: 500,
    error: info.message || fallbackMessage,
    details,
  };
}
