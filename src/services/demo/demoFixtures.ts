import type {
  AuditedPhoto,
  EventInputData,
  HeadlineSuggestion,
  PressKitPackage,
  SchoolPressProfile,
} from '../../types/pressKit';
import { renderRedactedPhotoDataUrl } from '../image/photoMosaicEditor';

function createSyntheticSceneDataUrl(variant: 'garden' | 'classroom'): {
  dataUrl: string;
  base64: string;
  width: number;
  height: number;
} {
  const width = 960;
  const height = 640;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  if (variant === 'garden') {
    const sky = ctx.createLinearGradient(0, 0, 0, 320);
    sky.addColorStop(0, '#93C5FD');
    sky.addColorStop(1, '#E0F2FE');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, 320);

    ctx.fillStyle = '#E7E5E4';
    ctx.fillRect(40, 120, 440, 200);
    ctx.fillStyle = '#94A3B8';
    for (let x = 70; x < 450; x += 65) {
      ctx.fillRect(x, 155, 42, 48);
      ctx.fillRect(x, 225, 42, 48);
    }

    ctx.fillStyle = '#1E3A5F';
    ctx.fillRect(520, 130, 380, 68);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('한빛초 생태 텃밭 탄소중립 체험', 542, 173);

    ctx.fillStyle = '#4D7C0F';
    ctx.fillRect(0, 320, width, 320);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(60, 420, 840, 170);

    for (let i = 0; i < 6; i++) {
      const sx = 130 + i * 135;
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(sx - 12, 470, 18, 10, -0.4, 0, Math.PI * 2);
      ctx.ellipse(sx + 12, 470, 18, 10, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#FDBA74';
    ctx.beginPath();
    ctx.arc(310, 305, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(250, 355, 120, 125);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(288, 378, 72, 34);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('5-2 김OO', 295, 400);

    ctx.fillStyle = '#64748B';
    ctx.fillRect(710, 250, 200, 95);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(755, 298, 110, 30);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('123가 4567', 763, 319);
  } else {
    ctx.fillStyle = '#F5F5F4';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#14532D';
    ctx.fillRect(100, 60, 560, 270);
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 10;
    ctx.strokeRect(100, 60, 560, 270);

    ctx.fillStyle = '#FEFCE8';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('AI·생태 융합 프로젝트 발표회', 195, 145);
    ctx.font = '18px sans-serif';
    ctx.fillText('1모둠: 우리 학교 빗물 저금통 아이디어', 180, 200);
    ctx.fillText('2모둠: 교실 전력 절감 센서 탐구', 180, 240);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(690, 90, 175, 210);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.strokeRect(690, 90, 175, 210);
    ctx.fillStyle = '#1E3A5F';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('5학년 2반 명렬표', 715, 120);
    ctx.fillStyle = '#334155';
    ctx.font = '12px sans-serif';
    for (let r = 0; r < 7; r++) {
      ctx.fillText(`${r + 1}. 학생이름  010-****-****`, 702, 148 + r * 20);
    }

    ctx.fillStyle = '#D6D3D1';
    ctx.fillRect(80, 420, 800, 180);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#3B82F6' : '#0D9488';
      ctx.fillRect(150 + i * 175, 440, 110, 130);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(205 + i * 175, 405, 34, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
  const base64 = dataUrl.split(',')[1] ?? '';
  return { dataUrl, base64, width, height };
}

export const DEMO_SCHOOL_PROFILE: SchoolPressProfile = {
  schoolName: '한빛초등학교',
  educationOffice: '경기도교육청',
  slogan: '배움과 나눔으로 미래를 여는 생태·디지털 선도학교',
  department: '교무기획부',
  contactRole: '홍보담당 교사',
  schoolPhone: '031-555-0190',
  homepageUrl: 'https://hanbit-e.goesn.kr',
  defaultTemplatePreset: 'gyeonggi',
};

export const DEMO_EVENT_INPUT: EventInputData = {
  eventTitle: '2026 한빛초 학생 주도 탄소중립 생태 텃밭 & AI 탐구 발표회',
  eventDate: '2026. 10. 15.(목)',
  eventLocation: '한빛초등학교 생태 텃밭 및 다목적실',
  targetParticipants: '5학년 학생 112명 및 담당 교직원',
  planFileName: '2026_생태텃밭_탄소중립_행사계획서.hwpx',
  planText: `1. 목적: 학생들이 학교 생태 텃밭 가꾸기와 디지털 환경 데이터 탐구를 결합하여 실천 중심의 탄소중립 역량을 함양하고자 함.
2. 일시 및 장소: 2026. 10. 15.(목) 09:30~12:10 / 본교 생태 텃밭 및 5학년 교실·다목적실
3. 대상: 5학년 재학생 112명(4개 학급)
4. 주요 활동:
   가. 학급별 가을 엽채류 모종 심기 및 토양 수분 센서 측정 체험
   나. 모둠별 교내 빗물 재활용·전력 절감 아이디어 프로젝트 발표회
   다. 수확물 지역아동센터 나눔 캠페인 계획 수립`,
  teacherNotes:
    '학생들이 직접 토양 습도 센서를 꽂아 데이터를 기록하고, 학급별 탄소 감축 실천 다짐 보드를 만들어 발표함. 날씨 맑았고 안전사고 없이 마무리됨.',
  quoteKeywords:
    '학교장: "교실 속 지식이 생태 텃밭과 디지털 탐구로 이어져 아이들이 스스로 지속가능한 미래를 설계하는 뜻깊은 자리였다"\n5학년 참여 학생: "직접 모종을 심고 토양 수분을 측정해보니 물을 아끼는 방법까지 자연스럽게 알게 되어 뿌듯했다"',
};

export const DEMO_HEADLINE_SUGGESTIONS: HeadlineSuggestion[] = [
  {
    style: 'impact',
    styleLabel: '언론 임팩트형',
    headline: '한빛초 5학년, 토양 센서 들고 텃밭으로… ‘학생 주도 탄소중립’ 실천',
    subheadline: '112명 참여 생태 텃밭·AI 데이터 탐구 발표회… 빗물 재활용·전력 절감 해법 공유',
  },
  {
    style: 'educational',
    styleLabel: '교육가치 강조형',
    headline: '한빛초, 생태전환교육과 디지털 소양 잇는 융합 프로젝트 성료',
    subheadline: '교과 지식을 환경 데이터 탐구와 지역사회 나눔 계획으로 확장한 실천 중심 교육 운영',
  },
  {
    style: 'student',
    styleLabel: '학생 성장 중심형',
    headline: '“우리가 직접 지구를 지켜요” 한빛초 생태 텃밭·AI 탐구 발표회 열려',
    subheadline: '모종 심기부터 학급 탄소 감축 다짐 보드까지… 아이들이 설계한 지속가능한 학교',
  },
];

export async function createDemoAuditedPhotos(): Promise<AuditedPhoto[]> {
  const garden = createSyntheticSceneDataUrl('garden');
  const classroom = createSyntheticSceneDataUrl('classroom');

  const gardenRisks: AuditedPhoto['privacyRisks'] = [
    {
      id: 'demo-risk-1',
      category: 'name_tag',
      label: '학생 교복 명찰',
      reason: '가슴 부위 학년·반·이름표 텍스트가 식별 가능하여 가림 처리가 권장됩니다.',
      severity: 'high',
      bbox: [580, 290, 655, 385],
      applied: true,
      source: 'ai',
    },
    {
      id: 'demo-risk-2',
      category: 'license_plate',
      label: '배경 차량 번호판',
      reason: '운동장 인근 주차 차량의 번호판 숫자가 노출되어 있습니다.',
      severity: 'high',
      bbox: [455, 775, 525, 915],
      applied: true,
      source: 'ai',
    },
    {
      id: 'demo-risk-3',
      category: 'closeup_face',
      label: '정면 근접 학생 얼굴',
      reason: '초상권 동의 여부 미확인 시 타원 블러나 스티커 가림 처리를 권장합니다.',
      severity: 'medium',
      bbox: [400, 265, 550, 380],
      applied: false,
      source: 'ai',
    },
  ];

  const classroomRisks: AuditedPhoto['privacyRisks'] = [
    {
      id: 'demo-risk-4',
      category: 'student_roster',
      label: '교실 벽면 학급 명렬표',
      reason: '칠판 우측 벽면에 부착된 학급 명렬표에 학생 이름과 연락처가 노출될 위험이 있습니다.',
      severity: 'high',
      bbox: [130, 710, 480, 910],
      applied: true,
      source: 'ai',
    },
  ];

  const safeGarden = await renderRedactedPhotoDataUrl(garden.dataUrl, gardenRisks, 'mosaic', 16, 'smile');
  const safeClassroom = await renderRedactedPhotoDataUrl(
    classroom.dataUrl,
    classroomRisks,
    'mosaic',
    16,
    'smile',
  );

  return [
    {
      id: 'photo-1',
      fileName: '생태텃밭_모종심기.jpg',
      originalDataUrl: garden.dataUrl,
      compressedBase64: garden.base64,
      safeDataUrl: safeGarden,
      width: garden.width,
      height: garden.height,
      exifStripped: true,
      auditStatus: 'audited',
      privacyRisks: gardenRisks,
      sceneSummary:
        '맑은 가을 날씨 속에 한빛초등학교 5학년 학생들이 교내 생태 텃밭에서 가을 엽채류 모종을 심고 토양 수분을 점검하고 있다. 뒤편 건물에는 탄소중립 체험 현수막이 걸려 있다.',
      altText:
        '한빛초등학교 학생들이 교내 생태 텃밭에서 가을 모종을 심으며 환경 체험 활동에 참여하는 모습',
      captionDraft: '한빛초 5학년 학생들이 교내 생태 텃밭에서 가을 엽채류 모종을 심고 있다.',
      safetyConfirmed: true,
      redactionMode: 'mosaic',
      redactionStrength: 16,
      stickerStyle: 'smile',
    },
    {
      id: 'photo-2',
      fileName: 'AI생태_프로젝트발표회.jpg',
      originalDataUrl: classroom.dataUrl,
      compressedBase64: classroom.base64,
      safeDataUrl: safeClassroom,
      width: classroom.width,
      height: classroom.height,
      exifStripped: true,
      auditStatus: 'audited',
      privacyRisks: classroomRisks,
      sceneSummary:
        '교실 칠판 앞에 AI·생태 융합 프로젝트 발표 주제가 정리되어 있으며 학생들이 자리에 앉아 모둠별 빗물 재활용 및 전력 절감 아이디어를 경청하고 있다.',
      altText:
        '칠판에 적힌 AI·생태 융합 프로젝트 발표 주제를 보며 학생들이 모둠 발표회에 참여하는 교실 모습',
      captionDraft: '5학년 학생들이 AI·생태 융합 프로젝트 발표회에서 탄소 감축 아이디어를 공유하고 있다.',
      safetyConfirmed: true,
      redactionMode: 'mosaic',
      redactionStrength: 16,
      stickerStyle: 'smile',
    },
  ];
}

export const DEMO_PRESS_KIT_PACKAGE: PressKitPackage = {
  generatedAt: new Date().toISOString(),
  factCheckNotes: [
    '참여 인원(5학년 112명, 4개 학급)과 행사 일시(2026. 10. 15.)는 계획서 원문 기준으로 반영했습니다.',
    '지역아동센터 수확물 나눔 일정은 계획서상 "계획 수립" 단계로 기재되어 있어 향후 추진 계획으로 표기했습니다.',
    '사진 2건의 명찰·차량 번호판·교실 명렬표 가림 상태와 EXIF 제거 여부를 확인한 뒤 배포하세요.',
  ],
  pressRelease: {
    releaseDate: '2026. 10. 15.(목)',
    headline: '한빛초, 생태 텃밭과 디지털 탐구 잇는 ‘학생 주도 탄소중립 체험’ 운영',
    subheadline:
      '5학년 112명 참여… 모종 심기·토양 수분 센서 측정부터 에너지 절감 프로젝트 발표까지 실천형 환경교육 펼쳐',
    leadParagraph:
      '한빛초등학교(경기도교육청 관내)는 지난 15일 본교 생태 텃밭과 다목적실에서 5학년 학생 112명을 대상으로 ‘학생 주도 탄소중립 생태 텃밭 & AI 탐구 발표회’를 운영했다. 이번 행사는 교실 속 환경 교과 지식을 실제 텃밭 가꾸기와 디지털 센서 데이터 탐구로 확장하기 위해 마련됐다.',
    bodySections: [
      {
        heading: '생태 텃밭 가꾸기와 토양 수분 센서 체험으로 실천 역량 강화',
        bullets: [
          '학생들은 학급별 텃밭 구역에 가을 엽채류 모종을 직접 심고, 토양 수분 센서를 활용해 흙의 습도 변화를 측정·기록하며 작물 생육 환경을 과학적으로 탐구했다.',
          '향후 텃밭에서 수확할 농작물은 학생 자치 논의를 거쳐 지역아동센터 나눔 캠페인으로 연계할 계획을 수립했다.',
        ],
      },
      {
        heading: '모둠별 AI·생태 융합 프로젝트 발표회로 학교 생활 속 탄소 감축 모색',
        bullets: [
          '다목적실과 교실에서 이어진 프로젝트 발표회에서는 ‘우리 학교 빗물 저금통 아이디어’, ‘교실 전력 절감 센서 탐구’ 등 일상에서 실천 가능한 탄소 감축 방안을 공유했다.',
          '각 학급은 탐구 결과를 바탕으로 ‘학급 탄소 감축 실천 다짐 보드’를 제작해 일상 속 친환경 습관을 이어가기로 했다.',
        ],
      },
    ],
    quotes: [
      {
        speaker: '한빛초등학교 학교장',
        quote:
          '교실 속 지식이 생태 텃밭과 디지털 탐구로 이어져 아이들이 스스로 지속가능한 미래를 설계하는 뜻깊은 자리였다.',
        isPlaceholder: false,
      },
      {
        speaker: '5학년 참여 학생',
        quote:
          '직접 모종을 심고 토양 수분을 측정해보니 물을 아끼는 방법까지 자연스럽게 알게 되어 뿌듯했다.',
        isPlaceholder: false,
      },
    ],
    closingNote:
      '한빛초등학교는 앞으로도 생태 전환 교육과 디지털 소양을 결합한 학생 참여형 특색 교육활동을 지속적으로 확대해 나갈 계획이다.',
    photoCaptions: [
      {
        photoId: 'photo-1',
        fileName: 'photo_01_safe.jpg',
        caption: '한빛초 5학년 학생들이 교내 생태 텃밭에서 가을 엽채류 모종을 심고 있다.',
        altText:
          '한빛초등학교 학생들이 교내 생태 텃밭에서 가을 모종을 심으며 환경 체험 활동에 참여하는 모습',
      },
      {
        photoId: 'photo-2',
        fileName: 'photo_02_safe.jpg',
        caption: '5학년 학생들이 AI·생태 융합 프로젝트 발표회에서 탄소 감축 아이디어를 공유하고 있다.',
        altText:
          '칠판에 적힌 AI·생태 융합 프로젝트 발표 주제를 보며 학생들이 모둠 발표회에 참여하는 교실 모습',
      },
    ],
  },
  homepageNews: {
    title: '5학년 학생 주도 탄소중립 생태 텃밭 & AI 탐구 발표회 현장',
    summary:
      '5학년 학생 112명이 가을 엽채류 모종 심기와 토양 수분 측정, 친환경 프로젝트 발표를 통해 탄소중립을 직접 실천했습니다.',
    bodyParagraphs: [
      '지난 10월 15일(목), 우리 학교 생태 텃밭과 다목적실에서 5학년 학생 112명이 함께한 「탄소중립 생태 텃밭 & AI 탐구 발표회」가 활기차게 열렸습니다.',
      '학생들은 가을 엽채류 모종을 정성스럽게 심고 토양 수분 센서를 꽂아 흙의 상태를 직접 데이터로 기록해 보았습니다. 이어진 모둠 발표회에서는 빗물 재활용과 교실 전력 절감 등 생활 속에서 실천할 수 있는 반짝이는 아이디어를 서로 나누었습니다.',
      '이번 활동을 통해 학생들은 자연을 아끼는 마음과 문제를 과학적으로 해결하는 힘을 함께 길렀습니다. 수확한 채소는 지역아동센터 나눔 활동으로도 이어갈 예정이니 많은 관심과 응원 부탁드립니다.',
    ],
    photoBlocks: [
      {
        photoId: 'photo-1',
        caption: '가을 햇살 아래 텃밭에 모종을 심고 토양 수분을 살펴보는 5학년 학생들',
        altText:
          '한빛초등학교 학생들이 교내 생태 텃밭에서 가을 모종을 심으며 환경 체험 활동에 참여하는 모습',
      },
      {
        photoId: 'photo-2',
        caption: '교실 전력 절감과 빗물 저금통 아이디어를 발표하는 모둠 탐구 시간',
        altText:
          '칠판에 적힌 AI·생태 융합 프로젝트 발표 주제를 보며 학생들이 모둠 발표회에 참여하는 교실 모습',
      },
    ],
    tags: ['생태전환교육', '탄소중립', 'AI융합탐구', '생태텃밭', '한빛초특색활동'],
  },
  parentSns: {
    hiclassTitle: '[활동 안내] 5학년 탄소중립 생태 텃밭 & AI 탐구 발표회 소식 전해드립니다',
    hiclassBody: `학부모님, 안녕하세요. 한빛초등학교 교무기획부입니다.

오늘(10월 15일) 5학년 학생 112명이 학교 생태 텃밭과 교실에서 「탄소중립 생태 텃밭 & AI 탐구 발표회」를 안전하고 즐겁게 마쳤습니다.

• 가을 엽채류 모종 심기 및 토양 수분 센서 측정 체험
• 우리 교실 전력 절감·빗물 재활용 프로젝트 발표 및 실천 다짐

아이들이 직접 흙을 만지고 환경 데이터를 기록하며 "물을 아끼는 방법을 자연스럽게 알게 되어 뿌듯하다"는 소감을 나누었습니다. 가정에서도 오늘 심은 모종과 학급 실천 다짐에 대해 따뜻한 대화를 나누어 주시면 감사하겠습니다.`,
    snsCaption: `🌱 흙을 만지고 데이터로 지구를 지키는 한빛초 5학년의 하루!
가을 모종을 심으며 토양 수분 센서로 직접 측정하고, 교실 전기 절감·빗물 저금통 아이디어까지 척척 발표했어요.
배움과 실천이 만나는 한빛초의 탄소중립 여정, 함께 응원해 주세요! 💚`,
    hashtags: [
      '#한빛초등학교',
      '#탄소중립실천',
      '#생태텃밭',
      '#AI생태융합',
      '#경기도교육청',
      '#학생주도프로젝트',
    ],
    translations: [
      {
        lang: 'en',
        languageLabel: 'English (영어)',
        title: '[Activity Notice] 5th Grade Eco-Garden & AI Carbon-Neutrality Showcase',
        body: 'Dear Parents, On October 15, 112 fifth-grade students safely participated in our Eco-Garden & AI Inquiry Showcase. Students planted autumn seedlings, measured soil moisture with digital sensors, and presented creative ideas for saving classroom electricity and reusing rainwater. Thank you for your warm support at home.',
      },
      {
        lang: 'vi',
        languageLabel: 'Tiếng Việt (베트남어)',
        title: '[Thông báo hoạt động] Ngày hội Vườn sinh thái & Khám phá AI khối 5',
        body: 'Kính gửi quý phụ huynh, ngày 15/10 vừa qua, 112 học sinh khối 5 đã tham gia hoạt động trồng cây giống, đo độ ẩm đất bằng cảm biến và thuyết trình ý tưởng tiết kiệm điện, tái sử dụng nước mưa. Rất mong quý phụ huynh trò chuyện và khích lệ các em tại nhà.',
      },
    ],
  },
  caseStudy: {
    title: '흙의 데이터로 지구를 설계하다: 생태 텃밭과 AI 탐구를 잇는 학생 주도 탄소중립 프로젝트',
    subtitle: '한빛초등학교 5학년 112명이 교실 밖 생태 공간과 디지털 센서를 결합한 실천형 환경교육 운영 사례',
    background:
      '기후 위기 대응을 위한 생태전환교육이 강조되고 있으나, 일회성 캠페인이나 이론 중심 수업만으로는 학생들이 생활 속 탄소 감축을 체감하기 어렵다. 한빛초등학교는 5학년 환경·실과·과학 교과를 연계하여, 학생들이 직접 작물을 기르며 토양 수분 데이터를 측정하고 교내 에너지 절감 해법을 설계하는 실천 중심 특색활동을 기획하였다.',
    processSteps: [
      {
        phase: '준비·설계 (교과 연계 및 안전·생태 환경 조성)',
        description:
          '5학년 4개 학급(112명)이 학급별 텃밭 구역을 배정받고, 가을 엽채류 생육 조건과 토양 수분 센서 측정 방법을 사전 탐색하며 모둠별 탐구 주제를 스스로 선정하였다.',
      },
      {
        phase: '실행·탐구 (생태 텃밭 모종 심기 및 AI·환경 프로젝트 발표)',
        description:
          '10월 15일 본교 생태 텃밭에서 모종을 심고 토양 습도를 실측해 기록하였으며, 이어진 다목적실 발표회에서 ‘우리 학교 빗물 저금통’, ‘교실 전력 절감 센서’ 등 구체적인 학교 환경 개선 아이디어를 공유하였다.',
      },
      {
        phase: '성찰·확산 (학급 실천 다짐 보드 및 지역사회 나눔 계획)',
        description:
          '각 학급이 일상 속 탄소 감축 실천 다짐 보드를 제작해 교실에 게시하고, 향후 수확할 텃밭 작물을 지역아동센터와 나누는 연계 캠페인 계획을 학생 자치로 수립하였다.',
      },
    ],
    studentGrowth:
      '활동에 참여한 5학년 학생들은 “직접 모종을 심고 토양 수분을 측정해보니 물을 아끼는 방법까지 자연스럽게 알게 되어 뿌듯했다”고 소감을 밝혔다. 추상적인 환경 구호에서 벗어나 데이터를 근거로 생활 문제를 진단하고 대안을 발표하는 과정에서 자기주도적 문제해결력과 생태 감수성이 함께 성장하는 변화를 확인하였다.',
    outcomesAndSuggestions:
      '생태 텃밭 체험과 디지털 센서 탐구를 결합한 본 프로젝트는 안전사고 없이 전 학급이 참여하는 학교 특색 모델로 자리매김하였다. 향후 단위학교 확산 시 학기 초 교육과정 재구성 단계에서 텃밭 수확 시기와 지역사회 나눔 일정을 연동하고, 학년군별 수준에 맞춘 환경 데이터 기록지를 보급한다면 지속가능한 생태·디지털 융합 교육 모델로 더욱 발전할 수 있을 것이다.',
  },
};
