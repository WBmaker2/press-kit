import {
  headlineSuggestionsJsonSchema,
  headlineSuggestionsZodSchema,
  photoAuditJsonSchema,
  photoAuditZodSchema,
  pressKitPackageJsonSchema,
  pressKitPackageZodSchema,
  rewriteResultJsonSchema,
  rewriteResultZodSchema,
  type PhotoAuditResult,
} from '../../schemas/pressSchemas';
import type {
  AuditedPhoto,
  EventInputData,
  HeadlineSuggestion,
  PressKitPackage,
  PressReleaseDraft,
  SchoolPressProfile,
} from '../../types/pressKit';
import {
  createGeminiClient,
  formatGeminiError,
  GEMINI_PRESS_MODEL,
  parseJsonOutput,
} from './geminiClient';

/**
 * Stage 1: 행사 사진 초상권·개인정보 노출 점검 & 웹접근성 alt 생성
 * Uses gemini-3.5-flash-lite + code_execution (Zoom & Inspect) + thinking_level: minimal
 */
export async function auditPhotoWithGemini(
  apiKey: string,
  photo: Pick<AuditedPhoto, 'id' | 'fileName' | 'compressedBase64'>,
): Promise<PhotoAuditResult> {
  const ai = await createGeminiClient(apiKey);

  try {
    const response = await ai.interactions.create({
      model: GEMINI_PRESS_MODEL,
      store: false,
      input: [
        {
          type: 'text',
          text: `아래 학교 행사 사진(${photo.id}, 파일명: ${photo.fileName})을 Python code_execution으로 관심 영역(가슴 명찰, 칠판/뒷벽 게시물, 야외 배경 차량, 정면 근접 학생 얼굴)을 확대(Zoom & Inspect) 점검한 뒤 JSON으로 반환해줘.

점검 항목:
1. privacyRisks[]: 교복 명찰/이름표(name_tag), 칠판·벽면의 학생 명렬표/개인정보 게시물(student_roster), 차량 번호판(license_plate), 초상권 주의가 필요한 정면 근접 얼굴(closeup_face), 기타 개인정보 노출(personal_info_other)의 정규화 좌표 [ymin, xmin, ymax, xmax] (0~1000 정수)와 사유. 위험 요소가 전혀 없으면 빈 배열 [] 반환.
2. sceneSummary: 보도자료 본문과 사진 캡션 작성에 활용할 객관적 활동 장면 묘사 (사실만 정확히 2문장, 추측 금지).
3. altText: 공공기관(학교) 웹접근성 기준에 맞는 간결하고 명확한 이미지 대체 텍스트 (1문장).
4. captionDraft: 보도자료 붙임 사진용 간결한 캡션 초안 (1문장).`,
        },
        {
          type: 'image',
          data: photo.compressedBase64,
          mime_type: 'image/jpeg',
        },
      ],
      tools: [{ type: 'code_execution' }],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: photoAuditJsonSchema as unknown as Record<string, unknown>,
      },
      generation_config: {
        thinking_level: 'minimal',
      },
    });

    const parsed = parseJsonOutput<unknown>(response.output_text);
    return photoAuditZodSchema.parse(parsed);
  } catch (error) {
    throw new Error(`사진 안전점검 실패 (${photo.fileName}): ${formatGeminiError(error)}`);
  }
}

