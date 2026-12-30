import { useEffect, useMemo, useState } from 'react';
import {
  Loader2,
  MapPinOff,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  AuditedPhoto,
  NormalizedBBox,
  PhotoAdjustments,
  PrivacyRiskBox,
  RedactionMode,
  StickerStyle,
} from '../types/pressKit';
import { PrivacyCanvasStage } from './privacy/PrivacyCanvasStage';
import { PrivacyRiskSidebar } from './privacy/PrivacyRiskSidebar';
import { PrivacyToolbar } from './privacy/PrivacyToolbar';

interface PhotoPrivacyEditorProps {
  photos: AuditedPhoto[];
  selectedPhotoId: string | null;
  onSelectPhoto: (id: string) => void;
  onToggleRisk: (photoId: string, riskId: string) => Promise<void>;
  onApplyAllRisks: (photoId: string, applied: boolean) => Promise<void>;
  onAddManualBox: (photoId: string, bbox: NormalizedBBox, label?: string) => Promise<void>;
  onUpdateRiskBox: (photoId: string, riskId: string, bbox: NormalizedBBox) => Promise<void>;
  onDeleteRisk: (photoId: string, riskId: string) => Promise<void>;
  onReplaceRisks: (photoId: string, risks: PrivacyRiskBox[]) => Promise<void>;
  onUpdateRedactionSettings: (
    photoId: string,
    mode: RedactionMode,
    strength: number,
    stickerStyle?: StickerStyle,
  ) => Promise<void>;
  onUpdatePhotoAdjustments: (photoId: string, patch: Partial<PhotoAdjustments>) => Promise<void>;
  onUpdateMetadata: (
    photoId: string,
    patch: Partial<
      Pick<AuditedPhoto, 'altText' | 'sceneSummary' | 'captionDraft' | 'safetyConfirmed'>
    >,
  ) => void;
  onRerunStage1Audit: () => Promise<void>;
  onRerunSinglePhotoAudit: (photoId: string) => Promise<void>;
  onCancelAudit: () => void;
  onProceedStage2: () => Promise<void>;
  onBackToInput: () => void;
  isAuditing: boolean;
  auditProgress: { current: number; total: number } | null;
  isGenerating: boolean;
  unredactedHighRiskCount: number;
}

