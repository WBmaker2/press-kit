import type { GoogleGenAI } from '@google/genai';

export const GEMINI_PRESS_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_API_KEY_GUIDE_URL = 'https://aistudio.google.com/apikey';

export interface ApiKeyTestResult {
  ok: boolean;
  model: string;
  latencyMs: number;
  message: string;
}

/**
 * Dynamically imports @google/genai so the heavy SDK chunk is only fetched when AI is invoked.
 */
export async function createGeminiClient(apiKey: string): Promise<GoogleGenAI> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    throw new Error('Google AI Studio API 키를 먼저 설정해주세요.');
  }
  const { GoogleGenAI: GenAICtor } = await import('@google/genai');
  return new GenAICtor({ apiKey: trimmed });
}

/**
 * Performs a lightweight live connectivity check against gemini-3.5-flash-lite.
 */
export async function testGeminiApiKey(apiKey: string): Promise<ApiKeyTestResult> {
  const trimmed = apiKey.trim();
  const startedAt = performance.now();

  if (!trimmed) {
    return {
      ok: false,
      model: GEMINI_PRESS_MODEL,
      latencyMs: 0,
      message: '테스트할 API 키를 먼저 입력해주세요.',
    };
  }

  try {
    const ai = await createGeminiClient(trimmed);
    const response = await ai.interactions.create({
      model: GEMINI_PRESS_MODEL,
      store: false,
      input: 'Reply with OK only.',
      generation_config: {
        thinking_level: 'minimal',
      },
    });
    const latencyMs = Math.round(performance.now() - startedAt);
    const hasOutput = Boolean(response.output_text?.trim() || response.id);
    return {
      ok: hasOutput,
      model: GEMINI_PRESS_MODEL,
      latencyMs,
      message: hasOutput
        ? `연결 성공! ${GEMINI_PRESS_MODEL} 모델 응답을 확인했습니다 (${latencyMs}ms).`
        : '응답이 비어 있습니다. 잠시 후 다시 시도해주세요.',
    };
  } catch (error) {
    return {
      ok: false,
      model: GEMINI_PRESS_MODEL,
      latencyMs: Math.round(performance.now() - startedAt),
      message: formatGeminiError(error),
    };
  }
}

export function formatGeminiError(error: unknown): string {
  if (error instanceof Error) {
    const msg = error.message;
    if (/401|API_KEY_INVALID|invalid.*api.*key/i.test(msg)) {
      return 'API 키가 유효하지 않습니다. Google AI Studio에서 발급받은 키를 다시 확인해주세요.';
    }
    if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
      return 'API 호출 한도(무료 티어 분당 요청 수)를 초과했습니다. 잠시 후 다시 시도해주세요.';
    }
    if (/403|PERMISSION_DENIED/i.test(msg)) {
      return 'API 키 권한이 거부되었습니다. 해당 키에서 Gemini API가 활성화되어 있는지 확인해주세요.';
    }
    if (/network|Failed to fetch/i.test(msg)) {
      return '네트워크 연결을 확인해주세요. 학교 방화벽에서 generativelanguage.googleapis.com 접속이 허용되어야 합니다.';
    }
    return msg;
  }
  return 'Gemini API 호출 중 알 수 없는 오류가 발생했습니다.';
}

/**
 * Safely strips optional markdown fences and parses JSON returned by model interactions.
 */
export function parseJsonOutput<T>(rawText: string | null | undefined): T {
  if (!rawText || !rawText.trim()) {
    throw new Error('모델이 빈 응답을 반환했습니다. 다시 시도해주세요.');
  }
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error('AI 응답을 JSON으로 해석하지 못했습니다. 다시 시도해주세요.');
  }
}