export function buildThreeChannelPressPromptText(
  schoolProfile: SchoolPressProfile,
  eventInput: EventInputData,
  auditedPhotos: AuditedPhoto[],
): string {
  const photoSummaries =
    auditedPhotos.length > 0
      ? auditedPhotos
          .map(
            (p, idx) =>
              `- 사진 ${idx + 1} (photoId: "${p.id}", 파일명: ${p.fileName})\n` +
              `  · 장면 설명: ${p.sceneSummary || '현장 활동 사진'}\n` +
              `  · 웹접근성 alt: ${p.altText || '학교 행사 활동 모습'}\n` +
              `  · 캡션 초안: ${p.captionDraft || ''}\n` +
              `  · 초상권 가림 처리 완료 영역 수: ${p.privacyRisks.filter((r) => r.applied).length}건`,
          )
          .join('\n')
      : '- 첨부된 사진 없음 (photoCaptions, photoBlocks는 빈 배열로 반환)';

  const hasQuotes = Boolean(eventInput.quoteKeywords.trim());

  return `당신은 한국 시도교육청 홍보담당관실 및 학교 홍보·장학자료 집필에 정통한 전문 에디터입니다.
아래 학교 특색활동 자료를 바탕으로 ① 교육청·언론사 표준 보도자료, ② 학교 홈페이지 포토뉴스(웹접근성 alt 포함), ③ 학부모 알림장(하이클래스/e알리미)·SNS 홍보 문구, ④ 교육청 우수사례 원고(공모전·장학자료·소식지용) 4종을 JSON 스키마에 맞춰 동시 생성하세요.

[절대 준수 원칙 — 사실 기반 기사화 & 개인정보 보호]
1. 허위 수치·인원·일시·장소 창작 금지: 입력 자료에 없는 참여 인원, 예산, 수상 실적 등을 절대 지어내지 마세요. 불명확한 정보는 factCheckNotes에 기록하고 본문에서는 단정하지 마세요.
2. 허구 인터뷰 창작 금지:
   ${
     hasQuotes
       ? `- 교사가 제공한 실제 소감 키워드만 자연스러운 기사체 인용문으로 다듬으세요(isPlaceholder: false). 입력되지 않은 화자의 발언은 절대 만들지 마세요.`
       : `- 교사가 소감 키워드를 입력하지 않았습니다! 절대로 교장이나 학생의 인터뷰를 임의로 지어내지 말고, quotes 배열에 speaker: "학교장 또는 참여 학생", quote: "[학교장/참여 학생 소감 입력란]", isPlaceholder: true 로 비워두세요.`
   }
3. 개인정보 보호: 교사 개인 휴대폰 번호(010 등)나 학생 실명(예: 5학년 2반 김민수)은 절대 생성하지 마세요. 필요 시 "5학년 참여 학생", "담당 교사" 등으로 표기하세요.
4. 4개 채널 톤 차별화:
   - ① 교육청 보도자료: 객관적 기사체(~했다, ~밝혔다), 임팩트 있는 헤드라인·부제, 육하원칙 리드문, □ 소제목 / ○ 세부내용 구조.
   - ② 학교 홈페이지 포토뉴스: 학생·학부모가 읽기 편한 따뜻하고 명료한 서술체(~했습니다), 사진마다 명확한 웹접근성 altText와 caption 포함.
   - ③ 학부모 알림장/SNS: 하이클래스·e알리미는 정중한 인사말과 핵심 안내(~드립니다), SNS 캡션은 경쾌하고 짧은 3~4줄 + 해시태그 5~7개.
   - ④ 교육청 우수사례 원고(caseStudy): 교육청 공모전·장학자료집에 바로 제출 가능한 깊이 있는 서사체(추진 배경 → 3단계 운영 과정 → 학생 배움과 성장 → 성과 및 제언).

[학교 홍보 기본 프로필]
- 학교명: ${schoolProfile.schoolName}
- 소속 교육청: ${schoolProfile.educationOffice}
- 학교 슬로건/비전: ${schoolProfile.slogan}
- 담당 부서: ${schoolProfile.department} (${schoolProfile.contactRole})
- 공식 연락처: ${schoolProfile.schoolPhone}

[행사 기본 정보]
- 행사명: ${eventInput.eventTitle || '(계획서 참조)'}
- 행사 일시: ${eventInput.eventDate || '(계획서 참조)'}
- 행사 장소: ${eventInput.eventLocation || '(계획서 참조)'}
- 참여 대상/인원: ${eventInput.targetParticipants || '(계획서 참조)'}

[행사 계획서 추출 원문 / 메모]
${eventInput.planText || '(첨부 PDF 또는 아래 교사 메모 참조)'}

[교사 현장 추가 메모]
${eventInput.teacherNotes || '(없음)'}

[실제 인용 소감 키워드 (교사 입력)]
${eventInput.quoteKeywords || '(미입력 — 반드시 플레이스홀더 사용)'}

[초상권 안전점검 완료 현장 사진 목록]
${photoSummaries}`;
}

/**
 * Stage 2: 교육청 보도자료 · 홈페이지 포토뉴스 · 학부모 알림장/SNS · 우수사례 원고 동시 생성
 */
