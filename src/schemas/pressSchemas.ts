import { z } from 'zod';

const bboxSchema = z.tuple([
  z.number().min(0).max(1000),
  z.number().min(0).max(1000),
  z.number().min(0).max(1000),
  z.number().min(0).max(1000),
]);

export const photoAuditRiskZodSchema = z.object({
  category: z.enum([
    'name_tag',
    'student_roster',
    'license_plate',
    'closeup_face',
    'personal_info_other',
  ]),
  label: z.string().min(1),
  reason: z.string().min(1),
  severity: z.enum(['high', 'medium', 'low']),
  bbox: bboxSchema,
});

export const photoAuditZodSchema = z.object({
  privacyRisks: z.array(photoAuditRiskZodSchema),
  sceneSummary: z.string().min(1),
  altText: z.string().min(1),
  captionDraft: z.string().min(1),
});

export type PhotoAuditResult = z.infer<typeof photoAuditZodSchema>;

export const caseStudyZodSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().min(1),
  background: z.string().min(1),
  processSteps: z.array(
    z.object({
      phase: z.string().min(1),
      description: z.string().min(1),
    }),
  ),
  studentGrowth: z.string().min(1),
  outcomesAndSuggestions: z.string().min(1),
});

export const pressKitPackageZodSchema = z.object({
  factCheckNotes: z.array(z.string()),
  pressRelease: z.object({
    releaseDate: z.string().min(1),
    headline: z.string().min(1),
    subheadline: z.string().min(1),
    leadParagraph: z.string().min(1),
    bodySections: z.array(
      z.object({
        heading: z.string().min(1),
        bullets: z.array(z.string().min(1)),
      }),
    ),
    quotes: z.array(
      z.object({
        speaker: z.string().min(1),
        quote: z.string().min(1),
        isPlaceholder: z.boolean(),
      }),
    ),
    closingNote: z.string(),
    photoCaptions: z.array(
      z.object({
        photoId: z.string().min(1),
        caption: z.string().min(1),
        altText: z.string().min(1),
      }),
    ),
  }),
  homepageNews: z.object({
    title: z.string().min(1),
    summary: z.string().min(1),
    bodyParagraphs: z.array(z.string().min(1)),
    photoBlocks: z.array(
      z.object({
        photoId: z.string().min(1),
        caption: z.string().min(1),
        altText: z.string().min(1),
      }),
    ),
    tags: z.array(z.string()),
  }),
  parentSns: z.object({
    hiclassTitle: z.string().min(1),
    hiclassBody: z.string().min(1),
    snsCaption: z.string().min(1),
    hashtags: z.array(z.string()),
  }),
  caseStudy: caseStudyZodSchema,
});

export type PressKitPackageRaw = z.infer<typeof pressKitPackageZodSchema>;

export const headlineSuggestionsZodSchema = z.object({
  suggestions: z.array(
    z.object({
      style: z.enum(['impact', 'educational', 'student']),
      styleLabel: z.string().min(1),
      headline: z.string().min(1),
      subheadline: z.string().min(1),
    }),
  ),
});

export const rewriteResultZodSchema = z.object({
  rewrittenText: z.string().min(1),
  changeSummary: z.string(),
});

export const translatedNoticeZodSchema = z.object({
  translations: z.array(
    z.object({
      lang: z.enum(['en', 'zh', 'vi', 'ja', 'ru']),
      languageLabel: z.string().min(1),
      title: z.string().min(1),
      body: z.string().min(1),
    }),
  ),
});

export const annualReportZodSchema = z.object({
  academicYear: z.string().min(1),
  reportTitle: z.string().min(1),
  executiveSummary: z.string().min(1),
  featuredPrograms: z.array(
    z.object({
      eventDate: z.string().min(1),
      programTitle: z.string().min(1),
      keyActivities: z.string().min(1),
      outcomes: z.string().min(1),
    }),
  ),
  overallImpact: z.string().min(1),
  nextYearPlan: z.string().min(1),
});

/**
 * JSON Schema passed to Gemini Interactions API Stage 1 response_format
 */
export const photoAuditJsonSchema = {
  type: 'object',
  properties: {
    privacyRisks: {
      type: 'array',
      description:
        '학교 행사 사진 게시 전 모자이크/블러 처리가 권장되는 개인정보·초상권 위험 영역 목록',
      items: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: [
              'name_tag',
              'student_roster',
              'license_plate',
              'closeup_face',
              'personal_info_other',
            ],
          },
          label: {
            type: 'string',
            description: '위험 항목 짧은 한국어 라벨 (예: 학생 교복 명찰, 뒷벽 학급 명렬표)',
          },
          reason: {
            type: 'string',
            description: '모자이크 권장 사유 1문장',
          },
          severity: {
            type: 'string',
            enum: ['high', 'medium', 'low'],
          },
          bbox: {
            type: 'array',
            description: '정규화 좌표 [ymin, xmin, ymax, xmax] (0~1000 정수)',
            items: { type: 'number' },
            minItems: 4,
            maxItems: 4,
          },
        },
        required: ['category', 'label', 'reason', 'severity', 'bbox'],
      },
    },
    sceneSummary: {
      type: 'string',
      description: '보도자료 본문과 사진 캡션 작성에 활용할 객관적 현장 활동 묘사 (2문장)',
    },
    altText: {
      type: 'string',
      description: '공공기관(학교) 웹접근성 기준에 맞는 간결하고 명확한 이미지 대체 텍스트 (1문장)',
    },
    captionDraft: {
      type: 'string',
      description: '보도자료 붙임 사진용 간결한 캡션 초안',
    },
  },
  required: ['privacyRisks', 'sceneSummary', 'altText', 'captionDraft'],
} as const;

