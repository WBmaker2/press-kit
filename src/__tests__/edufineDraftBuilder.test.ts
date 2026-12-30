import { describe, expect, it } from 'vitest';
import { buildEdufineApprovalDraft } from '../services/export/edufineDraftBuilder';
import {
  buildAnnualReportHwpxBytes,
  buildEdufineDraftHwpxBytes,
} from '../services/export/pressReleaseHwpxBuilder';
import { buildLocalAnnualReportDraft } from '../services/gemini/annualReportBuilder';
import { extractTextFromHwpxBuffer } from '../services/parsers/hwpxPlanExtractor';
import {
  DEMO_EVENT_INPUT,
  DEMO_PRESS_KIT_PACKAGE,
  DEMO_SCHOOL_PROFILE,
} from '../services/demo/demoFixtures';
import type { SavedPressRecord } from '../types/pressKit';

describe('edufineDraftBuilder & annual report media coverage', () => {
  it('generates MOIS-compliant K-Edufine internal approval draft and blocks 010 numbers', async () => {
    const leakyProfile = { ...DEMO_SCHOOL_PROFILE, schoolPhone: '010-7777-8888' };
    const draft = buildEdufineApprovalDraft(
      leakyProfile,
      DEMO_EVENT_INPUT,
      DEMO_PRESS_KIT_PACKAGE.pressRelease,
      [],
      '한빛초-1234(2026. 10. 10.)',
    );

    expect(draft.bodyText).toContain('1. 관련: 한빛초-1234(2026. 10. 10.)');
    expect(draft.bodyText).toContain('가. 행사 개요');
    expect(draft.bodyText).toContain('붙임');
    expect(draft.bodyText).toContain('끝.');
    expect(draft.bodyText).not.toContain('010-7777-8888');

    const bytes = await buildEdufineDraftHwpxBytes(leakyProfile, draft);
    const extracted = await extractTextFromHwpxBuffer(bytes, 'edufine.hwpx');
    expect(extracted.text).toContain('한빛초-1234');
    expect(extracted.text).toContain('끝.');
  });

  it('includes tracked media coverage links inside generated annual report .hwpx', async () => {
    const rec: SavedPressRecord = {
      id: 'rec-media-1',
      savedAt: '2026-10-16T01:00:00.000Z',
      eventTitle: DEMO_PRESS_KIT_PACKAGE.pressRelease.headline,
      schoolName: DEMO_SCHOOL_PROFILE.schoolName,
      eventInput: DEMO_EVENT_INPUT,
      pressKit: DEMO_PRESS_KIT_PACKAGE,
      photoMeta: [],
      publishStatus: 'published',
      category: 'eco',
      publishedUrls: [
        {
          mediaName: '경기교육신문',
          url: 'https://example.com/article/101',
          publishedDate: '2026-10-16',
        },
      ],
    };

    const report = buildLocalAnnualReportDraft(DEMO_SCHOOL_PROFILE, [rec]);
    expect(report.mediaCoverageList).toHaveLength(1);
    expect(report.mediaCoverageList?.[0].mediaName).toBe('경기교육신문');

    const bytes = await buildAnnualReportHwpxBytes(report);
    const extracted = await extractTextFromHwpxBuffer(bytes, 'annual_media.hwpx');
    expect(extracted.text).toContain('대외 언론·교육청 보도 실적');
    expect(extracted.text).toContain('경기교육신문');
    expect(extracted.text).toContain('https://example.com/article/101');
  });
});
