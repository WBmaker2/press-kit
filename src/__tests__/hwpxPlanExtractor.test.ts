import { describe, expect, it } from 'vitest';
import { extractEventMetadataFromPlanText } from '../services/parsers/hwpxPlanExtractor';
import { parseRecordBackup, serializeRecordBackup } from '../services/storage/pressDb';
import { DEMO_EVENT_INPUT, DEMO_PRESS_KIT_PACKAGE } from '../services/demo/demoFixtures';
import type { SavedPressRecord } from '../types/pressKit';

describe('hwpxPlanExtractor metadata auto-fill & pressDb backup', () => {
  it('auto-extracts title, date, location, and participants from Korean school plan text', () => {
    const sampleText = `2026 한빛초 학생 주도 탄소중립 생태 텃밭 체험 계획서
1. 목적: 실천 중심 탄소중립 역량 함양
2. 일시 및 장소: 2026. 10. 15.(목) 09:30~12:10 / 본교 생태 텃밭 및 다목적실
3. 대상: 5학년 재학생 112명(4개 학급)`;

    const meta = extractEventMetadataFromPlanText(sampleText);
    expect(meta.detectedTitle).toContain('탄소중립 생태 텃밭 체험 계획서');
    expect(meta.detectedDate).toContain('2026. 10. 15.(목)');
    expect(meta.detectedLocation).toContain('본교 생태 텃밭');
    expect(meta.detectedParticipants).toContain('5학년 재학생 112명');
  });

  it('serializes and restores .presskit.json handover backup cleanly', () => {
    const record: SavedPressRecord = {
      id: 'rec-test-1',
      savedAt: '2026-12-30T10:00:00.000Z',
      eventTitle: DEMO_EVENT_INPUT.eventTitle,
      schoolName: '한빛초등학교',
      eventInput: DEMO_EVENT_INPUT,
      pressKit: DEMO_PRESS_KIT_PACKAGE,
      photoMeta: [
        {
          id: 'photo-1',
          fileName: 'sample.jpg',
          altText: '샘플 설명',
          sceneSummary: '장면 요약',
          riskCount: 2,
          appliedRiskCount: 2,
        },
      ],
    };

    const json = serializeRecordBackup(record);
    const restored = parseRecordBackup(json);
    expect(restored.id).toBe('rec-test-1');
    expect(restored.pressKit.caseStudy.title).toBe(DEMO_PRESS_KIT_PACKAGE.caseStudy.title);
    expect(restored.photoMeta).toHaveLength(1);
  });
});