/**
 * JSON Schema passed to Gemini Interactions API Stage 2 response_format
 * Now includes 4th channel: caseStudy (교육청 우수사례 원고)
 */
export const pressKitPackageJsonSchema = {
  type: 'object',
  properties: {
    factCheckNotes: {
      type: 'array',
      description: '배포 전 교사가 확인해야 할 사실 체크 포인트',
      items: { type: 'string' },
    },
    pressRelease: {
      type: 'object',
      properties: {
        releaseDate: { type: 'string' },
        headline: { type: 'string' },
        subheadline: { type: 'string' },
        leadParagraph: { type: 'string' },
        bodySections: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              heading: { type: 'string' },
              bullets: { type: 'array', items: { type: 'string' } },
            },
            required: ['heading', 'bullets'],
          },
        },
        quotes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              speaker: { type: 'string' },
              quote: { type: 'string' },
              isPlaceholder: { type: 'boolean' },
            },
            required: ['speaker', 'quote', 'isPlaceholder'],
          },
        },
        closingNote: { type: 'string' },
        photoCaptions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              photoId: { type: 'string' },
              caption: { type: 'string' },
              altText: { type: 'string' },
            },
            required: ['photoId', 'caption', 'altText'],
          },
        },
      },
      required: [
        'releaseDate',
        'headline',
        'subheadline',
        'leadParagraph',
        'bodySections',
        'quotes',
        'closingNote',
        'photoCaptions',
      ],
    },
    homepageNews: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        bodyParagraphs: { type: 'array', items: { type: 'string' } },
        photoBlocks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              photoId: { type: 'string' },
              caption: { type: 'string' },
              altText: { type: 'string' },
            },
            required: ['photoId', 'caption', 'altText'],
          },
        },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['title', 'summary', 'bodyParagraphs', 'photoBlocks', 'tags'],
    },
    parentSns: {
      type: 'object',
      properties: {
        hiclassTitle: { type: 'string' },
        hiclassBody: { type: 'string' },
        snsCaption: { type: 'string' },
        hashtags: { type: 'array', items: { type: 'string' } },
      },
      required: ['hiclassTitle', 'hiclassBody', 'snsCaption', 'hashtags'],
    },
    caseStudy: {
      type: 'object',
      description: '교육청 우수사례 공모전·장학자료·학교소식지용 심층 사례 원고 (1,200~1,600자 수준)',
      properties: {
        title: { type: 'string' },
        subtitle: { type: 'string' },
        background: { type: 'string', description: '추진 배경 및 교육적 필요성' },
        processSteps: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              phase: { type: 'string', description: '단계명 (예: 1단계 준비·설계)' },
              description: { type: 'string' },
            },
            required: ['phase', 'description'],
          },
        },
        studentGrowth: { type: 'string', description: '학생 배움과 변화 (사실 기반 서술)' },
        outcomesAndSuggestions: { type: 'string', description: '운영 성과 및 향후 확산 제언' },
      },
      required: [
        'title',
        'subtitle',
        'background',
        'processSteps',
        'studentGrowth',
        'outcomesAndSuggestions',
      ],
    },
  },
  required: ['factCheckNotes', 'pressRelease', 'homepageNews', 'parentSns', 'caseStudy'],
} as const;

export const headlineSuggestionsJsonSchema = {
  type: 'object',
  properties: {
    suggestions: {
      type: 'array',
      minItems: 3,
      maxItems: 3,
      items: {
        type: 'object',
        properties: {
          style: { type: 'string', enum: ['impact', 'educational', 'student'] },
          styleLabel: { type: 'string' },
          headline: { type: 'string' },
          subheadline: { type: 'string' },
        },
        required: ['style', 'styleLabel', 'headline', 'subheadline'],
      },
    },
  },
  required: ['suggestions'],
} as const;

export const rewriteResultJsonSchema = {
  type: 'object',
  properties: {
    rewrittenText: { type: 'string' },
    changeSummary: { type: 'string' },
  },
  required: ['rewrittenText', 'changeSummary'],
} as const;

export const translatedNoticeJsonSchema = {
  type: 'object',
  properties: {
    translations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          lang: { type: 'string', enum: ['en', 'zh', 'vi', 'ja', 'ru'] },
          languageLabel: { type: 'string' },
          title: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['lang', 'languageLabel', 'title', 'body'],
      },
    },
  },
  required: ['translations'],
} as const;

export const annualReportJsonSchema = {
  type: 'object',
  properties: {
    academicYear: { type: 'string' },
    reportTitle: { type: 'string' },
    executiveSummary: { type: 'string' },
    featuredPrograms: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          eventDate: { type: 'string' },
          programTitle: { type: 'string' },
          keyActivities: { type: 'string' },
          outcomes: { type: 'string' },
        },
        required: ['eventDate', 'programTitle', 'keyActivities', 'outcomes'],
      },
    },
    overallImpact: { type: 'string' },
    nextYearPlan: { type: 'string' },
  },
  required: [
    'academicYear',
    'reportTitle',
    'executiveSummary',
    'featuredPrograms',
    'overallImpact',
    'nextYearPlan',
  ],
} as const;