export async function generateThreeChannelPressKit(
  apiKey: string,
  schoolProfile: SchoolPressProfile,
  eventInput: EventInputData,
  auditedPhotos: AuditedPhoto[],
): Promise<PressKitPackage> {
  const ai = await createGeminiClient(apiKey);
  const promptText = buildThreeChannelPressPromptText(schoolProfile, eventInput, auditedPhotos);

  const inputBlocks: Array<
    | { type: 'text'; text: string }
    | { type: 'document'; data: string; mime_type: 'application/pdf' }
  > = [{ type: 'text', text: promptText }];

  if (eventInput.pdfBase64) {
    inputBlocks.push({
      type: 'document',
      data: eventInput.pdfBase64,
      mime_type: 'application/pdf',
    });
  }

  try {
    const response = await ai.interactions.create({
      model: GEMINI_PRESS_MODEL,
      store: false,
      input: inputBlocks,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: pressKitPackageJsonSchema as unknown as Record<string, unknown>,
      },
      generation_config: {
        thinking_level: 'medium',
      },
    });

    const rawParsed = parseJsonOutput<unknown>(response.output_text);
    const validated = pressKitPackageZodSchema.parse(rawParsed);

    const photoMap = new Map(auditedPhotos.map((p) => [p.id, p]));

    return {
      generatedAt: new Date().toISOString(),
      factCheckNotes: validated.factCheckNotes,
      pressRelease: {
        ...validated.pressRelease,
        photoCaptions: validated.pressRelease.photoCaptions.map((item, idx) => {
          const matched = photoMap.get(item.photoId) ?? auditedPhotos[idx];
          return {
            photoId: matched?.id ?? item.photoId,
            fileName: matched
              ? `photo_${String(idx + 1).padStart(2, '0')}_safe.jpg`
              : `${item.photoId}.jpg`,
            caption: item.caption,
            altText: item.altText || matched?.altText || item.caption,
          };
        }),
      },
      homepageNews: validated.homepageNews,
      parentSns: validated.parentSns,
      caseStudy: validated.caseStudy,
    };
  } catch (error) {
    throw new Error(`홍보 원고 생성 실패: ${formatGeminiError(error)}`);
  }
}

/**
 * Quick 3-style Headline & Subheadline recommender (thinking_level: minimal).
 */
export async function suggestHeadlineAlternatives(
  apiKey: string,
  draft: PressReleaseDraft,
): Promise<HeadlineSuggestion[]> {
  const ai = await createGeminiClient(apiKey);
  try {
    const response = await ai.interactions.create({
      model: GEMINI_PRESS_MODEL,
      store: false,
      input: `아래 한국 학교 보도자료의 사실 범위 안에서만 서로 다른 톤의 헤드라인과 부제 3안을 JSON으로 제안해줘. (새로운 수치나 사실 창작 금지)
1. impact (언론 임팩트형): 지역 언론·포털 기사 채택률이 높은 선명하고 압축적인 제목
2. educational (교육가치 강조형): 교육청 정책·미래역량·교육적 의의가 돋보이는 품격 있는 제목
3. student (학생 성장 중심형): 학생들의 생생한 주도성과 참여 경험을 따뜻하게 부각하는 제목

[현재 제목] ${draft.headline}
[현재 부제] ${draft.subheadline}
[리드문] ${draft.leadParagraph}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: headlineSuggestionsJsonSchema as unknown as Record<string, unknown>,
      },
      generation_config: {
        thinking_level: 'minimal',
      },
    });

    const parsed = parseJsonOutput<unknown>(response.output_text);
    return headlineSuggestionsZodSchema.parse(parsed).suggestions;
  } catch (error) {
    throw new Error(`헤드라인 3안 추천 실패: ${formatGeminiError(error)}`);
  }
}

/**
 * Lightweight section rewriter (e.g., 20% shorter, warmer tone, stricter journalism tone).
 */
export async function rewritePressText(
  apiKey: string,
  originalText: string,
  instruction: string,
): Promise<{ rewrittenText: string; changeSummary: string }> {
  const ai = await createGeminiClient(apiKey);
  try {
    const response = await ai.interactions.create({
      model: GEMINI_PRESS_MODEL,
      store: false,
      input: `아래 학교 홍보 원고 문단을 요청 사항에 맞춰 다듬어 JSON으로 반환해줘.
원문에 없는 사실·수치·실명·연락처는 절대 추가하지 마세요.

[요청 사항] ${instruction}

[원문]
${originalText}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: rewriteResultJsonSchema as unknown as Record<string, unknown>,
      },
      generation_config: {
        thinking_level: 'minimal',
      },
    });

    const parsed = parseJsonOutput<unknown>(response.output_text);
    return rewriteResultZodSchema.parse(parsed);
  } catch (error) {
    throw new Error(`문단 리라이트 실패: ${formatGeminiError(error)}`);
  }
}
