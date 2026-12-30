import {
  annualReportJsonSchema,
  annualReportZodSchema,
} from '../../schemas/pressSchemas';
import type {
  AnnualReportDraft,
  SavedPressRecord,
  SchoolPressProfile,
} from '../../types/pressKit';
import {
  createGeminiClient,
  formatGeminiError,
  GEMINI_PRESS_MODEL,
  parseJsonOutput,
} from './geminiClient';

function collectMediaCoverage(records: SavedPressRecord[]) {
  return records.flatMap((rec) =>
    (rec.publishedUrls ?? [])
      .filter((u) => u.mediaName.trim() || u.url.trim())
      .map((u) => ({
        eventTitle: rec.pressKit.pressRelease.headline || rec.eventTitle,
        mediaName: u.mediaName || '언론 매체',
        publishedDate: u.publishedDate || rec.pressKit.pressRelease.releaseDate || rec.savedAt.slice(0, 10),
        url: u.url,
      })),
  );
}

/**
 * Local offline aggregator for selected SavedPressRecords, including tracked media coverage links.
 */
export function buildLocalAnnualReportDraft(
  profile: SchoolPressProfile,
  records: SavedPressRecord[],
): AnnualReportDraft {
  const year = new Date().getFullYear().toString();
  const mediaCoverageList = collectMediaCoverage(records);

  return {
    schoolName: profile.schoolName,
    educationOffice: profile.educationOffice,
    academicYear: `${year}학년도`,
    reportTitle: `${year}학년도 ${profile.schoolName} 특색교육활동 운영 성과보고서`,
    executiveSummary: `${profile.schoolName}은(는) “${profile.slogan}” 비전 아래 총 ${records.length}건의 주요 특색교육활동을 내실 있게 운영하였으며${mediaCoverageList.length > 0 ? `, 지역 언론·교육청 소식지 등 총 ${mediaCoverageList.length}건의 대외 보도 실적을 달성하였다.` : ', 교육공동체와 투명하게 성과를 공유하였다.'}`,
    featuredPrograms: records.map((rec) => ({
      eventDate: rec.pressKit.pressRelease.releaseDate || rec.savedAt.slice(0, 10),
      programTitle: rec.pressKit.pressRelease.headline || rec.eventTitle,
      keyActivities: rec.pressKit.pressRelease.leadParagraph,
      outcomes:
        rec.pressKit.caseStudy?.outcomesAndSuggestions ||
        rec.pressKit.pressRelease.closingNote ||
        '학생 참여 중심 특색교육활동 성공적 운영',
    })),
    mediaCoverageList,
    overallImpact: `총 ${records.length}회의 현장 중심 특색교육활동을 통해 교실 배움을 삶과 지역사회로 확장하였으며, 초상권·개인정보 안전점검을 거쳐 교육공동체와 투명하게 성과를 공유하였다.`,
    nextYearPlan:
      '차년도에는 학생 자치 기획 비중을 더욱 확대하고, 교육과정 연계 프로젝트와 지역사회 나눔 활동을 정례화하여 지속가능한 학교 특색 모델을 고도화할 계획이다.',
  };
}

/**
 * Uses gemini-3.5-flash-lite to synthesize multiple archived press releases & media coverage
 * into an Education Office Annual School Feature Program Performance Report.
 */
export async function generateAnnualReportWithGemini(
  apiKey: string,
  profile: SchoolPressProfile,
  records: SavedPressRecord[],
): Promise<AnnualReportDraft> {
  if (records.length === 0) {
    throw new Error('연간 성과보고서에 포함할 보도자료를 1건 이상 선택해주세요.');
  }

  const mediaCoverageList = collectMediaCoverage(records);
  const ai = await createGeminiClient(apiKey);
  const digest = records
    .map(
      (rec, i) =>
        `[${i + 1}] 일시: ${rec.pressKit.pressRelease.releaseDate} | 상태: ${rec.publishStatus ?? 'draft'} | 제목: ${rec.pressKit.pressRelease.headline}\n` +
        `요약: ${rec.pressKit.pressRelease.leadParagraph}\n` +
        `마무리/성과: ${rec.pressKit.caseStudy?.outcomesAndSuggestions ?? rec.pressKit.pressRelease.closingNote}` +
        (rec.publishedUrls?.length
          ? `\n언론 보도: ${rec.publishedUrls.map((u) => `${u.mediaName}(${u.publishedDate ?? ''})`).join(', ')}`
          : ''),
    )
    .join('\n\n');

  try {
    const response = await ai.interactions.create({
      model: GEMINI_PRESS_MODEL,
      store: false,
      input: `당신은 한국 학교 교육과정 평가 및 시도교육청 특색사업 성과보고서 작성 전문가입니다.
아래 ${profile.schoolName}(${profile.educationOffice})에서 올해 추진한 ${records.length}건의 행사 보도자료 기록을 종합해 공문 제출용 「연간 특색교육활동 운영 성과보고서」를 JSON으로 작성해줘.
기록에 없는 수치나 행사는 절대 지어내지 마세요.

[학교 비전] ${profile.slogan}
[언론 보도 실적 건수] ${mediaCoverageList.length}건

[선택된 행사 기록 ${records.length}건]
${digest}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: annualReportJsonSchema as unknown as Record<string, unknown>,
      },
      generation_config: {
        thinking_level: 'medium',
      },
    });

    const parsed = parseJsonOutput<unknown>(response.output_text);
    const validated = annualReportZodSchema.parse(parsed);

    return {
      schoolName: profile.schoolName,
      educationOffice: profile.educationOffice,
      mediaCoverageList,
      ...validated,
    };
  } catch (error) {
    throw new Error(`연간 성과보고서 생성 실패: ${formatGeminiError(error)}`);
  }
}
