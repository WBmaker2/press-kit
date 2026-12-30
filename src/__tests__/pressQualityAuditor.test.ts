import { describe, expect, it } from 'vitest';
import { auditPressReleaseQuality } from '../services/parsers/pressQualityAuditor';
import { DEMO_PRESS_KIT_PACKAGE, DEMO_SCHOOL_PROFILE } from '../services/demo/demoFixtures';
import type { PressReleaseDraft } from '../types/pressKit';

describe('pressQualityAuditor', () => {
  it('awards A grade to a clean, fact-based press release draft', () => {
    const report = auditPressReleaseQuality(
      DEMO_SCHOOL_PROFILE,
      DEMO_PRESS_KIT_PACKAGE.pressRelease,
      [],
    );
    expect(report.grade).toBe('A');
    expect(report.score).toBeGreaterThanOrEqual(90);
    expect(report.issues).toHaveLength(0);
  });

  it('detects bureaucratic remnants, exaggerated/sensitive terms, missing 5W1H, and placeholders', () => {
    const badDraft: PressReleaseDraft = {
      releaseDate: '2026. 10. 15.',
      headline: '우리 학교 최고의 획기적 행사 개최 안내입니다 정말 길게 작성된 보도자료 제목 테스트용 문장입니다',
      subheadline: '부제',
      leadParagraph: '행사를 추진함. 장애우 학생들도 참여하고자 함.',
      bodySections: [{ heading: '개요', bullets: ['압도적 성과로 운영 예정임.'] }],
      quotes: [
        {
          speaker: '학교장',
          quote: '[학교장/참여 학생 소감 입력란]',
          isPlaceholder: true,
        },
      ],
      closingNote: '마무리',
      photoCaptions: [],
    };

    const report = auditPressReleaseQuality(DEMO_SCHOOL_PROFILE, badDraft, []);
    expect(report.score).toBeLessThan(70);
    expect(report.grade).toBe('C');
    expect(report.issues.some((i) => i.category === '5w1h')).toBe(true);
    expect(report.issues.some((i) => i.category === 'bureaucratic_tone')).toBe(true);
    expect(report.issues.some((i) => i.category === 'exaggeration')).toBe(true);
    expect(report.issues.some((i) => i.category === 'placeholder')).toBe(true);
    expect(report.issues.some((i) => i.category === 'readability')).toBe(true);
  });
});
