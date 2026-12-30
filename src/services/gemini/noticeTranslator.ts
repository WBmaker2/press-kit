import {
  translatedNoticeJsonSchema,
  translatedNoticeZodSchema,
} from '../../schemas/pressSchemas';
import type { NoticeLanguageCode, TranslatedNotice } from '../../types/pressKit';
import {
  createGeminiClient,
  formatGeminiError,
  GEMINI_PRESS_MODEL,
  parseJsonOutput,
} from './geminiClient';

export const NOTICE_LANGUAGE_OPTIONS: Array<{
  code: NoticeLanguageCode;
  label: string;
  nativeLabel: string;
}> = [
  { code: 'en', label: '영어', nativeLabel: 'English' },
  { code: 'zh', label: '중국어(간체)', nativeLabel: '中文(简体)' },
  { code: 'vi', label: '베트남어', nativeLabel: 'Tiếng Việt' },
  { code: 'ja', label: '일본어', nativeLabel: '日本語' },
  { code: 'ru', label: '러시아어', nativeLabel: 'Русский' },
];

/**
 * Translates Korean school parent notice (HiClass / e-Alimi) into multiple languages
 * for multicultural families using gemini-3.5-flash-lite (thinking_level: minimal).
 */
export async function translateParentNotice(
  apiKey: string,
  title: string,
  body: string,
  languages: NoticeLanguageCode[],
): Promise<TranslatedNotice[]> {
  if (languages.length === 0) {
    throw new Error('번역할 언어를 1개 이상 선택해주세요.');
  }

  const ai = await createGeminiClient(apiKey);
  const langList = languages
    .map((code) => {
      const found = NOTICE_LANGUAGE_OPTIONS.find((l) => l.code === code);
      return `${code} (${found?.label ?? code} / ${found?.nativeLabel ?? code})`;
    })
    .join(', ');

  try {
    const response = await ai.interactions.create({
      model: GEMINI_PRESS_MODEL,
      store: false,
      input: `아래 한국 학교의 학부모 알림장(가정통신문)을 다문화 가정 학부모님이 이해하기 쉽고 정중한 어조로 다음 언어들로 번역해 JSON으로 반환해줘: ${langList}

주의:
- 학교명, 날짜, 행사명 등 고유 사실을 정확히 유지하고 임의의 일정이나 연락처를 추가하지 마세요.
- 각 언어별 languageLabel은 "English (영어)" 형식으로 표기하세요.

[원문 제목]
${title}

[원문 본문]
${body}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: translatedNoticeJsonSchema as unknown as Record<string, unknown>,
      },
      generation_config: {
        thinking_level: 'minimal',
      },
    });

    const parsed = parseJsonOutput<unknown>(response.output_text);
    return translatedNoticeZodSchema.parse(parsed).translations;
  } catch (error) {
    throw new Error(`다국어 알림장 번역 실패: ${formatGeminiError(error)}`);
  }
}
