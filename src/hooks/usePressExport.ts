import { useCallback, useState } from 'react';
import { buildEdufineApprovalDraft } from '../services/export/edufineDraftBuilder';
import {
  buildAnnualReportHwpxBlob,
  buildCaseStudyHwpxBlob,
  buildEdufineDraftHwpxBlob,
  buildPressReleaseHwpxBlob,
  buildSafePressKitZipBlob,
  sanitizeFileSlug,
  triggerBrowserDownload,
} from '../services/export/pressReleaseHwpxBuilder';
import {
  buildLocalAnnualReportDraft,
  generateAnnualReportWithGemini,
} from '../services/gemini/annualReportBuilder';
import type { RenderedCardSlide } from '../services/image/cardNewsRenderer';
import { renderSchoolA4PosterDataUrl } from '../services/image/posterRenderer';
import type {
  AuditedPhoto,
  EventInputData,
  HwpxExportOptions,
  PressKitPackage,
  SavedPressRecord,
  SchoolPressProfile,
} from '../types/pressKit';

interface UsePressExportParams {
  apiKey: string;
  schoolProfile: SchoolPressProfile;
  eventInput: EventInputData;
  pressKit: PressKitPackage | null;
  photos: AuditedPhoto[];
  hwpxOptions: HwpxExportOptions;
  renderedCardSlides: RenderedCardSlide[];
  records: SavedPressRecord[];
  flashStatus: (msg: string) => void;
  setErrorMessage: (msg: string | null) => void;
}

