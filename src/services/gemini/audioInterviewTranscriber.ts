import { z } from 'zod';
import type { AudioInterviewTranscript } from '../../types/pressKit';
import { anonymizeStudentNames } from '../parsers/contactPiiGuard';
import {
  createGeminiClient,
  formatGeminiError,
  GEMINI_PRESS_MODEL,
  parseJsonOutput,
} from './geminiClient';

const audioInterviewZodSchema = z.object({
  fullTranscript: z.string().min(1),
  quoteCandidates: z.array(
    z.object({
      speaker: z.string().min(1),
      quote: z.string().min(1),
      context: z.string(),
    }),
  ),
});

const audioInterviewJsonSchema = {
  type: 'object',
  properties: {
    fullTranscript: {
      type: 'string',
      description: '현장 녹음 음성의 한국어 전체 전사문 (실제 발화 내용만 정확히 기록)',
    },
    quoteCandidates: {
      type: 'array',
      description: '보도자료 인용문으로 활용 가능한 화자별 핵심 소감 후보 1~3건',
      items: {
        type: 'object',
        properties: {
          speaker: {
            type: 'string',
            description: '화자 구분 (예: 학교장, 5학년 참여 학생, 담당 교사 — 실명 대신 역할/학년 표기)',
          },
          quote: {
            type: 'string',
            description: '보도자료 인용에 적합하게 자연스럽게 다듬은 실제 소감 문장 (허구 내용 추가 금지)',
          },
          context: {
            type: 'string',
            description: '발언 맥락 짧은 메모 (10~20자)',
          },
        },
        required: ['speaker', 'quote', 'context'],
      },
    },
  },
  required: ['fullTranscript', 'quoteCandidates'],
} as const;

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      resolve(dataUrl.split(',')[1] ?? '');
    };
    reader.onerror = () => reject(new Error('오디오 데이터를 읽지 못했습니다.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Uses gemini-3.5-flash-lite multimodal audio input (store: false, thinking_level: minimal)
 * to transcribe a short school event voice interview and extract fact-based quote candidates
 * in a single call compatible with free-tier BYOK keys.
 */
export async function transcribeEventInterviewAudio(
  apiKey: string,
  audioBlob: Blob,
  mimeType?: string,
): Promise<AudioInterviewTranscript> {
  if (audioBlob.size > 10 * 1024 * 1024) {
    throw new Error('음성 파일은 10MB(약 3~5분) 이하만 업로드할 수 있습니다.');
  }

  const resolvedMime = (mimeType || audioBlob.type || 'audio/webm').split(';')[0];
  const base64Audio = await blobToBase64(audioBlob);
  const ai = await createGeminiClient(apiKey);

  try {
    const response = await ai.interactions.create({
      model: GEMINI_PRESS_MODEL,
      store: false,
      input: [
        {
          type: 'text',
          text: `아래 한국 학교 행사 현장에서 녹음된 학생·교장·교사 인터뷰 음성을 정확히 전사하고, 보도자료 인용문으로 바로 쓸 수 있는 핵심 소감 후보(1~3건)를 JSON으로 추출해줘.

원칙:
1. 음성에 실제로 없는 말이나 수치를 절대 지어내지 마세요.
2. 학생 실명이 언급되면 화자(speaker)와 인용문(quote) 모두 "5학년 참여 학생" 등 익명 역할로 표기하세요.
3. 군더더기 추임새("어...", "음...")만 깔끔하게 정리해 기사체 인용문으로 다듬으세요.`,
        },
        {
          type: 'audio',
          data: base64Audio,
          mime_type: resolvedMime,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: audioInterviewJsonSchema as unknown as Record<string, unknown>,
      },
      generation_config: {
        thinking_level: 'minimal',
      },
    });

    const parsed = parseJsonOutput<unknown>(response.output_text);
    const validated = audioInterviewZodSchema.parse(parsed);

    return {
      fullTranscript: anonymizeStudentNames(validated.fullTranscript),
      quoteCandidates: validated.quoteCandidates.map((c) => ({
        speaker: anonymizeStudentNames(c.speaker),
        quote: anonymizeStudentNames(c.quote),
        context: c.context,
      })),
    };
  } catch (error) {
    throw new Error(`현장 음성 인터뷰 전사 실패: ${formatGeminiError(error)}`);
  }
}
