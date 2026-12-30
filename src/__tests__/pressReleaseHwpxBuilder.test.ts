import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import {
  buildAnnualReportHwpxBytes,
  buildCaseStudyHwpxBytes,
  buildHomepageNewsHtml,
  buildPressReleaseHwpxBytes,
  HWPX_MIMETYPE,
} from '../services/export/pressReleaseHwpxBuilder';
import { extractTextFromHwpxBuffer } from '../services/parsers/hwpxPlanExtractor';
import type {
  AnnualReportDraft,
  AuditedPhoto,
  CaseStudyDraft,
  PressReleaseDraft,
  SchoolPressProfile,
} from '../types/pressKit';

const sampleProfile: SchoolPressProfile = {
  schoolName: '한빛초등학교',
  educationOffice: '경기도교육청',
  slogan: '배움과 나눔의 학교',
  department: '교무기획부',
  contactRole: '홍보담당 교사',
  schoolPhone: '010-1234-5678',
  homepageUrl: 'https://hanbit-e.goesn.kr',
  defaultTemplatePreset: 'gyeonggi',
};

const sampleDraft: PressReleaseDraft = {
  releaseDate: '2026. 10. 15.(목)',
  headline: '한빛초, ‘생태 & AI’ 융합 프로젝트 발표회 개최',
  subheadline: '5학년 112명 참여… 탄소중립 실천 <모종 심기> 및 센서 탐구',
  leadParagraph: '한빛초등학교는 15일 본교 생태 텃밭에서 탄소중립 체험 활동을 진행했다.',
  bodySections: [
    {
      heading: '생태 텃밭 & 센서 탐구 활동',
      bullets: ['학생들이 토양 수분을 측정했다.', '교사 연락처 010-9999-0000 노출 테스트.'],
    },
  ],
  quotes: [
    {
      speaker: '학교장',
      quote: '아이들이 스스로 미래를 설계하는 뜻깊은 자리였다.',
      isPlaceholder: false,
    },
  ],
  closingNote: '앞으로도 특색 교육활동을 확대할 계획이다.',
  photoCaptions: [
    {
      photoId: 'photo-1',
      fileName: 'photo_01_safe.jpg',
      caption: '생태 텃밭에서 모종을 심는 학생들',
      altText: '한빛초등학교 학생들이 생태 텃밭에서 가을 모종을 심는 모습',
    },
  ],
};

// Minimal valid base64 payload representing an embedded JPEG
const TINY_JPEG_B64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

const samplePhoto: AuditedPhoto = {
  id: 'photo-1',
  fileName: 'garden.jpg',
  originalDataUrl: `data:image/jpeg;base64,${TINY_JPEG_B64}`,
  compressedBase64: TINY_JPEG_B64,
  safeDataUrl: `data:image/jpeg;base64,${TINY_JPEG_B64}`,
  width: 960,
  height: 640,
  exifStripped: true,
  auditStatus: 'audited',
  privacyRisks: [],
  sceneSummary: '생태 텃밭 활동',
  altText: '모종 심는 학생들',
  captionDraft: '모종 심기',
  safetyConfirmed: true,
  redactionMode: 'mosaic',
  redactionStrength: 16,
  stickerStyle: 'smile',
};

