import { useCallback, useEffect, useMemo, useState } from 'react';
import { sanitizeFileSlug, triggerBrowserDownload } from '../services/export/pressReleaseHwpxBuilder';
import { translateParentNotice } from '../services/gemini/noticeTranslator';
import {
  generateThreeChannelPressKit,
  rewritePressText,
  suggestHeadlineAlternatives,
} from '../services/gemini/pressKitPipeline';
import type { RenderedCardSlide } from '../services/image/cardNewsRenderer';
import { createCompactStorageDataUrl } from '../services/image/photoMosaicEditor';
import {
  anonymizeStudentNames,
  scanTextForContactPii,
  validateSchoolContactPhone,
} from '../services/parsers/contactPiiGuard';
import {
  extractEventMetadataFromPlanText,
  extractTextFromHwpxFile,
} from '../services/parsers/hwpxPlanExtractor';
import { auditPressReleaseQuality } from '../services/parsers/pressQualityAuditor';
import {
  DEFAULT_SCHOOL_PROFILE,
  deletePressRecord,
  listPressRecords,
  loadApiKey,
  loadSchoolProfile,
  parseRecordBackup,
  saveApiKey,
  savePressRecord,
  saveSchoolProfile,
  serializeRecordBackup,
} from '../services/storage/pressDb';
import type {
  AuditedPhoto,
  EventInputData,
  HeadlineSuggestion,
  HwpxExportOptions,
  NoticeLanguageCode,
  PressKitPackage,
  SavedPressRecord,
  SchoolPressProfile,
  StudioChannelTab,
} from '../types/pressKit';
import { usePhotoPrivacy } from './usePhotoPrivacy';
import { usePressExport } from './usePressExport';

export type WorkflowStep = 1 | 2 | 3;

const EMPTY_EVENT_INPUT: EventInputData = {
  eventTitle: '',
  eventDate: '',
  eventLocation: '',
  targetParticipants: '',
  planText: '',
  teacherNotes: '',
  quoteKeywords: '',
};