export function usePressExport({
  apiKey,
  schoolProfile,
  eventInput,
  pressKit,
  photos,
  hwpxOptions,
  renderedCardSlides,
  records,
  flashStatus,
  setErrorMessage,
}: UsePressExportParams) {
  const [isExporting, setIsExporting] = useState(false);
  const [isBuildingAnnualReport, setIsBuildingAnnualReport] = useState(false);

  const exportHwpxOnly = useCallback(async () => {
    if (!pressKit) return;
    setIsExporting(true);
    try {
      const blob = await buildPressReleaseHwpxBlob(
        schoolProfile,
        pressKit.pressRelease,
        photos,
        hwpxOptions,
      );
      const slug = sanitizeFileSlug(
        `${schoolProfile.schoolName}_보도자료_${pressKit.pressRelease.headline.slice(0, 24)}`,
      );
      triggerBrowserDownload(blob, `${slug}.hwpx`);
      flashStatus(
        `보도자료(${slug}.hwpx${hwpxOptions.embedPhotos && photos.length > 0 ? ', 안전사진 직접 내장' : ''})를 다운로드했습니다.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '.hwpx 생성 중 오류가 발생했습니다.');
    } finally {
      setIsExporting(false);
    }
  }, [pressKit, schoolProfile, photos, hwpxOptions, flashStatus, setErrorMessage]);

  const exportCaseStudyHwpx = useCallback(async () => {
    if (!pressKit?.caseStudy) return;
    setIsExporting(true);
    try {
      const blob = await buildCaseStudyHwpxBlob(schoolProfile, pressKit.caseStudy);
      const slug = sanitizeFileSlug(
        `${schoolProfile.schoolName}_우수사례원고_${pressKit.caseStudy.title.slice(0, 20)}`,
      );
      triggerBrowserDownload(blob, `${slug}.hwpx`);
      flashStatus(`교육청 우수사례 원고(${slug}.hwpx)를 다운로드했습니다.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '우수사례 .hwpx 생성 오류');
    } finally {
      setIsExporting(false);
    }
  }, [pressKit, schoolProfile, flashStatus, setErrorMessage]);

  const exportEdufineDraftHwpx = useCallback(
    async (relatedRef?: string) => {
      if (!pressKit) return;
      setIsExporting(true);
      try {
        const draft = buildEdufineApprovalDraft(
          schoolProfile,
          eventInput,
          pressKit.pressRelease,
          photos,
          relatedRef,
        );
        const blob = await buildEdufineDraftHwpxBlob(schoolProfile, draft);
        const slug = sanitizeFileSlug(`${schoolProfile.schoolName}_내부결재기안문`);
        triggerBrowserDownload(blob, `${slug}.hwpx`);
        flashStatus(`K-에듀파인 내부결재 기안문(${slug}.hwpx)을 다운로드했습니다.`);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : '기안문 .hwpx 생성 오류');
      } finally {
        setIsExporting(false);
      }
    },
    [pressKit, schoolProfile, eventInput, photos, flashStatus, setErrorMessage],
  );

  const exportSchoolA4Poster = useCallback(async () => {
    if (!pressKit) return;
    setIsExporting(true);
    try {
      const dataUrl = await renderSchoolA4PosterDataUrl(schoolProfile, pressKit, photos);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${sanitizeFileSlug(`${schoolProfile.schoolName}_교내게시_A4포토포스터`)}.png`;
      a.click();
      flashStatus('교내 게시판·복도 전시용 고해상도 A4 포토 포스터(PNG)를 다운로드했습니다.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'A4 포스터 렌더링 실패');
    } finally {
      setIsExporting(false);
    }
  }, [pressKit, schoolProfile, photos, flashStatus, setErrorMessage]);

  const exportSafeBundleZip = useCallback(async () => {
    if (!pressKit) return;
    setIsExporting(true);
    try {
      const blob = await buildSafePressKitZipBlob(
        schoolProfile,
        pressKit,
        photos,
        hwpxOptions,
        renderedCardSlides.map((s) => ({ fileName: s.fileName, dataUrl: s.dataUrl })),
      );
      const slug = sanitizeFileSlug(
        `${schoolProfile.schoolName}_올인원홍보패키지_${pressKit.pressRelease.headline.slice(0, 18)}`,
      );
      triggerBrowserDownload(blob, `${slug}.zip`);
      flashStatus(
        `보도자료·우수사례 .hwpx + 안전사진 ${photos.length}매${renderedCardSlides.length ? ` + 카드뉴스 ${renderedCardSlides.length}장` : ''} 올인원 ZIP을 다운로드했습니다.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'ZIP 패키지 생성 중 오류가 발생했습니다.');
    } finally {
      setIsExporting(false);
    }
  }, [
    pressKit,
    schoolProfile,
    photos,
    hwpxOptions,
    renderedCardSlides,
    flashStatus,
    setErrorMessage,
  ]);

  const buildAnnualReportFromRecords = useCallback(
    async (selectedIds: string[]) => {
      const selected = records.filter((r) => selectedIds.includes(r.id));
      if (selected.length === 0) return;

      setIsBuildingAnnualReport(true);
      setErrorMessage(null);
      try {
        const report = apiKey.trim()
          ? await generateAnnualReportWithGemini(apiKey, schoolProfile, selected)
          : buildLocalAnnualReportDraft(schoolProfile, selected);
        const blob = await buildAnnualReportHwpxBlob(report);
        const slug = sanitizeFileSlug(`${schoolProfile.schoolName}_연간특색교육_성과보고서`);
        triggerBrowserDownload(blob, `${slug}.hwpx`);
        flashStatus(
          `선택한 ${selected.length}건(언론실적 ${report.mediaCoverageList?.length ?? 0}건 포함)을 취합한 연간 성과보고서(${slug}.hwpx)를 다운로드했습니다.`,
        );
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : '연간 성과보고서 생성 실패');
      } finally {
        setIsBuildingAnnualReport(false);
      }
    },
    [apiKey, records, schoolProfile, flashStatus, setErrorMessage],
  );

  return {
    isExporting,
    isBuildingAnnualReport,
    exportHwpxOnly,
    exportCaseStudyHwpx,
    exportEdufineDraftHwpx,
    exportSchoolA4Poster,
    exportSafeBundleZip,
    buildAnnualReportFromRecords,
  };
}