export function PhotoPrivacyEditor({
  photos,
  selectedPhotoId,
  onSelectPhoto,
  onToggleRisk,
  onApplyAllRisks,
  onAddManualBox,
  onUpdateRiskBox,
  onDeleteRisk,
  onReplaceRisks,
  onUpdateRedactionSettings,
  onUpdatePhotoAdjustments,
  onUpdateMetadata,
  onRerunStage1Audit,
  onRerunSinglePhotoAudit,
  onCancelAudit,
  onProceedStage2,
  onBackToInput,
  isAuditing,
  auditProgress,
  isGenerating,
  unredactedHighRiskCount,
}: PhotoPrivacyEditorProps) {
  const activePhoto = useMemo(
    () => photos.find((p) => p.id === selectedPhotoId) ?? photos[0] ?? null,
    [photos, selectedPhotoId],
  );

  const [drawMode, setDrawMode] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [showBoxes, setShowBoxes] = useState(true);
  const [undoMap, setUndoMap] = useState<Record<string, PrivacyRiskBox[][]>>({});
  const [redoMap, setRedoMap] = useState<Record<string, PrivacyRiskBox[][]>>({});

  const pushUndoSnapshot = (photo: AuditedPhoto) => {
    setUndoMap((prev) => ({
      ...prev,
      [photo.id]: [...(prev[photo.id] ?? []).slice(-19), photo.privacyRisks],
    }));
    setRedoMap((prev) => ({ ...prev, [photo.id]: [] }));
  };

  const canUndo = activePhoto ? (undoMap[activePhoto.id]?.length ?? 0) > 0 : false;
  const canRedo = activePhoto ? (redoMap[activePhoto.id]?.length ?? 0) > 0 : false;

  const handleUndo = async () => {
    if (!activePhoto) return;
    const stack = undoMap[activePhoto.id] ?? [];
    if (stack.length === 0) return;
    const previous = stack[stack.length - 1];
    setUndoMap((prev) => ({ ...prev, [activePhoto.id]: stack.slice(0, -1) }));
    setRedoMap((prev) => ({
      ...prev,
      [activePhoto.id]: [...(prev[activePhoto.id] ?? []), activePhoto.privacyRisks],
    }));
    await onReplaceRisks(activePhoto.id, previous);
  };

  const handleRedo = async () => {
    if (!activePhoto) return;
    const stack = redoMap[activePhoto.id] ?? [];
    if (stack.length === 0) return;
    const next = stack[stack.length - 1];
    setRedoMap((prev) => ({ ...prev, [activePhoto.id]: stack.slice(0, -1) }));
    setUndoMap((prev) => ({
      ...prev,
      [activePhoto.id]: [...(prev[activePhoto.id] ?? []), activePhoto.privacyRisks],
    }));
    await onReplaceRisks(activePhoto.id, next);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) void handleRedo();
        else void handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!activePhoto) {
    return (
      <div className="press-sheet rounded-2xl p-10 text-center">
        <p className="text-sm font-bold text-[#334155]">점검할 현장 사진이 없습니다.</p>
        <button
          type="button"
          onClick={onBackToInput}
          className="mt-4 rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-bold text-white"
        >
          Step 1으로 돌아가 사진 업로드하기
        </button>
      </div>
    );
  }

  const totalRisks = photos.reduce((sum, p) => sum + p.privacyRisks.length, 0);
  const totalApplied = photos.reduce(
    (sum, p) => sum + p.privacyRisks.filter((r) => r.applied).length,
    0,
  );

  return (
    <section aria-labelledby="step2-heading" className="space-y-5">
      {/* Privacy Traffic-Light Status Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4 ${
          unredactedHighRiskCount > 0
            ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
            : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
        }`}
      >
        <div className="flex items-center gap-3">
          {unredactedHighRiskCount > 0 ? (
            <ShieldAlert className="h-6 w-6 shrink-0 text-[#DC2626]" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-6 w-6 shrink-0 text-[#15803D]" aria-hidden="true" />
          )}
          <div>
            <h2 id="step2-heading" className="text-sm font-extrabold">
              {isAuditing && auditProgress
                ? `Gemini Zoom & Inspect 병렬 안전점검 중 (${auditProgress.current}/${auditProgress.total}장)`
                : unredactedHighRiskCount > 0
                  ? `주의: 고위험 개인정보 영역 ${unredactedHighRiskCount}건이 아직 가려지지 않았습니다`
                  : `초상권·개인정보 안전 신호등: 양호 (총 ${totalApplied}/${totalRisks}개 영역 로컬 가림 완료)`}
            </h2>
            <p className="mt-0.5 text-xs opacity-90">
              모든 모자이크·타원 블러·스티커·밝기 보정은 브라우저 로컬 Canvas에서 수행되며 EXIF 위치정보가 자동 삭제됩니다.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAuditing ? (
            <button
              type="button"
              onClick={onCancelAudit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DC2626]/40 bg-white px-3 py-1.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2]"
            >
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              점검 취소
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onRerunStage1Audit()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-current/25 bg-white/80 px-3 py-1.5 text-xs font-bold hover:bg-white"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              전체 AI Zoom 재점검
            </button>
          )}
          <button
            type="button"
            disabled={isGenerating || isAuditing}
            onClick={() => void onProceedStage2()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#162C49] disabled:opacity-50"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {isGenerating ? '홍보 패키지 생성 중...' : 'Stage 2: 5채널 홍보 스튜디오 생성'}
          </button>
        </div>
      </div>

      {/* Photo Strip Selector */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
        {photos.map((photo, idx) => {
          const isSelected = photo.id === activePhoto.id;
          const openHigh = photo.privacyRisks.filter((r) => r.severity === 'high' && !r.applied).length;
          return (
            <button
              key={photo.id}
              type="button"
              onClick={() => onSelectPhoto(photo.id)}
              className={`flex shrink-0 items-center gap-2.5 rounded-xl border p-2 pr-3 text-left transition ${
                isSelected
                  ? 'border-[#1E3A5F] bg-white ring-2 ring-[#1E3A5F]/20'
                  : 'border-[#DDD8CC] bg-[#FAF9F5] hover:bg-white'
              }`}
            >
              <img
                src={photo.safeDataUrl}
                alt={`사진 ${idx + 1} 미리보기`}
                className="h-11 w-14 rounded-lg object-cover"
              />
              <div>
                <div className="text-xs font-bold text-[#1A1D23]">사진 #{idx + 1}</div>
                <div className="mt-0.5 flex items-center gap-1 text-[11px]">
                  {photo.auditStatus === 'auditing' ? (
                    <span className="font-semibold text-[#1E3A5F]">점검 중...</span>
                  ) : photo.auditStatus === 'error' ? (
                    <span className="font-bold text-[#DC2626]">점검 실패</span>
                  ) : openHigh > 0 ? (
                    <span className="font-bold text-[#DC2626]">위험 {openHigh}건 미처리</span>
                  ) : (
                    <span className="font-semibold text-[#15803D]">
                      가림 {photo.privacyRisks.filter((r) => r.applied).length}건
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Editor Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="press-sheet flex flex-col gap-3 rounded-2xl p-5 lg:col-span-7">
          <PrivacyToolbar
            activePhoto={activePhoto}
            drawMode={drawMode}
            showBoxes={showBoxes}
            showOriginal={showOriginal}
            canUndo={canUndo}
            canRedo={canRedo}
            isAuditing={isAuditing}
            onApplyAll={() => {
              pushUndoSnapshot(activePhoto);
              void onApplyAllRisks(activePhoto.id, true);
            }}
            onToggleDrawMode={() => setDrawMode((v) => !v)}
            onUndo={() => void handleUndo()}
            onRedo={() => void handleRedo()}
            onRerunSingleAudit={() => void onRerunSinglePhotoAudit(activePhoto.id)}
            onToggleShowBoxes={() => setShowBoxes((v) => !v)}
            onToggleShowOriginal={() => setShowOriginal((v) => !v)}
            onChangeRedactionSettings={(mode, strength, sticker) =>
              void onUpdateRedactionSettings(activePhoto.id, mode, strength, sticker)
            }
            onChangeAdjustments={(patch) => void onUpdatePhotoAdjustments(activePhoto.id, patch)}
          />

          <p className="text-[11px] text-[#64748B]">
            {drawMode
              ? '사진 위를 마우스로 드래그해 새 가림 영역을 추가하세요.'
              : '박스를 클릭하면 가림 토글, 드래그하면 위치 이동, 우하단 흰 핸들로 크기를 미세 조정할 수 있습니다.'}
          </p>

          <PrivacyCanvasStage
            activePhoto={activePhoto}
            drawMode={drawMode}
            showBoxes={showBoxes}
            showOriginal={showOriginal}
            onAddManualBox={async (bbox) => {
              pushUndoSnapshot(activePhoto);
              await onAddManualBox(activePhoto.id, bbox, '수동 지정 가림 영역');
            }}
            onUpdateRiskBox={async (riskId, bbox) => {
              pushUndoSnapshot(activePhoto);
              await onUpdateRiskBox(activePhoto.id, riskId, bbox);
            }}
            onToggleRisk={async (riskId) => {
              pushUndoSnapshot(activePhoto);
              await onToggleRisk(activePhoto.id, riskId);
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
            <div className="flex flex-wrap items-center gap-2">
              <span>
                <strong className="text-[#334155]">{activePhoto.fileName}</strong> ({activePhoto.width}×{activePhoto.height})
              </span>
              {activePhoto.exifStripped && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                  <MapPinOff className="h-3 w-3" aria-hidden="true" />
                  EXIF 위치정보 자동 삭제됨
                </span>
              )}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 font-bold text-[#1A1D23]">
              <input
                type="checkbox"
                checked={activePhoto.safetyConfirmed}
                onChange={(e) =>
                  onUpdateMetadata(activePhoto.id, { safetyConfirmed: e.target.checked })
                }
                className="h-4 w-4 accent-[#15803D]"
              />
              초상권·개인정보 가림 확인 완료
            </label>
          </div>
        </div>

        <PrivacyRiskSidebar
          activePhoto={activePhoto}
          isAuditing={isAuditing}
          isGenerating={isGenerating}
          onClearAllRisks={() => {
            pushUndoSnapshot(activePhoto);
            void onApplyAllRisks(activePhoto.id, false);
          }}
          onToggleRisk={(riskId) => {
            pushUndoSnapshot(activePhoto);
            void onToggleRisk(activePhoto.id, riskId);
          }}
          onDeleteRisk={(riskId) => {
            pushUndoSnapshot(activePhoto);
            void onDeleteRisk(activePhoto.id, riskId);
          }}
          onUpdateMetadata={(patch) => onUpdateMetadata(activePhoto.id, patch)}
          onBackToInput={onBackToInput}
          onProceedStage2={() => void onProceedStage2()}
        />
      </div>
    </section>
  );
}