export function usePressKitStudio() {
  const [step, setStep] = useState<WorkflowStep>(1);
  const [activeTab, setActiveTab] = useState<StudioChannelTab>('press-release');

  const [apiKey, setApiKeyState] = useState<string>(() => loadApiKey());
  const [schoolProfile, setSchoolProfileState] = useState<SchoolPressProfile>(
    DEFAULT_SCHOOL_PROFILE,
  );
  const [eventInput, setEventInput] = useState<EventInputData>(EMPTY_EVENT_INPUT);
  const [pressKit, setPressKit] = useState<PressKitPackage | null>(null);
  const [records, setRecords] = useState<SavedPressRecord[]>([]);

  const [hwpxOptions, setHwpxOptions] = useState<HwpxExportOptions>({
    embedPhotos: true,
    templatePreset: 'standard',
  });
  const [headlineSuggestions, setHeadlineSuggestions] = useState<HeadlineSuggestion[]>([]);
  const [renderedCardSlides, setRenderedCardSlides] = useState<RenderedCardSlide[]>([]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSuggestingHeadlines, setIsSuggestingHeadlines] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const [profile, saved] = await Promise.all([loadSchoolProfile(), listPressRecords()]);
      setSchoolProfileState(profile);
      setHwpxOptions((prev) => ({
        ...prev,
        templatePreset: profile.defaultTemplatePreset ?? prev.templatePreset,
      }));
      setRecords(saved);
    })();
  }, []);

  const flashStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    setErrorMessage(null);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 5000);
  }, []);

  const onEnterPrivacyStep = useCallback(() => setStep(2), []);

  // Composed domain hook 1: Photo Privacy & Tone Adjustments
  const photoPrivacy = usePhotoPrivacy({
    apiKey,
    schoolProfile,
    flashStatus,
    setErrorMessage,
    onEnterPrivacyStep,
  });

  // Composed domain hook 2: All HWPX / Poster / ZIP / Annual Report Exports
  const pressExport = usePressExport({
    apiKey,
    schoolProfile,
    eventInput,
    pressKit,
    photos: photoPrivacy.photos,
    hwpxOptions,
    renderedCardSlides,
    records,
    flashStatus,
    setErrorMessage,
  });

  const updateApiKey = useCallback((nextKey: string) => {
    setApiKeyState(nextKey);
    saveApiKey(nextKey);
  }, []);

  const updateSchoolProfile = useCallback(async (nextProfile: SchoolPressProfile) => {
    setSchoolProfileState(nextProfile);
    if (nextProfile.defaultTemplatePreset) {
      setHwpxOptions((prev) => ({ ...prev, templatePreset: nextProfile.defaultTemplatePreset! }));
    }
    await saveSchoolProfile(nextProfile);
  }, []);

  const handlePlanFileUpload = useCallback(
    async (file: File) => {
      setErrorMessage(null);
      const lower = file.name.toLowerCase();

      if (lower.endsWith('.hwpx')) {
        try {
          const extracted = await extractTextFromHwpxFile(file);
          setEventInput((prev) => ({
            ...prev,
            planFileName: file.name,
            planText: extracted.text,
            eventTitle: prev.eventTitle || extracted.detectedTitle || '',
            eventDate: prev.eventDate || extracted.detectedDate || '',
            eventLocation: prev.eventLocation || extracted.detectedLocation || '',
            targetParticipants: prev.targetParticipants || extracted.detectedParticipants || '',
            pdfBase64: undefined,
            pdfFileName: undefined,
          }));
          flashStatus(
            `계획서 .hwpx 본문(${extracted.text.length.toLocaleString()}자)과 기본 일시·장소를 자동 추출했습니다.`,
          );
        } catch (err) {
          setErrorMessage(
            err instanceof Error ? err.message : '.hwpx 계획서를 읽는 중 오류가 발생했습니다.',
          );
        }
        return;
      }

      if (lower.endsWith('.pdf')) {
        if (file.size > 15 * 1024 * 1024) {
          setErrorMessage('PDF 파일은 15MB 이하만 첨부할 수 있습니다.');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result ?? '');
          const base64 = dataUrl.split(',')[1] ?? '';
          setEventInput((prev) => ({
            ...prev,
            pdfBase64: base64,
            pdfFileName: file.name,
            planFileName: file.name,
          }));
          flashStatus(`PDF 계획서(${file.name})가 첨부되었습니다. Stage 2에서 멀티모달로 분석합니다.`);
        };
        reader.onerror = () => setErrorMessage('PDF 파일을 읽지 못했습니다.');
        reader.readAsDataURL(file);
        return;
      }

      if (lower.endsWith('.txt') || lower.endsWith('.md')) {
        const text = await file.text();
        const meta = extractEventMetadataFromPlanText(text);
        setEventInput((prev) => ({
          ...prev,
          planFileName: file.name,
          planText: text,
          eventTitle: prev.eventTitle || meta.detectedTitle || '',
          eventDate: prev.eventDate || meta.detectedDate || '',
          eventLocation: prev.eventLocation || meta.detectedLocation || '',
          targetParticipants: prev.targetParticipants || meta.detectedParticipants || '',
        }));
        flashStatus(`텍스트 계획서(${file.name})와 행사 기본 항목을 불러왔습니다.`);
        return;
      }

      setErrorMessage(
        '지원하는 행사 계획서 형식은 .hwpx, .pdf, .txt, .md 입니다. (구형 .hwp는 한글에서 .hwpx 또는 .pdf로 저장 후 올려주세요)',
      );
    },
    [flashStatus],
  );

  const runStage2GeneratePressKit = useCallback(async () => {
    if (!apiKey.trim()) {
      setErrorMessage('우측 상단 [학교 프로필 · API 키]에서 Google AI Studio API 키를 입력해주세요.');
      return;
    }
    if (!eventInput.eventTitle.trim() && !eventInput.planText.trim() && !eventInput.pdfBase64) {
      setErrorMessage('행사명, 행사 계획서(.hwpx/.pdf), 또는 현장 메모 중 하나 이상 입력해주세요.');
      return;
    }

    setErrorMessage(null);
    setIsGenerating(true);
    setHeadlineSuggestions([]);

    try {
      const result = await generateThreeChannelPressKit(
        apiKey,
        schoolProfile,
        eventInput,
        photoPrivacy.photos,
      );
      setPressKit(result);
      setStep(3);
      setActiveTab('press-release');
      flashStatus(
        '보도자료 · 홈페이지 포토뉴스 · 학부모 알림장/SNS · 우수사례 원고 생성이 완료되었습니다.',
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '원고 생성 중 오류가 발생했습니다.');
    } finally {
      setIsGenerating(false);
    }
  }, [apiKey, schoolProfile, eventInput, photoPrivacy.photos, flashStatus]);

  const runSuggestHeadlines = useCallback(async () => {
    if (!pressKit) return;
    setIsSuggestingHeadlines(true);
    setErrorMessage(null);
    try {
      if (!apiKey.trim()) {
        const { DEMO_HEADLINE_SUGGESTIONS } = await import('../services/demo/demoFixtures');
        setHeadlineSuggestions(DEMO_HEADLINE_SUGGESTIONS);
        flashStatus('체험용 헤드라인 3안을 불러왔습니다. (API 키 입력 시 실시간 AI 추천)');
      } else {
        const suggestions = await suggestHeadlineAlternatives(apiKey, pressKit.pressRelease);
        setHeadlineSuggestions(suggestions);
        flashStatus('3가지 톤의 헤드라인 추천안이 생성되었습니다.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '헤드라인 추천 실패');
    } finally {
      setIsSuggestingHeadlines(false);
    }
  }, [apiKey, pressKit, flashStatus]);

  const runRewriteLead = useCallback(
    async (instruction: string) => {
      if (!pressKit) return;
      if (!apiKey.trim()) {
        setErrorMessage('부분 리라이트 기능을 사용하려면 Google AI Studio API 키를 입력해주세요.');
        return;
      }
      setIsRewriting(true);
      setErrorMessage(null);
      try {
        const res = await rewritePressText(apiKey, pressKit.pressRelease.leadParagraph, instruction);
        setPressKit((prev) =>
          prev
            ? { ...prev, pressRelease: { ...prev.pressRelease, leadParagraph: res.rewrittenText } }
            : prev,
        );
        flashStatus(`리드문 다듬기 완료: ${res.changeSummary || '반영되었습니다.'}`);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : '리드문 다듬기 실패');
      } finally {
        setIsRewriting(false);
      }
    },
    [apiKey, pressKit, flashStatus],
  );

  const runRewriteNotice = useCallback(
    async (instruction: string) => {
      if (!pressKit) return;
      if (!apiKey.trim()) {
        setErrorMessage('부분 리라이트 기능을 사용하려면 Google AI Studio API 키를 입력해주세요.');
        return;
      }
      setIsRewriting(true);
      setErrorMessage(null);
      try {
        const res = await rewritePressText(apiKey, pressKit.parentSns.hiclassBody, instruction);
        setPressKit((prev) =>
          prev
            ? { ...prev, parentSns: { ...prev.parentSns, hiclassBody: res.rewrittenText } }
            : prev,
        );
        flashStatus(`학부모 알림장 다듬기 완료: ${res.changeSummary || '반영되었습니다.'}`);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : '알림장 다듬기 실패');
      } finally {
        setIsRewriting(false);
      }
    },
    [apiKey, pressKit, flashStatus],
  );

  const runTranslateNotice = useCallback(
    async (languages: NoticeLanguageCode[]) => {
      if (!pressKit) return;
      if (!apiKey.trim()) {
        setErrorMessage('다국어 번역을 실행하려면 Google AI Studio API 키를 입력해주세요.');
        return;
      }
      setIsTranslating(true);
      setErrorMessage(null);
      try {
        const translations = await translateParentNotice(
          apiKey,
          pressKit.parentSns.hiclassTitle,
          pressKit.parentSns.hiclassBody,
          languages,
        );
        setPressKit((prev) =>
          prev ? { ...prev, parentSns: { ...prev.parentSns, translations } } : prev,
        );
        flashStatus(`다문화 가정용 ${translations.length}개 언어 번역이 완료되었습니다.`);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : '다국어 번역 실패');
      } finally {
        setIsTranslating(false);
      }
    },
    [apiKey, pressKit, flashStatus],
  );

  const anonymizeAllDraftStudentNames = useCallback(() => {
    setPressKit((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        pressRelease: {
          ...prev.pressRelease,
          headline: anonymizeStudentNames(prev.pressRelease.headline),
          subheadline: anonymizeStudentNames(prev.pressRelease.subheadline),
          leadParagraph: anonymizeStudentNames(prev.pressRelease.leadParagraph),
          bodySections: prev.pressRelease.bodySections.map((s) => ({
            heading: anonymizeStudentNames(s.heading),
            bullets: s.bullets.map(anonymizeStudentNames),
          })),
          quotes: prev.pressRelease.quotes.map((q) => ({
            ...q,
            speaker: anonymizeStudentNames(q.speaker),
            quote: anonymizeStudentNames(q.quote),
          })),
          closingNote: anonymizeStudentNames(prev.pressRelease.closingNote),
        },
        homepageNews: {
          ...prev.homepageNews,
          title: anonymizeStudentNames(prev.homepageNews.title),
          summary: anonymizeStudentNames(prev.homepageNews.summary),
          bodyParagraphs: prev.homepageNews.bodyParagraphs.map(anonymizeStudentNames),
        },
        parentSns: {
          ...prev.parentSns,
          hiclassTitle: anonymizeStudentNames(prev.parentSns.hiclassTitle),
          hiclassBody: anonymizeStudentNames(prev.parentSns.hiclassBody),
          snsCaption: anonymizeStudentNames(prev.parentSns.snsCaption),
        },
        caseStudy: {
          ...prev.caseStudy,
          title: anonymizeStudentNames(prev.caseStudy.title),
          background: anonymizeStudentNames(prev.caseStudy.background),
          processSteps: prev.caseStudy.processSteps.map((st) => ({
            phase: anonymizeStudentNames(st.phase),
            description: anonymizeStudentNames(st.description),
          })),
          studentGrowth: anonymizeStudentNames(prev.caseStudy.studentGrowth),
          outcomesAndSuggestions: anonymizeStudentNames(prev.caseStudy.outcomesAndSuggestions),
        },
      };
    });
    flashStatus('원고 내 학생 학반·실명 노출 표현을 안전하게 익명화했습니다.');
  }, [flashStatus]);

  const loadDemoScenario = useCallback(async () => {
    setErrorMessage(null);
    const demo = await import('../services/demo/demoFixtures');
    const demoPhotos = await demo.createDemoAuditedPhotos();
    setSchoolProfileState((prev) => ({
      ...demo.DEMO_SCHOOL_PROFILE,
      logoDataUrl: prev.logoDataUrl,
      brandColor: prev.brandColor ?? '#1E3A5F',
    }));
    setHwpxOptions((prev) => ({
      ...prev,
      templatePreset: demo.DEMO_SCHOOL_PROFILE.defaultTemplatePreset ?? 'gyeonggi',
    }));
    setEventInput(demo.DEMO_EVENT_INPUT);
    photoPrivacy.setPhotos(demoPhotos);
    photoPrivacy.setSelectedPhotoId(demoPhotos[0]?.id ?? null);
    setPressKit(demo.DEMO_PRESS_KIT_PACKAGE);
    setHeadlineSuggestions([]);
    setStep(2);
    flashStatus(
      '체험 샘플(생태 텃밭 & AI 발표회)을 불러왔습니다. 사진 보정·품질 검수·K-에듀파인 기안문·카드뉴스·A4 포스터까지 바로 테스트해보세요!',
    );
  }, [photoPrivacy, flashStatus]);

  // History persistence + publication tracking
  const saveCurrentToHistory = useCallback(async () => {
    if (!pressKit) return;
    const { pdfBase64: _omit, ...inputWithoutPdf } = eventInput;

    const compactPhotos = await Promise.all(
      photoPrivacy.photos.map(async (p) => ({
        id: p.id,
        fileName: p.fileName,
        altText: p.altText,
        sceneSummary: p.sceneSummary,
        captionDraft: p.captionDraft,
        safeDataUrl: await createCompactStorageDataUrl(p.safeDataUrl, 760),
        width: p.width,
        height: p.height,
        riskCount: p.privacyRisks.length,
        appliedRiskCount: p.privacyRisks.filter((r) => r.applied).length,
      })),
    );

    const record: SavedPressRecord = {
      id: `rec-${Date.now()}`,
      savedAt: new Date().toISOString(),
      eventTitle: pressKit.pressRelease.headline || eventInput.eventTitle || '무제 보도자료',
      schoolName: schoolProfile.schoolName,
      eventInput: inputWithoutPdf,
      pressKit,
      photoMeta: compactPhotos,
      publishStatus: 'draft',
      category: 'eco',
      publishedUrls: [],
    };
    await savePressRecord(record);
    setRecords(await listPressRecords());
    flashStatus('현재 홍보 패키지(안전사진 썸네일 포함)를 보관함에 저장했습니다.');
  }, [pressKit, eventInput, schoolProfile.schoolName, photoPrivacy.photos, flashStatus]);

  const updateHistoryRecord = useCallback(async (updated: SavedPressRecord) => {
    await savePressRecord(updated);
    setRecords(await listPressRecords());
  }, []);

  const restoreHistoryRecord = useCallback(
    (record: SavedPressRecord) => {
      setEventInput({ ...record.eventInput });
      const restoredKit: PressKitPackage = {
        ...record.pressKit,
        caseStudy: record.pressKit.caseStudy ?? {
          title: record.pressKit.pressRelease.headline,
          subtitle: record.pressKit.pressRelease.subheadline,
          background: record.pressKit.pressRelease.leadParagraph,
          processSteps: record.pressKit.pressRelease.bodySections.map((s) => ({
            phase: s.heading,
            description: s.bullets.join(' '),
          })),
          studentGrowth: record.pressKit.pressRelease.quotes.map((q) => q.quote).join(' '),
          outcomesAndSuggestions: record.pressKit.pressRelease.closingNote,
        },
      };
      setPressKit(restoredKit);

      const restoredPhotos: AuditedPhoto[] = record.photoMeta
        .filter((pm) => Boolean(pm.safeDataUrl))
        .map((pm) => ({
          id: pm.id,
          fileName: pm.fileName,
          originalDataUrl: pm.safeDataUrl!,
          compressedBase64: pm.safeDataUrl!.split(',')[1] ?? '',
          safeDataUrl: pm.safeDataUrl!,
          width: pm.width ?? 760,
          height: pm.height ?? 500,
          exifStripped: true,
          auditStatus: 'audited',
          privacyRisks: [],
          sceneSummary: pm.sceneSummary,
          altText: pm.altText,
          captionDraft: pm.captionDraft ?? '',
          safetyConfirmed: true,
          redactionMode: 'mosaic',
          redactionStrength: 16,
          stickerStyle: 'smile',
        }));

      if (restoredPhotos.length > 0) {
        photoPrivacy.setPhotos(restoredPhotos);
        photoPrivacy.setSelectedPhotoId(restoredPhotos[0].id);
      }

      setStep(3);
      setActiveTab('press-release');
      flashStatus(`보관함에서 "${record.eventTitle}" 원고와 안전사진을 복원했습니다.`);
    },
    [photoPrivacy, flashStatus],
  );

  const exportRecordJson = useCallback(
    (record: SavedPressRecord) => {
      const json = serializeRecordBackup(record);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const slug = sanitizeFileSlug(`${record.schoolName}_${record.eventTitle.slice(0, 20)}`);
      triggerBrowserDownload(blob, `${slug}.presskit.json`);
      flashStatus('업무 인수인계용 .presskit.json 백업 파일을 다운로드했습니다.');
    },
    [flashStatus],
  );

  const importRecordJson = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const imported = parseRecordBackup(text);
        await savePressRecord(imported);
        setRecords(await listPressRecords());
        restoreHistoryRecord(imported);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : '.presskit.json 백업 파일을 불러오지 못했습니다.',
        );
      }
    },
    [restoreHistoryRecord],
  );

  const removeHistoryRecord = useCallback(async (id: string) => {
    await deletePressRecord(id);
    setRecords(await listPressRecords());
  }, []);

  // Live Guards: Contact PII + Editorial Quality Audit
  const contactPhoneValidation = useMemo(
    () => validateSchoolContactPhone(schoolProfile.schoolPhone),
    [schoolProfile.schoolPhone],
  );

  const livePiiCheck = useMemo(() => {
    const fields: Array<{ label: string; text: string }> = [
      { label: '학교 공식 연락처', text: schoolProfile.schoolPhone },
    ];
    if (pressKit) {
      fields.push(
        {
          label: '보도자료 제목/부제',
          text: `${pressKit.pressRelease.headline} ${pressKit.pressRelease.subheadline}`,
        },
        {
          label: '보도자료 본문',
          text: [
            pressKit.pressRelease.leadParagraph,
            ...pressKit.pressRelease.bodySections.flatMap((s) => [s.heading, ...s.bullets]),
            ...pressKit.pressRelease.quotes.map((q) => `${q.speaker} ${q.quote}`),
            pressKit.pressRelease.closingNote,
          ].join('\n'),
        },
        {
          label: '홈페이지 포토뉴스',
          text: `${pressKit.homepageNews.title}\n${pressKit.homepageNews.bodyParagraphs.join('\n')}`,
        },
        {
          label: '학부모 알림장/SNS',
          text: `${pressKit.parentSns.hiclassTitle}\n${pressKit.parentSns.hiclassBody}\n${pressKit.parentSns.snsCaption}`,
        },
        {
          label: '우수사례 원고',
          text: `${pressKit.caseStudy.title}\n${pressKit.caseStudy.background}\n${pressKit.caseStudy.studentGrowth}`,
        },
      );
    }
    return scanTextForContactPii(fields);
  }, [schoolProfile.schoolPhone, pressKit]);

  const qualityReport = useMemo(
    () =>
      pressKit
        ? auditPressReleaseQuality(schoolProfile, pressKit.pressRelease, photoPrivacy.photos)
        : null,
    [schoolProfile, pressKit, photoPrivacy.photos],
  );

  return {
    step,
    setStep,
    activeTab,
    setActiveTab,
    apiKey,
    updateApiKey,
    schoolProfile,
    updateSchoolProfile,
    eventInput,
    setEventInput,
    pressKit,
    setPressKit,
    records,
    hwpxOptions,
    setHwpxOptions,
    headlineSuggestions,
    setRenderedCardSlides,
    isGenerating,
    isSuggestingHeadlines,
    isRewriting,
    isTranslating,
    statusMessage,
    errorMessage,
    setErrorMessage,
    flashStatus,
    handlePlanFileUpload,
    runStage2GeneratePressKit,
    runSuggestHeadlines,
    runRewriteLead,
    runRewriteNotice,
    runTranslateNotice,
    anonymizeAllDraftStudentNames,
    loadDemoScenario,
    saveCurrentToHistory,
    updateHistoryRecord,
    restoreHistoryRecord,
    exportRecordJson,
    importRecordJson,
    removeHistoryRecord,
    contactPhoneValidation,
    livePiiCheck,
    qualityReport,
    // Spread composed domain hooks
    ...photoPrivacy,
    ...pressExport,
  };
}
