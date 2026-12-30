import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import {
  buildHomepageNewsHtml,
  buildPressReleaseHwpxBytes,
  HWPX_MIMETYPE,
} from '../services/export/pressReleaseHwpxBuilder';
import { extractTextFromHwpxBuffer } from '../services/parsers/hwpxPlanExtractor';
import type { PressReleaseDraft, SchoolPressProfile } from '../types/pressKit';

const sampleProfile: SchoolPressProfile = {
  schoolName: '한빛초등학교',
  educationOffice: '경기도교육청',
  slogan: '배움과 나눔의 학교',
  department: '교무기획부',
  contactRole: '홍보담당 교사',
  schoolPhone: '010-1234-5678', // Intentionally passing 010 to verify automatic redaction in HWPX
  homepageUrl: 'https://hanbit-e.goesn.kr',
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

describe('pressReleaseHwpxBuilder', () => {
  it('places uncompressed mimetype (STORE) as the very first ZIP entry and validates all XML files', async () => {
    const bytes = await buildPressReleaseHwpxBytes(sampleProfile, sampleDraft);

    // 1. Verify ZIP local file header signature (PK\x03\x04) & first entry name = "mimetype" & compression method = 0 (STORE)
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    const compressionMethod = bytes[8] | (bytes[9] << 8);
    expect(compressionMethod).toBe(0); // STORE (uncompressed)

    const fileNameLength = bytes[26] | (bytes[27] << 8);
    const firstFileName = new TextDecoder().decode(bytes.slice(30, 30 + fileNameLength));
    expect(firstFileName).toBe('mimetype');

    // 2. Inspect ZIP entries and parse XML strictly
    const zip = await JSZip.loadAsync(bytes);
    expect(await zip.file('mimetype')?.async('string')).toBe(HWPX_MIMETYPE);

    const requiredFiles = [
      'mimetype',
      'version.xml',
      'META-INF/container.xml',
      'Contents/content.hpf',
      'Contents/header.xml',
      'Contents/section0.xml',
    ];
    for (const filePath of requiredFiles) {
      expect(zip.file(filePath)).not.toBeNull();
    }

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

    // 3. Verify press release banner table, caption table, XML escaping, and 010 blocking
    const sectionXml = await zip.file('Contents/section0.xml')!.async('string');
    expect(sectionXml).toContain('[ 보 도 자 료 ]');
    expect(sectionXml).toContain('<hp:tbl');
    expect(sectionXml).toContain('photo_01_safe.jpg');
    expect(sectionXml).toContain('&amp;');
    expect(sectionXml).toContain('&lt;모종 심기&gt;');
    expect(sectionXml).not.toContain('010-1234-5678');
    expect(sectionXml).not.toContain('010-9999-0000');

    // 4. Round-trip verification with local hwpxPlanExtractor
    const extracted = await extractTextFromHwpxBuffer(bytes, 'test.hwpx');
    expect(extracted.text).toContain('한빛초, ‘생태 & AI’ 융합 프로젝트 발표회 개최');
    expect(extracted.text).toContain('생태 텃밭에서 모종을 심는 학생들');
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