describe('pressReleaseHwpxBuilder', () => {
  it('places uncompressed mimetype (STORE) first and embeds BinData safe photos & <hp:pic> when embedPhotos=true', async () => {
    const bytes = await buildPressReleaseHwpxBytes(sampleProfile, sampleDraft, [samplePhoto], {
      embedPhotos: true,
      templatePreset: 'gyeonggi',
    });

    // 1. Verify ZIP local file header signature & uncompressed mimetype as very first entry
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    const compressionMethod = bytes[8] | (bytes[9] << 8);
    expect(compressionMethod).toBe(0); // STORE

    const fileNameLength = bytes[26] | (bytes[27] << 8);
    const firstFileName = new TextDecoder().decode(bytes.slice(30, 30 + fileNameLength));
    expect(firstFileName).toBe('mimetype');

    // 2. Verify ZIP contents & embedded image manifest
    const zip = await JSZip.loadAsync(bytes);
    expect(await zip.file('mimetype')?.async('string')).toBe(HWPX_MIMETYPE);
    expect(zip.file('BinData/photo_01_safe.jpg')).not.toBeNull();

    const contentHpf = await zip.file('Contents/content.hpf')!.async('string');
    expect(contentHpf).toContain('id="img1"');
    expect(contentHpf).toContain('href="BinData/photo_01_safe.jpg"');
    expect(contentHpf).toContain('isEmbeded="1"');

    // 3. Validate all XML parts strictly
    const parser = new DOMParser();
    for (const xmlPath of [
      'version.xml',
      'META-INF/container.xml',
      'Contents/content.hpf',
      'Contents/header.xml',
      'Contents/section0.xml',
    ]) {
      const xmlText = await zip.file(xmlPath)!.async('string');
      const doc = parser.parseFromString(xmlText, 'application/xml');
      expect(doc.getElementsByTagName('parsererror').length).toBe(0);
    }

    // 4. Verify Gyeonggi preset banner, <hp:pic> reference, XML escaping, and 010 blocking
    const sectionXml = await zip.file('Contents/section0.xml')!.async('string');
    expect(sectionXml).toContain('경기도교육청 학교소식');
    expect(sectionXml).toContain('<hp:pic');
    expect(sectionXml).toContain('binaryItemIDRef="img1"');
    expect(sectionXml).toContain('&amp;');
    expect(sectionXml).toContain('&lt;모종 심기&gt;');
    expect(sectionXml).not.toContain('010-1234-5678');
    expect(sectionXml).not.toContain('010-9999-0000');

    // 5. Round-trip verification with local hwpxPlanExtractor
    const extracted = await extractTextFromHwpxBuffer(bytes, 'test.hwpx');
    expect(extracted.text).toContain('한빛초, ‘생태 & AI’ 융합 프로젝트 발표회 개최');
  });

  it('builds valid Case Study and Annual Report .hwpx documents', async () => {
    const caseStudy: CaseStudyDraft = {
      title: '생태 텃밭과 AI 탐구 우수사례',
      subtitle: '학생 주도 탄소중립 프로젝트',
      background: '추진 배경 내용입니다.',
      processSteps: [{ phase: '1단계 설계', description: '교과 연계 계획을 수립했다.' }],
      studentGrowth: '학생들의 문제해결력이 성장했다.',
      outcomesAndSuggestions: '향후 전 학년으로 확산할 계획이다.',
    };
    const caseBytes = await buildCaseStudyHwpxBytes(sampleProfile, caseStudy);
    const caseExtracted = await extractTextFromHwpxBuffer(caseBytes, 'case.hwpx');
    expect(caseExtracted.text).toContain('생태 텃밭과 AI 탐구 우수사례');

    const annual: AnnualReportDraft = {
      schoolName: '한빛초등학교',
      educationOffice: '경기도교육청',
      academicYear: '2026학년도',
      reportTitle: '2026학년도 특색교육 운영 성과보고서',
      executiveSummary: '연간 3회 특색활동을 성공적으로 운영했다.',
      featuredPrograms: [
        {
          eventDate: '2026. 10. 15.',
          programTitle: '탄소중립 생태 텃밭',
          keyActivities: '모종 심기 및 센서 탐구',
          outcomes: '학생 생태 감수성 향상',
        },
      ],
      overallImpact: '학교 공동체 만족도 제고',
      nextYearPlan: '지역사회 연계 확대',
    };
    const annualBytes = await buildAnnualReportHwpxBytes(annual);
    const annualExtracted = await extractTextFromHwpxBuffer(annualBytes, 'annual.hwpx');
    expect(annualExtracted.text).toContain('2026학년도 특색교육 운영 성과보고서');
    expect(annualExtracted.text).toContain('탄소중립 생태 텃밭');
  });

  it('builds accessible homepage HTML with escaped alt attributes', () => {
    const html = buildHomepageNewsHtml(
      {
        title: '생태 & AI <체험> 소식',
        summary: '요약',
        bodyParagraphs: ['첫 번째 문단입니다.'],
        photoBlocks: [
          {
            photoId: 'photo-1',
            caption: '모종 심는 모습',
            altText: '학생들이 "생태 텃밭"에서 모종을 심는 장면',
          },
        ],
        tags: ['탄소중립'],
      },
      [],
    );
    expect(html).toContain('alt="학생들이 &quot;생태 텃밭&quot;에서 모종을 심는 장면"');
    expect(html).toContain('<figure');
    expect(html).toContain('<figcaption');
    expect(html).toContain('생태 &amp; AI &lt;체험&gt; 소식');
  });
});
