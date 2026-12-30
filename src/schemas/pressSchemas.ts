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
});

export type PressKitPackageRaw = z.infer<typeof pressKitPackageZodSchema>;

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
      description: '보도자료 붙임 사진용 간결한 캡션 초안 (예: 학생들이 생태 텃밭에서 모종을 심고 있다.)',
    },
  },
  required: ['privacyRisks', 'sceneSummary', 'altText', 'captionDraft'],
} as const;

/**
 * JSON Schema passed to Gemini Interactions API Stage 2 response_format
 */
export const pressKitPackageJsonSchema = {
  type: 'object',
  properties: {
    factCheckNotes: {
      type: 'array',
      description:
        '입력 자료에서 확인되지 않아 공란/플레이스홀더로 남겨두었거나 교사가 배포 전 확인해야 할 사실 체크 포인트',
      items: { type: 'string' },
    },
    pressRelease: {
      type: 'object',
      properties: {
        releaseDate: {
          type: 'string',
          description: '보도자료 배포일 표기 (예: 2026. 10. 15.(목))',
        },
        headline: {
          type: 'string',
          description: '교육청·언론사 표준 보도자료 메인 제목 (임팩트 있는 기사체, 35자 내외)',
        },
        subheadline: {
          type: 'string',
          description: '부제 (핵심 활동 및 교육적 의의 요약, 1문장)',
        },
        leadParagraph: {
          type: 'string',
          description: '육하원칙에 따라 행사 핵심을 압축한 리드 문단 (2~3문장)',
        },
        bodySections: {
          type: 'array',
          description: '□ 핵심 내용과 ○ 세부 활동으로 구성된 보도자료 본문 섹션 (2~3개)',
          items: {
            type: 'object',
            properties: {
              heading: {
                type: 'string',
                description: '소제목 (□ 기호 없이 핵심 문구만 작성)',
              },
              bullets: {
                type: 'array',
                items: { type: 'string' },
                description: '세부 활동 설명 문장 (○ 기호 없이 작성)',
              },
            },
            required: ['heading', 'bullets'],
          },
        },
        quotes: {
          type: 'array',
          description:
            '교사가 입력한 실제 소감 키워드 기반 인용문. 미입력 시 허구 창작 금지 및 [학교장/참여 학생 소감 입력란] 플레이스홀더 사용',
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
        closingNote: {
          type: 'string',
          description: '향후 계획 또는 교육적 기대효과 마무리 1문단',
        },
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
        title: { type: 'string', description: '학교 홈페이지 포토뉴스 게시글 제목' },
        summary: { type: 'string', description: '목록 미리보기용 1~2문장 요약' },
        bodyParagraphs: {
          type: 'array',
          items: { type: 'string' },
          description: '학생·학부모가 읽기 편한 따뜻하고 명료한 포토뉴스 본문 문단 (2~4문단)',
        },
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
        tags: {
          type: 'array',
          items: { type: 'string' },
        },
      },
      required: ['title', 'summary', 'bodyParagraphs', 'photoBlocks', 'tags'],
    },
    parentSns: {
      type: 'object',
      properties: {
        hiclassTitle: {
          type: 'string',
          description: '하이클래스/e알리미 학부모 알림장 제목',
        },
        hiclassBody: {
          type: 'string',
          description: '학부모님께 전하는 정중하고 따뜻한 알림장 안내 문구',
        },
        snsCaption: {
          type: 'string',
          description: '학교 공식 인스타그램/블로그/SNS용 짧고 경쾌한 홍보 문구',
        },
        hashtags: {
          type: 'array',
          items: { type: 'string' },
        },
      },
      required: ['hiclassTitle', 'hiclassBody', 'snsCaption', 'hashtags'],
    },
  },
  required: ['factCheckNotes', 'pressRelease', 'homepageNews', 'parentSns'],
} as const;
