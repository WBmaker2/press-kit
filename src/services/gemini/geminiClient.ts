import type { GoogleGenAI } from '@google/genai';

export const GEMINI_PRESS_MODEL = 'gemini-3.5-flash-lite';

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
