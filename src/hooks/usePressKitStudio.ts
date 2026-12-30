import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildAnnualReportHwpxBlob,
  buildCaseStudyHwpxBlob,
  buildPressReleaseHwpxBlob,
  buildSafePressKitZipBlob,
  sanitizeFileSlug,
  triggerBrowserDownload,
} from '../services/export/pressReleaseHwpxBuilder';
import {
  buildLocalAnnualReportDraft,
  generateAnnualReportWithGemini,
} from '../services/gemini/annualReportBuilder';
import { translateParentNotice } from '../services/gemini/noticeTranslator';
import {
  auditPhotoWithGemini,
  generateThreeChannelPressKit,
  rewritePressText,
  suggestHeadlineAlternatives,
} from '../services/gemini/pressKitPipeline';
import type { RenderedCardSlide } from '../services/image/cardNewsRenderer';
import {
  compressPhotoFile,
  createCompactStorageDataUrl,
  renderRedactedPhotoDataUrl,
} from '../services/image/photoMosaicEditor';
import {
  anonymizeStudentNames,
  scanTextForContactPii,
  validateSchoolContactPhone,
} from '../services/parsers/contactPiiGuard';
import {
  extractEventMetadataFromPlanText,
  extractTextFromHwpxFile,
} from '../services/parsers/hwpxPlanExtractor';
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
  NormalizedBBox,
  NoticeLanguageCode,
  PressKitPackage,
  PrivacyRiskBox,
  RedactionMode,
  SavedPressRecord,
  SchoolPressProfile,
  StickerStyle,
  StudioChannelTab,
} from '../types/pressKit';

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
  const [photos, setPhotos] = useState<AuditedPhoto[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [pressKit, setPressKit] = useState<PressKitPackage | null>(null);
  const [records, setRecords] = useState<SavedPressRecord[]>([]);

  const [hwpxOptions, setHwpxOptions] = useState<HwpxExportOptions>({
    embedPhotos: true,
    templatePreset: 'standard',
  });
  const [headlineSuggestions, setHeadlineSuggestions] = useState<HeadlineSuggestion[]>([]);
  const [renderedCardSlides, setRenderedCardSlides] = useState<RenderedCardSlide[]>([]);

  const [isAuditingPhotos, setIsAuditingPhotos] = useState(false);
  const [auditProgress, setAuditProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isSuggestingHeadlines, setIsSuggestingHeadlines] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isBuildingAnnualReport, setIsBuildingAnnualReport] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const auditCancelledRef = useRef(false);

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

  const updateApiKey = useCallback((nextKey: string) => {
    setApiKeyState(nextKey);
    saveApiKey(nextKey);
  }, []);

  const updateSchoolProfile = useCallback(async (nextProfile: SchoolPressProfile) => {
    setSchoolProfileState(nextProfile);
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

      setErrorMessage('지원하는 행사 계획서 형식은 .hwpx, .pdf, .txt, .md 입니다. (구형 .hwp는 한글에서 .hwpx 또는 .pdf로 저장 후 올려주세요)');
    },
    [flashStatus],
  );

  const handlePhotoFilesUpload = useCallback(
    async (files: FileList | File[]) => {
      setErrorMessage(null);
      const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (list.length === 0) {
        setErrorMessage('이미지 파일(JPG, PNG, WebP)을 선택해주세요.');
        return;
      }

      const remainingSlots = Math.max(0, 6 - photos.length);
      if (remainingSlots === 0) {
        setErrorMessage('현장 사진은 최대 6장까지 등록할 수 있습니다.');
        return;
      }

      const toProcess = list.slice(0, remainingSlots);
      const added: AuditedPhoto[] = [];

      for (let i = 0; i < toProcess.length; i++) {
        const file = toProcess[i];
        try {
          const compressed = await compressPhotoFile(file, 1600);
          const id = `photo-${Date.now()}-${i + 1}`;
          added.push({
            id,
            fileName: file.name,
            originalDataUrl: compressed.dataUrl,
            compressedBase64: compressed.base64,
            safeDataUrl: compressed.dataUrl,
            width: compressed.width,
            height: compressed.height,
            exifStripped: compressed.exifStripped,
            auditStatus: 'pending',
            privacyRisks: [],
            sceneSummary: '',
            altText: '',
            captionDraft: '',
            safetyConfirmed: false,
            redactionMode: 'mosaic',
            redactionStrength: 16,
            stickerStyle: 'smile',
          });
        } catch (err) {
          setErrorMessage(
            err instanceof Error ? err.message : `${file.name} 압축 처리에 실패했습니다.`,
          );
        }
      }

      if (added.length > 0) {
        setPhotos((prev) => [...prev, ...added]);
        setSelectedPhotoId((prev) => prev ?? added[0].id);
        flashStatus(`현장 사진 ${added.length}장을 1600px 최적화(EXIF 위치정보 삭제)해 추가했습니다.`);
      }
    },
    [photos.length, flashStatus],
  );

  const removePhoto = useCallback((photoId: string) => {
    setPhotos((prev) => {
      const next = prev.filter((p) => p.id !== photoId);
      setSelectedPhotoId((curr) => (curr === photoId ? (next[0]?.id ?? null) : curr));
      return next;
    });
  }, []);

  const recomputePhotoRedaction = useCallback(async (photo: AuditedPhoto): Promise<AuditedPhoto> => {
    const safeDataUrl = await renderRedactedPhotoDataUrl(
      photo.originalDataUrl,
      photo.privacyRisks,
      photo.redactionMode,
      photo.redactionStrength,
      photo.stickerStyle,
    );
    return { ...photo, safeDataUrl };
  }, []);

  const auditSinglePhotoCore = useCallback(
    async (target: AuditedPhoto): Promise<AuditedPhoto> => {
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === target.id ? { ...p, auditStatus: 'auditing', auditError: undefined } : p,
        ),
      );
      try {
        const result = await auditPhotoWithGemini(apiKey, target);
        if (auditCancelledRef.current) return target;
        const manualRisks = target.privacyRisks.filter((r) => r.source === 'manual');
        const aiRisks: PrivacyRiskBox[] = result.privacyRisks.map((risk, idx) => ({
          id: `${target.id}-ai-${idx + 1}`,
          category: risk.category,
          label: risk.label,
          reason: risk.reason,
          severity: risk.severity,
          bbox: risk.bbox,
          applied: risk.severity === 'high',
          source: 'ai',
        }));

        const updatedBase: AuditedPhoto = {
          ...target,
          auditStatus: 'audited',
          privacyRisks: [...aiRisks, ...manualRisks],
          sceneSummary: result.sceneSummary,
          altText: result.altText,
          captionDraft: result.captionDraft,
          safetyConfirmed: aiRisks.length === 0,
        };
        const withRedaction = await recomputePhotoRedaction(updatedBase);
        setPhotos((prev) => prev.map((p) => (p.id === target.id ? withRedaction : p)));
        return withRedaction;
      } catch (err) {
        const message = err instanceof Error ? err.message : '점검 실패';
        setPhotos((prev) =>
          prev.map((p) =>
            p.id === target.id ? { ...p, auditStatus: 'error', auditError: message } : p,
          ),
        );
        setErrorMessage(message);
        return target;
      }
    },
    [apiKey, recomputePhotoRedaction],
  );

  /**
   * Stage 1: Concurrency-limited parallel Zoom & Inspect (up to 3 photos concurrently)
   */
  const runStage1PhotoAudit = useCallback(async () => {
    if (photos.length === 0) {
      setErrorMessage('먼저 현장 사진을 1장 이상 업로드해주세요.');
      return;
    }
    if (!apiKey.trim()) {
      setErrorMessage('우측 상단 [학교 프로필 · API 키]에서 Google AI Studio API 키를 입력해주세요.');
      return;
    }

    auditCancelledRef.current = false;
    setErrorMessage(null);
    setIsAuditingPhotos(true);
    setStep(2);

    const queue = [...photos];
    let completed = 0;
    setAuditProgress({ current: 0, total: queue.length });

    const CONCURRENCY = Math.min(3, queue.length);
    let cursor = 0;

    const worker = async () => {
      while (cursor < queue.length && !auditCancelledRef.current) {
        const idx = cursor++;
        await auditSinglePhotoCore(queue[idx]);
        completed++;
        setAuditProgress({ current: completed, total: queue.length });
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

    setIsAuditingPhotos(false);
    setAuditProgress(null);
    if (auditCancelledRef.current) {
      flashStatus('사진 안전점검이 취소되었습니다.');
    } else {
      flashStatus('Stage 1 사진 초상권·개인정보 병렬 확대 점검이 완료되었습니다.');
    }
  }, [apiKey, photos, auditSinglePhotoCore, flashStatus]);

  const runSinglePhotoAudit = useCallback(
    async (photoId: string) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;
      if (!apiKey.trim()) {
        setErrorMessage('우측 상단 [학교 프로필 · API 키]에서 Google AI Studio API 키를 입력해주세요.');
        return;
      }
      auditCancelledRef.current = false;
      setIsAuditingPhotos(true);
      setAuditProgress({ current: 1, total: 1 });
      await auditSinglePhotoCore(target);
      setIsAuditingPhotos(false);
      setAuditProgress(null);
      flashStatus(`${target.fileName} 개별 AI Zoom 점검을 완료했습니다.`);
    },
    [apiKey, photos, auditSinglePhotoCore, flashStatus],
  );

  const cancelStage1Audit = useCallback(() => {
    auditCancelledRef.current = true;
  }, []);

  const toggleRiskApplied = useCallback(
    async (photoId: string, riskId: string) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;
      const nextRisks = target.privacyRisks.map((r) =>
        r.id === riskId ? { ...r, applied: !r.applied } : r,
      );
      const updated = await recomputePhotoRedaction({ ...target, privacyRisks: nextRisks });
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? updated : p)));
    },
    [photos, recomputePhotoRedaction],
  );

  const applyAllRisksForPhoto = useCallback(
    async (photoId: string, applied: boolean) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;
      const nextRisks = target.privacyRisks.map((r) => ({ ...r, applied }));
      const updated = await recomputePhotoRedaction({
        ...target,
        privacyRisks: nextRisks,
        safetyConfirmed: applied ? true : target.safetyConfirmed,
      });
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? updated : p)));
    },
    [photos, recomputePhotoRedaction],
  );

  const addManualRiskBox = useCallback(
    async (photoId: string, bbox: NormalizedBBox, label = '수동 가림 영역') => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;
      const newBox: PrivacyRiskBox = {
        id: `${photoId}-manual-${Date.now()}`,
        category: 'personal_info_other',
        label,
        reason: '교사가 직접 지정한 수동 가림 영역',
        severity: 'high',
        bbox,
        applied: true,
        source: 'manual',
      };
      const updated = await recomputePhotoRedaction({
        ...target,
        privacyRisks: [...target.privacyRisks, newBox],
      });
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? updated : p)));
    },
    [photos, recomputePhotoRedaction],
  );

  const updateRiskBox = useCallback(
    async (photoId: string, riskId: string, bbox: NormalizedBBox) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;
      const nextRisks = target.privacyRisks.map((r) => (r.id === riskId ? { ...r, bbox } : r));
      const updated = await recomputePhotoRedaction({ ...target, privacyRisks: nextRisks });
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? updated : p)));
    },
    [photos, recomputePhotoRedaction],
  );

  const replacePhotoRisks = useCallback(
    async (photoId: string, risks: PrivacyRiskBox[]) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;
      const updated = await recomputePhotoRedaction({ ...target, privacyRisks: risks });
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? updated : p)));
    },
    [photos, recomputePhotoRedaction],
  );

  const deleteRiskBox = useCallback(
    async (photoId: string, riskId: string) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;
      const nextRisks = target.privacyRisks.filter((r) => r.id !== riskId);
      const updated = await recomputePhotoRedaction({ ...target, privacyRisks: nextRisks });
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? updated : p)));
    },
    [photos, recomputePhotoRedaction],
  );

  const updatePhotoRedactionSettings = useCallback(
    async (
      photoId: string,
      mode: RedactionMode,
      strength: number,
      stickerStyle?: StickerStyle,
    ) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;
      const updated = await recomputePhotoRedaction({
        ...target,
        redactionMode: mode,
        redactionStrength: strength,
        stickerStyle: stickerStyle ?? target.stickerStyle,
      });
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? updated : p)));
    },
    [photos, recomputePhotoRedaction],
  );

  const updatePhotoMetadata = useCallback(
    (
      photoId: string,
      patch: Partial<
        Pick<AuditedPhoto, 'altText' | 'sceneSummary' | 'captionDraft' | 'safetyConfirmed'>
      >,
    ) => {
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? { ...p, ...patch } : p)));
    },
    [],
  );

  /**
   * Stage 2: Generate 4 written channels (+ local CardNews 5th tab) simultaneously
   */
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
      const result = await generateThreeChannelPressKit(apiKey, schoolProfile, eventInput, photos);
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
  }, [apiKey, schoolProfile, eventInput, photos, flashStatus]);

  /**
   * Headline 3-alternative suggestions (uses Gemini when API key present, demo suggestions otherwise)
   */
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
        flashStatus('3가지 톤의 헤드라인 추천안이 생성되었습니다. 원하는 안을 클릭해 적용하세요.');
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

  /**
   * One-click anonymization for detected student class + full name patterns across all drafts
   */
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

  /**
   * Lazy-loaded Demo Scenario
   */
  const loadDemoScenario = useCallback(async () => {
    setErrorMessage(null);
    const demo = await import('../services/demo/demoFixtures');
    const demoPhotos = await demo.createDemoAuditedPhotos();
    setSchoolProfileState(demo.DEMO_SCHOOL_PROFILE);
    setHwpxOptions((prev) => ({
      ...prev,
      templatePreset: demo.DEMO_SCHOOL_PROFILE.defaultTemplatePreset ?? 'gyeonggi',
    }));
    setEventInput(demo.DEMO_EVENT_INPUT);
    setPhotos(demoPhotos);
    setSelectedPhotoId(demoPhotos[0]?.id ?? null);
    setPressKit(demo.DEMO_PRESS_KIT_PACKAGE);
    setHeadlineSuggestions([]);
    setStep(2);
    flashStatus(
      '체험 샘플(생태 텃밭 & AI 발표회)을 불러왔습니다. 타원 블러·스티커·사진 내장 .hwpx·카드뉴스까지 바로 테스트해보세요!',
    );
  }, [flashStatus]);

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
  }, [pressKit, schoolProfile, photos, hwpxOptions, flashStatus]);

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
  }, [pressKit, schoolProfile, flashStatus]);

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
        `보도자료·우수사례 .hwpx + 안전사진 ${photos.length}매${renderedCardSlides.length ? ` + 카드뉴스 ${renderedCardSlides.length}장` : ''} 일괄 ZIP을 다운로드했습니다.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'ZIP 패키지 생성 중 오류가 발생했습니다.');
    } finally {
      setIsExporting(false);
    }
  }, [pressKit, schoolProfile, photos, hwpxOptions, renderedCardSlides, flashStatus]);

  const saveCurrentToHistory = useCallback(async () => {
    if (!pressKit) return;
    const { pdfBase64: _omit, ...inputWithoutPdf } = eventInput;

    const compactPhotos = await Promise.all(
      photos.map(async (p) => ({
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
    };
    await savePressRecord(record);
    const refreshed = await listPressRecords();
    setRecords(refreshed);
    flashStatus('현재 홍보 패키지(안전사진 썸네일 포함)를 보관함에 저장했습니다.');
  }, [pressKit, eventInput, schoolProfile.schoolName, photos, flashStatus]);

  const restoreHistoryRecord = useCallback(
    (record: SavedPressRecord) => {
      setEventInput({ ...record.eventInput });
      // Backward compatibility for v1.0 saved records without caseStudy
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
        setPhotos(restoredPhotos);
        setSelectedPhotoId(restoredPhotos[0].id);
      }

      setStep(3);
      setActiveTab('press-release');
      flashStatus(`보관함에서 "${record.eventTitle}" 원고와 안전사진을 복원했습니다.`);
    },
    [flashStatus],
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
        const refreshed = await listPressRecords();
        setRecords(refreshed);
        restoreHistoryRecord(imported);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : '.presskit.json 백업 파일을 불러오지 못했습니다.',
        );
      }
    },
    [restoreHistoryRecord],
  );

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
          `선택한 ${selected.length}건을 취합한 연간 성과보고서(${slug}.hwpx)를 다운로드했습니다.`,
        );
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : '연간 성과보고서 생성 실패');
      } finally {
        setIsBuildingAnnualReport(false);
      }
    },
    [apiKey, records, schoolProfile, flashStatus],
  );

  const removeHistoryRecord = useCallback(async (id: string) => {
    await deletePressRecord(id);
    const refreshed = await listPressRecords();
    setRecords(refreshed);
  }, []);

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

  const unredactedHighRiskCount = useMemo(
    () =>
      photos.reduce(
        (acc, p) =>
          acc + p.privacyRisks.filter((r) => r.severity === 'high' && !r.applied).length,
        0,
      ),
    [photos],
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
    photos,
    selectedPhotoId,
    setSelectedPhotoId,
    pressKit,
    setPressKit,
    records,
    hwpxOptions,
    setHwpxOptions,
    headlineSuggestions,
    setRenderedCardSlides,
    isAuditingPhotos,
    auditProgress,
    isGenerating,
    isExporting,
    isSuggestingHeadlines,
    isRewriting,
    isTranslating,
    isBuildingAnnualReport,
    statusMessage,
    errorMessage,
    setErrorMessage,
    flashStatus,
    handlePlanFileUpload,
    handlePhotoFilesUpload,
    removePhoto,
    runStage1PhotoAudit,
    runSinglePhotoAudit,
    cancelStage1Audit,
    toggleRiskApplied,
    applyAllRisksForPhoto,
    addManualRiskBox,
    updateRiskBox,
    replacePhotoRisks,
    deleteRiskBox,
    updatePhotoRedactionSettings,
    updatePhotoMetadata,
    runStage2GeneratePressKit,
    runSuggestHeadlines,
    runRewriteLead,
    runRewriteNotice,
    runTranslateNotice,
    anonymizeAllDraftStudentNames,
    loadDemoScenario,
    exportHwpxOnly,
    exportCaseStudyHwpx,
    exportSafeBundleZip,
    saveCurrentToHistory,
    restoreHistoryRecord,
    exportRecordJson,
    importRecordJson,
    buildAnnualReportFromRecords,
    removeHistoryRecord,
    contactPhoneValidation,
    livePiiCheck,
    unredactedHighRiskCount,
  };
}
