import { useCallback, useMemo, useRef, useState } from 'react';
import { auditPhotoWithGemini } from '../services/gemini/pressKitPipeline';
import {
  compressPhotoFile,
  renderRedactedPhotoDataUrl,
} from '../services/image/photoMosaicEditor';
import {
  DEFAULT_PHOTO_ADJUSTMENTS,
  type AuditedPhoto,
  type NormalizedBBox,
  type PhotoAdjustments,
  type PrivacyRiskBox,
  type RedactionMode,
  type SchoolPressProfile,
  type StickerStyle,
} from '../types/pressKit';

interface UsePhotoPrivacyParams {
  apiKey: string;
  schoolProfile: SchoolPressProfile;
  flashStatus: (msg: string) => void;
  setErrorMessage: (msg: string | null) => void;
  onEnterPrivacyStep: () => void;
}

export function usePhotoPrivacy({
  apiKey,
  schoolProfile,
  flashStatus,
  setErrorMessage,
  onEnterPrivacyStep,
}: UsePhotoPrivacyParams) {
  const [photos, setPhotos] = useState<AuditedPhoto[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [isAuditingPhotos, setIsAuditingPhotos] = useState(false);
  const [auditProgress, setAuditProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const auditCancelledRef = useRef(false);

  const recomputePhotoRedaction = useCallback(
    async (photo: AuditedPhoto): Promise<AuditedPhoto> => {
      const safeDataUrl = await renderRedactedPhotoDataUrl(
        photo.originalDataUrl,
        photo.privacyRisks,
        photo.redactionMode,
        photo.redactionStrength,
        photo.stickerStyle,
        photo.adjustments,
        schoolProfile.schoolName,
      );
      return { ...photo, safeDataUrl };
    },
    [schoolProfile.schoolName],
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
          const basePhoto: AuditedPhoto = {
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
            adjustments: {
              ...DEFAULT_PHOTO_ADJUSTMENTS,
              watermark: Boolean(schoolProfile.applyPhotoWatermark),
            },
          };
          const rendered = schoolProfile.applyPhotoWatermark
            ? await recomputePhotoRedaction(basePhoto)
            : basePhoto;
          added.push(rendered);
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
    [
      photos.length,
      schoolProfile.applyPhotoWatermark,
      recomputePhotoRedaction,
      flashStatus,
      setErrorMessage,
    ],
  );

  const removePhoto = useCallback((photoId: string) => {
    setPhotos((prev) => {
      const next = prev.filter((p) => p.id !== photoId);
      setSelectedPhotoId((curr) => (curr === photoId ? (next[0]?.id ?? null) : curr));
      return next;
    });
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
    [apiKey, recomputePhotoRedaction, setErrorMessage],
  );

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
    onEnterPrivacyStep();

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
  }, [apiKey, photos, auditSinglePhotoCore, flashStatus, setErrorMessage, onEnterPrivacyStep]);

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
    [apiKey, photos, auditSinglePhotoCore, flashStatus, setErrorMessage],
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
      const optimistic = { ...target, privacyRisks: nextRisks };
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? optimistic : p)));
      const rendered = await recomputePhotoRedaction(optimistic);
      setPhotos((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, safeDataUrl: rendered.safeDataUrl } : p)),
      );
    },
    [photos, recomputePhotoRedaction],
  );

  const applyAllRisksForPhoto = useCallback(
    async (photoId: string, applied: boolean) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;
      const nextRisks = target.privacyRisks.map((r) => ({ ...r, applied }));
      const optimistic = {
        ...target,
        privacyRisks: nextRisks,
        safetyConfirmed: applied ? true : target.safetyConfirmed,
      };
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? optimistic : p)));
      const rendered = await recomputePhotoRedaction(optimistic);
      setPhotos((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, safeDataUrl: rendered.safeDataUrl } : p)),
      );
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
      const optimistic = {
        ...target,
        redactionMode: mode,
        redactionStrength: strength,
        stickerStyle: stickerStyle ?? target.stickerStyle,
      };
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? optimistic : p)));
      const rendered = await recomputePhotoRedaction(optimistic);
      setPhotos((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, safeDataUrl: rendered.safeDataUrl } : p)),
      );
    },
    [photos, recomputePhotoRedaction],
  );

  const updatePhotoAdjustments = useCallback(
    async (photoId: string, patch: Partial<PhotoAdjustments>) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;
      const nextAdj: PhotoAdjustments = {
        ...(target.adjustments ?? DEFAULT_PHOTO_ADJUSTMENTS),
        ...patch,
      };
      const optimistic = { ...target, adjustments: nextAdj };
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? optimistic : p)));
      const rendered = await recomputePhotoRedaction(optimistic);
      setPhotos((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, safeDataUrl: rendered.safeDataUrl } : p)),
      );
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
    photos,
    setPhotos,
    selectedPhotoId,
    setSelectedPhotoId,
    isAuditingPhotos,
    auditProgress,
    unredactedHighRiskCount,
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
    updatePhotoAdjustments,
    updatePhotoMetadata,
  };
}
