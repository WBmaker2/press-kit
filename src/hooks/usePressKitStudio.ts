import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEMO_EVENT_INPUT,
  DEMO_PRESS_KIT_PACKAGE,
  DEMO_SCHOOL_PROFILE,
  createDemoAuditedPhotos,
} from '../services/demo/demoFixtures';
import {
  buildPressReleaseHwpxBlob,
  buildSafePressKitZipBlob,
  sanitizeFileSlug,
  triggerBrowserDownload,
} from '../services/export/pressReleaseHwpxBuilder';
import {
  auditPhotoWithGemini,
  generateThreeChannelPressKit,
} from '../services/gemini/pressKitPipeline';
import {
  compressPhotoFile,
  renderRedactedPhotoDataUrl,
} from '../services/image/photoMosaicEditor';
import {
  scanTextForContactPii,
  validateSchoolContactPhone,
} from '../services/parsers/contactPiiGuard';
import { extractTextFromHwpxFile } from '../services/parsers/hwpxPlanExtractor';
import {
  DEFAULT_SCHOOL_PROFILE,
  deletePressRecord,
  listPressRecords,
  loadApiKey,
  loadSchoolProfile,
  saveApiKey,
  savePressRecord,
  saveSchoolProfile,
} from '../services/storage/pressDb';
import type {
  AuditedPhoto,
  EventInputData,
  NormalizedBBox,
  PressKitPackage,
  PrivacyRiskBox,
  RedactionMode,
  SavedPressRecord,
  SchoolPressProfile,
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

  const [isAuditingPhotos, setIsAuditingPhotos] = useState(false);
  const [auditProgress, setAuditProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const [profile, saved] = await Promise.all([loadSchoolProfile(), listPressRecords()]);
      setSchoolProfileState(profile);
      setRecords(saved);
    })();
  }, []);

  const flashStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    setErrorMessage(null);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 4500);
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
            pdfBase64: undefined,
            pdfFileName: undefined,
          }));
          flashStatus(
            `계획서 .hwpx 본문(${extracted.text.length.toLocaleString()}자)을 로컬에서 안전하게 추출했습니다.`,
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
        setEventInput((prev) => ({
          ...prev,
          planFileName: file.name,
          planText: text,
        }));
        flashStatus(`텍스트 메모(${file.name})를 불러왔습니다.`);
        return;
      }

      setErrorMessage('지원하는 행사 계획서 형식은 .hwpx, .pdf, .txt, .md 입니다.');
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
            auditStatus: 'pending',
            privacyRisks: [],
            sceneSummary: '',
            altText: '',
            captionDraft: '',
            safetyConfirmed: false,
            redactionMode: 'mosaic',
            redactionStrength: 16,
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
        flashStatus(`현장 사진 ${added.length}장을 1600px 최적화해 추가했습니다.`);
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
    );
    return { ...photo, safeDataUrl };
  }, []);

  /**
   * Stage 1: Run Gemini 3.5 Flash-Lite code_execution Zoom & Inspect on all uploaded photos
   */
  const runStage1PhotoAudit = useCallback(async () => {
    if (photos.length === 0) {
      setErrorMessage('먼저 현장 사진을 1장 이상 업로드해주세요.');
      return;
    }
    if (!apiKey.trim()) {
      setErrorMessage('우측 상단 [학교 프로필 & API 키]에서 Google AI Studio API 키를 입력해주세요.');
      return;
    }

    setErrorMessage(null);
    setIsAuditingPhotos(true);
    setStep(2);
    setAuditProgress({ current: 0, total: photos.length });

    let currentPhotos = [...photos];

    for (let i = 0; i < currentPhotos.length; i++) {
      const target = currentPhotos[i];
      setAuditProgress({ current: i + 1, total: currentPhotos.length });
      setPhotos((prev) =>
        prev.map((p) => (p.id === target.id ? { ...p, auditStatus: 'auditing', auditError: undefined } : p)),
      );

      try {
        const result = await auditPhotoWithGemini(apiKey, target);
        const manualRisks = target.privacyRisks.filter((r) => r.source === 'manual');
        const aiRisks: PrivacyRiskBox[] = result.privacyRisks.map((risk, idx) => ({
          id: `${target.id}-ai-${idx + 1}`,
          category: risk.category,
          label: risk.label,
          reason: risk.reason,
          severity: risk.severity,
          bbox: risk.bbox,
          // Automatically redact high-risk PII (name tags, student rosters, license plates)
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
        currentPhotos[i] = withRedaction;
        setPhotos((prev) => prev.map((p) => (p.id === target.id ? withRedaction : p)));
      } catch (err) {
        const message = err instanceof Error ? err.message : '점검 실패';
        setPhotos((prev) =>
          prev.map((p) =>
            p.id === target.id ? { ...p, auditStatus: 'error', auditError: message } : p,
          ),
        );
        setErrorMessage(message);
      }
    }

    setIsAuditingPhotos(false);
    setAuditProgress(null);
    flashStatus('Stage 1 사진 초상권·개인정보 확대 점검이 완료되었습니다. 결과를 확인해주세요.');
  }, [apiKey, photos, recomputePhotoRedaction, flashStatus]);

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
        reason: '교사가 직접 지정한 수동 모자이크/블러 영역',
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
    async (photoId: string, mode: RedactionMode, strength: number) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;
      const updated = await recomputePhotoRedaction({
        ...target,
        redactionMode: mode,
        redactionStrength: strength,
      });
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? updated : p)));
    },
    [photos, recomputePhotoRedaction],
  );

  const updatePhotoMetadata = useCallback(
    (
      photoId: string,
      patch: Partial<Pick<AuditedPhoto, 'altText' | 'sceneSummary' | 'captionDraft' | 'safetyConfirmed'>>,
    ) => {
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? { ...p, ...patch } : p)));
    },
    [],
  );

  /**
   * Stage 2: Generate Press Release + Homepage Photo News + Parent/SNS copy simultaneously
   */
  const runStage2GeneratePressKit = useCallback(async () => {
    if (!apiKey.trim()) {
      setErrorMessage('우측 상단 [학교 프로필 & API 키]에서 Google AI Studio API 키를 입력해주세요.');
      return;
    }
    if (!eventInput.eventTitle.trim() && !eventInput.planText.trim() && !eventInput.pdfBase64) {
      setErrorMessage('행사명, 행사 계획서(.hwpx/.pdf), 또는 현장 메모 중 하나 이상 입력해주세요.');
      return;
    }

    setErrorMessage(null);
    setIsGenerating(true);

    try {
      const result = await generateThreeChannelPressKit(apiKey, schoolProfile, eventInput, photos);
      setPressKit(result);
      setStep(3);
      setActiveTab('press-release');
      flashStatus('교육청 보도자료 · 홈페이지 포토뉴스 · 학부모 알림장 3종 생성이 완료되었습니다.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '3채널 원고 생성 중 오류가 발생했습니다.');
    } finally {
      setIsGenerating(false);
    }
  }, [apiKey, schoolProfile, eventInput, photos, flashStatus]);

  /**
   * Load full offline demo scenario (synthetic event photos with simulated name-tag/roster/plate + 3-channel drafts)
   */
  const loadDemoScenario = useCallback(async () => {
    setErrorMessage(null);
    const demoPhotos = await createDemoAuditedPhotos();
    setSchoolProfileState(DEMO_SCHOOL_PROFILE);
    setEventInput(DEMO_EVENT_INPUT);
    setPhotos(demoPhotos);
    setSelectedPhotoId(demoPhotos[0]?.id ?? null);
    setPressKit(DEMO_PRESS_KIT_PACKAGE);
    setStep(2);
    flashStatus(
      '체험 샘플(생태 텃밭 & AI 발표회)을 불러왔습니다. 모자이크 편집기와 3채널 스튜디오·.hwpx 출력을 바로 테스트해보세요!',
    );
  }, [flashStatus]);

  const exportHwpxOnly = useCallback(async () => {
    if (!pressKit) return;
    setIsExporting(true);
    try {
      const blob = await buildPressReleaseHwpxBlob(schoolProfile, pressKit.pressRelease);
      const slug = sanitizeFileSlug(
        `${schoolProfile.schoolName}_보도자료_${pressKit.pressRelease.headline.slice(0, 24)}`,
      );
      triggerBrowserDownload(blob, `${slug}.hwpx`);
      flashStatus(`교육청 표준 보도자료(${slug}.hwpx)를 다운로드했습니다.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '.hwpx 생성 중 오류가 발생했습니다.');
    } finally {
      setIsExporting(false);
    }
  }, [pressKit, schoolProfile, flashStatus]);

  const exportSafeBundleZip = useCallback(async () => {
    if (!pressKit) return;
    setIsExporting(true);
    try {
      const blob = await buildSafePressKitZipBlob(schoolProfile, pressKit, photos);
      const slug = sanitizeFileSlug(
        `${schoolProfile.schoolName}_홍보패키지_${pressKit.pressRelease.headline.slice(0, 20)}`,
      );
      triggerBrowserDownload(blob, `${slug}.zip`);
      flashStatus(`보도자료 .hwpx + 안전사진 ${photos.length}매 일괄 ZIP을 다운로드했습니다.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'ZIP 패키지 생성 중 오류가 발생했습니다.');
    } finally {
      setIsExporting(false);
    }
  }, [pressKit, schoolProfile, photos, flashStatus]);

  const saveCurrentToHistory = useCallback(async () => {
    if (!pressKit) return;
    const { pdfBase64: _omit, ...inputWithoutPdf } = eventInput;
    const record: SavedPressRecord = {
      id: `rec-${Date.now()}`,
      savedAt: new Date().toISOString(),
      eventTitle: pressKit.pressRelease.headline || eventInput.eventTitle || '무제 보도자료',
      schoolName: schoolProfile.schoolName,
      eventInput: inputWithoutPdf,
      pressKit,
      photoMeta: photos.map((p) => ({
        id: p.id,
        fileName: p.fileName,
        altText: p.altText,
        sceneSummary: p.sceneSummary,
        riskCount: p.privacyRisks.length,
        appliedRiskCount: p.privacyRisks.filter((r) => r.applied).length,
      })),
    };
    await savePressRecord(record);
    const refreshed = await listPressRecords();
    setRecords(refreshed);
    flashStatus('현재 홍보 패키지를 브라우저 보관함(IndexedDB)에 저장했습니다.');
  }, [pressKit, eventInput, schoolProfile.schoolName, photos, flashStatus]);

  const restoreHistoryRecord = useCallback(
    (record: SavedPressRecord) => {
      setEventInput({ ...record.eventInput });
      setPressKit(record.pressKit);
      setStep(3);
      setActiveTab('press-release');
      flashStatus(`보관함에서 "${record.eventTitle}" 원고를 불러왔습니다.`);
    },
    [flashStatus],
  );

  const removeHistoryRecord = useCallback(async (id: string) => {
    await deletePressRecord(id);
    const refreshed = await listPressRecords();
    setRecords(refreshed);
  }, []);

  // Live PII Guard across profile phone & generated 3-channel drafts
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
        { label: '보도자료 제목/부제', text: `${pressKit.pressRelease.headline} ${pressKit.pressRelease.subheadline}` },
        {
          label: '보도자료 본문',
          text: [
            pressKit.pressRelease.leadParagraph,
            ...pressKit.pressRelease.bodySections.flatMap((s) => [s.heading, ...s.bullets]),
            ...pressKit.pressRelease.quotes.map((q) => q.quote),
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
    isAuditingPhotos,
    auditProgress,
    isGenerating,
    isExporting,
    statusMessage,
    errorMessage,
    setErrorMessage,
    flashStatus,
    handlePlanFileUpload,
    handlePhotoFilesUpload,
    removePhoto,
    runStage1PhotoAudit,
    toggleRiskApplied,
    applyAllRisksForPhoto,
    addManualRiskBox,
    deleteRiskBox,
    updatePhotoRedactionSettings,
    updatePhotoMetadata,
    runStage2GeneratePressKit,
    loadDemoScenario,
    exportHwpxOnly,
    exportSafeBundleZip,
    saveCurrentToHistory,
    restoreHistoryRecord,
    removeHistoryRecord,
    contactPhoneValidation,
    livePiiCheck,
    unredactedHighRiskCount,
  };
}
