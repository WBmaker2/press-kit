import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Grid2x2,
  Layers,
  Loader2,
  PenTool,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  AuditedPhoto,
  NormalizedBBox,
  PrivacyRiskCategory,
  RedactionMode,
} from '../types/pressKit';

interface PhotoPrivacyEditorProps {
  photos: AuditedPhoto[];
  selectedPhotoId: string | null;
  onSelectPhoto: (id: string) => void;
  onToggleRisk: (photoId: string, riskId: string) => Promise<void>;
  onApplyAllRisks: (photoId: string, applied: boolean) => Promise<void>;
  onAddManualBox: (photoId: string, bbox: NormalizedBBox, label?: string) => Promise<void>;
  onDeleteRisk: (photoId: string, riskId: string) => Promise<void>;
  onUpdateRedactionSettings: (photoId: string, mode: RedactionMode, strength: number) => Promise<void>;
  onUpdateMetadata: (
    photoId: string,
    patch: Partial<Pick<AuditedPhoto, 'altText' | 'sceneSummary' | 'captionDraft' | 'safetyConfirmed'>>,
  ) => void;
  onRerunStage1Audit: () => Promise<void>;
  onProceedStage2: () => Promise<void>;
  onBackToInput: () => void;
  isAuditing: boolean;
  auditProgress: { current: number; total: number } | null;
  isGenerating: boolean;
  unredactedHighRiskCount: number;
}

const CATEGORY_LABELS: Record<PrivacyRiskCategory, string> = {
  name_tag: '명찰·이름표',
  student_roster: '학급 명렬표',
  license_plate: '차량 번호판',
  closeup_face: '근접 얼굴',
  personal_info_other: '기타 개인정보',
};

export function PhotoPrivacyEditor({
  photos,
  selectedPhotoId,
  onSelectPhoto,
  onToggleRisk,
  onApplyAllRisks,
  onAddManualBox,
  onDeleteRisk,
  onUpdateRedactionSettings,
  onUpdateMetadata,
  onRerunStage1Audit,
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
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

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

  const getRelativePoint = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const x = Math.max(0, Math.min(1000, Math.round(((e.clientX - rect.left) / rect.width) * 1000)));
    const y = Math.max(0, Math.min(1000, Math.round(((e.clientY - rect.top) / rect.height) * 1000)));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawMode) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getRelativePoint(e);
    setDragStart(pt);
    setDragCurrent(pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawMode || !dragStart) return;
    setDragCurrent(getRelativePoint(e));
  };

  const handlePointerUp = async () => {
    if (!drawMode || !dragStart || !dragCurrent) return;
    const ymin = Math.min(dragStart.y, dragCurrent.y);
    const ymax = Math.max(dragStart.y, dragCurrent.y);
    const xmin = Math.min(dragStart.x, dragCurrent.x);
    const xmax = Math.max(dragStart.x, dragCurrent.x);

    setDragStart(null);
    setDragCurrent(null);

    if (xmax - xmin >= 18 && ymax - ymin >= 18) {
      await onAddManualBox(activePhoto.id, [ymin, xmin, ymax, xmax], '수동 지정 가림 영역');
    }
  };

  const draftRectStyle =
    dragStart && dragCurrent
      ? {
          top: `${Math.min(dragStart.y, dragCurrent.y) / 10}%`,
          left: `${Math.min(dragStart.x, dragCurrent.x) / 10}%`,
          width: `${Math.abs(dragCurrent.x - dragStart.x) / 10}%`,
          height: `${Math.abs(dragCurrent.y - dragStart.y) / 10}%`,
        }
      : null;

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
                ? `Gemini Zoom & Inspect 안전점검 진행 중 (${auditProgress.current}/${auditProgress.total}장)`
                : unredactedHighRiskCount > 0
                  ? `주의: 고위험 개인정보 영역 ${unredactedHighRiskCount}건이 아직 가려지지 않았습니다`
                  : `초상권·개인정보 안전 신호등: 양호 (총 ${totalApplied}/${totalRisks}개 영역 로컬 모자이크 적용 완료)`}
            </h2>
            <p className="mt-0.5 text-xs opacity-90">
              모든 모자이크·블러 변환은 브라우저 로컬 HTML5 Canvas에서 처리되며, 안전 처리된 이미지만 최종 패키지에 포함됩니다.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isAuditing}
            onClick={() => void onRerunStage1Audit()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-current/25 bg-white/80 px-3 py-1.5 text-xs font-bold hover:bg-white disabled:opacity-50"
          >
            {isAuditing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            AI Zoom 재점검
          </button>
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
            {isGenerating ? '3채널 원고 생성 중...' : 'Stage 2: 보도자료·포토뉴스·알림장 생성'}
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
                <div className="text-xs font-bold text-[#1A1D23]">
                  사진 #{idx + 1}
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-[11px]">
                  {photo.auditStatus === 'auditing' ? (
                    <span className="font-semibold text-[#1E3A5F]">점검 중...</span>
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

      {/* Main Editor Workspace: Left Canvas + Right Controls */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Interactive Canvas Redaction Stage (7 cols) */}
        <div className="press-sheet flex flex-col rounded-2xl p-5 lg:col-span-7">
          {/* Toolbar */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE6DC] pb-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void onApplyAllRisks(activePhoto.id, true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F6E6E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0B5757]"
              >
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                탐지 위험 원클릭 일괄 가림
              </button>

              <button
                type="button"
                aria-pressed={drawMode}
                onClick={() => setDrawMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  drawMode
                    ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                    : 'border-[#D4CFC3] bg-white text-[#334155] hover:bg-[#F5F3EE]'
                }`}
              >
                <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                {drawMode ? '수동 드래그 가림 ON' : '수동 영역 추가'}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={showBoxes}
                onClick={() => setShowBoxes((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F5F3EE]"
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                {showBoxes ? '박스 숨김' : '박스 표시'}
              </button>
              <button
                type="button"
                aria-pressed={showOriginal}
                onClick={() => setShowOriginal((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                  showOriginal
                    ? 'border-[#B45309] bg-[#FEF3C7] text-[#92400E]'
                    : 'border-[#D4CFC3] bg-white text-[#334155] hover:bg-[#F5F3EE]'
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {showOriginal ? '원본 보는 중' : '원본 비교'}
              </button>
            </div>
          </div>

          {/* Redaction Mode & Strength Controls */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAF9F5] px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#475569]">가림 방식:</span>
              <div className="inline-flex rounded-lg border border-[#D4CFC3] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateRedactionSettings(
                      activePhoto.id,
                      'mosaic',
                      activePhoto.redactionStrength,
                    )
                  }
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-bold ${
                    activePhoto.redactionMode === 'mosaic'
                      ? 'bg-[#1E3A5F] text-white'
                      : 'text-[#475569]'
                  }`}
                >
                  <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
                  픽셀 모자이크
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateRedactionSettings(
                      activePhoto.id,
                      'blur',
                      activePhoto.redactionStrength,
                    )
                  }
                  className={`rounded-md px-2.5 py-1 font-bold ${
                    activePhoto.redactionMode === 'blur'
                      ? 'bg-[#1E3A5F] text-white'
                      : 'text-[#475569]'
                  }`}
                >
                  소프트 블러
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="redaction-strength" className="font-bold text-[#475569]">
                강도 ({activePhoto.redactionStrength})
              </label>
              <input
                id="redaction-strength"
                type="range"
                min={8}
                max={28}
                step={2}
                value={activePhoto.redactionStrength}
                onChange={(e) =>
                  void onUpdateRedactionSettings(
                    activePhoto.id,
                    activePhoto.redactionMode,
                    Number(e.target.value),
                  )
                }
                className="w-28 accent-[#1E3A5F]"
              />
            </div>
          </div>

          {drawMode && (
            <p className="mb-2.5 rounded-lg bg-[#EFF6FF] px-3 py-2 text-xs font-semibold text-[#1E3A5F]">
              사진 위에서 마우스로 드래그하면 해당 사각형 영역에 즉시 모자이크/블러가 추가됩니다.
            </p>
          )}

          {/* Interactive Image & Bounding Box Stage */}
          <div className="relative flex items-center justify-center overflow-hidden rounded-xl border border-[#DDD8CC] bg-[#0F172A]/95 p-2">
            <div
              ref={stageRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={() => void handlePointerUp()}
              className={`relative inline-block max-w-full select-none ${
                drawMode ? 'cursor-crosshair touch-none' : ''
              }`}
            >
              <img
                src={showOriginal ? activePhoto.originalDataUrl : activePhoto.safeDataUrl}
                alt={activePhoto.altText || activePhoto.fileName}
                draggable={false}
                className="block max-h-[480px] w-auto max-w-full rounded-lg object-contain"
              />

              {/* BBox Overlays */}
              {showBoxes &&
                activePhoto.privacyRisks.map((risk) => {
                  const [ymin, xmin, ymax, xmax] = risk.bbox;
                  const top = `${ymin / 10}%`;
                  const left = `${xmin / 10}%`;
                  const width = `${Math.max(1, xmax - xmin) / 10}%`;
                  const height = `${Math.max(1, ymax - ymin) / 10}%`;
                  const borderColor = risk.applied
                    ? 'border-[#10B981] bg-[#10B981]/15'
                    : risk.severity === 'high'
                      ? 'border-[#EF4444] bg-[#EF4444]/20'
                      : 'border-[#F59E0B] bg-[#F59E0B]/20';

                  return (
                    <button
                      key={risk.id}
                      type="button"
                      disabled={drawMode}
                      onClick={(e) => {
                        e.stopPropagation();
                        void onToggleRisk(activePhoto.id, risk.id);
                      }}
                      style={{ top, left, width, height }}
                      title={`${risk.label} — 클릭하여 모자이크 ${risk.applied ? '해제' : '적용'}`}
                      className={`absolute rounded border-2 transition ${borderColor} ${
                        drawMode ? 'pointer-events-none' : 'cursor-pointer hover:brightness-110'
                      }`}
                    >
                      <span
                        className={`absolute -top-5 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold text-white shadow ${
                          risk.applied
                            ? 'bg-[#059669]'
                            : risk.severity === 'high'
                              ? 'bg-[#DC2626]'
                              : 'bg-[#D97706]'
                        }`}
                      >
                        {risk.applied ? '✓ ' : '! '}
                        {risk.label}
                      </span>
                    </button>
                  );
                })}

              {/* Live manual draw preview */}
              {draftRectStyle && (
                <div
                  style={draftRectStyle}
                  className="pointer-events-none absolute border-2 border-dashed border-[#38BDF8] bg-[#38BDF8]/25"
                />
              )}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-[#64748B]">
            <span>
              파일명: <strong className="text-[#334155]">{activePhoto.fileName}</strong> ({activePhoto.width}×{activePhoto.height})
            </span>
            <label className="inline-flex cursor-pointer items-center gap-2 font-bold text-[#1A1D23]">
              <input
                type="checkbox"
                checked={activePhoto.safetyConfirmed}
                onChange={(e) =>
                  onUpdateMetadata(activePhoto.id, { safetyConfirmed: e.target.checked })
                }
                className="h-4 w-4 accent-[#15803D]"
              />
              이 사진의 초상권·개인정보 가림 상태를 최종 확인했습니다
            </label>
          </div>
        </div>

        {/* Right: Risk List & Web Accessibility Alt Editor (5 cols) */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Risk Items Card */}
          <div className="press-sheet rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#1A1D23]">
                탐지된 초상권·개인정보 영역 ({activePhoto.privacyRisks.length}건)
              </h3>
              {activePhoto.privacyRisks.length > 0 && (
                <button
                  type="button"
                  onClick={() => void onApplyAllRisks(activePhoto.id, false)}
                  className="text-xs font-semibold text-[#64748B] underline hover:text-[#1A1D23]"
                >
                  모두 해제
                </button>
              )}
            </div>

            {activePhoto.auditError && (
              <div role="alert" className="mb-3 rounded-lg bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                {activePhoto.auditError}
              </div>
            )}

            {activePhoto.privacyRisks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#FAF9F5] p-5 text-center text-xs text-[#525B69]">
                <CheckCircle2 className="mx-auto mb-1.5 h-6 w-6 text-[#15803D]" aria-hidden="true" />
                {activePhoto.auditStatus === 'audited'
                  ? '탐지된 개인정보 노출 위험 영역이 없습니다. 필요하면 [수동 영역 추가]로 직접 가릴 수 있습니다.'
                  : '아직 AI 점검 전입니다. 상단 [AI Zoom 재점검]을 누르거나 [수동 영역 추가]로 직접 가려보세요.'}
              </div>
            ) : (
              <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {activePhoto.privacyRisks.map((risk) => (
                  <li
                    key={risk.id}
                    className={`rounded-xl border p-3 text-xs transition ${
                      risk.applied
                        ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                        : risk.severity === 'high'
                          ? 'border-[#FECACA] bg-[#FEF2F2]'
                          : 'border-[#FDE68A] bg-[#FFFBEB]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-[#334155]">
                            {CATEGORY_LABELS[risk.category]}
                          </span>
                          <span className="font-bold text-[#1A1D23]">{risk.label}</span>
                          {risk.severity === 'high' && !risk.applied && (
                            <AlertTriangle className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                          )}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">
                          {risk.reason}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void onToggleRisk(activePhoto.id, risk.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            risk.applied
                              ? 'bg-[#15803D] text-white'
                              : 'bg-[#DC2626] text-white'
                          }`}
                        >
                          {risk.applied ? '가림됨' : '가리기'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteRisk(activePhoto.id, risk.id)}
                          aria-label={`${risk.label} 영역 제거`}
                          className="rounded-lg p-1 text-[#64748B] hover:bg-white hover:text-[#B91C1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Alt Text & Scene Description Editor */}
          <div className="press-sheet flex-1 space-y-3.5 rounded-2xl p-5">
            <h3 className="text-sm font-extrabold text-[#1A1D23]">
              웹접근성 대체 텍스트(alt) & 장면 묘사
            </h3>

            <div>
              <label
                htmlFor="photo-alt-text"
                className="mb-1 flex items-center justify-between text-xs font-bold text-[#1E3A5F]"
              >
                <span>공공기관 홈페이지 필수 alt 대체 텍스트</span>
                <span className="text-[11px] font-normal text-[#64748B]">시각장애인 스크린리더용</span>
              </label>
              <textarea
                id="photo-alt-text"
                rows={2}
                value={activePhoto.altText}
                onChange={(e) => onUpdateMetadata(activePhoto.id, { altText: e.target.value })}
                placeholder="예: 한빛초등학교 학생들이 교내 생태 텃밭에서 가을 모종을 심고 있는 모습"
                className="w-full rounded-lg border border-[#D4CFC3] bg-white px-3 py-2 text-xs leading-relaxed"
              />
            </div>

            <div>
              <label htmlFor="photo-scene-summary" className="mb-1 block text-xs font-bold text-[#334155]">
                보도자료 작성용 객관적 활동 장면 묘사
              </label>
              <textarea
                id="photo-scene-summary"
                rows={3}
                value={activePhoto.sceneSummary}
                onChange={(e) => onUpdateMetadata(activePhoto.id, { sceneSummary: e.target.value })}
                placeholder="AI가 사진을 분석해 생성한 객관적 현장 묘사입니다. Stage 2 보도자료와 캡션에 반영됩니다."
                className="w-full rounded-lg border border-[#D4CFC3] bg-white px-3 py-2 text-xs leading-relaxed"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={onBackToInput}
                className="text-xs font-semibold text-[#525B69] underline hover:text-[#1A1D23]"
              >
                ← Step 1 행사 자료 수정
              </button>
              <button
                type="button"
                disabled={isGenerating || isAuditing}
                onClick={() => void onProceedStage2()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3A5F] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#162C49] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {isGenerating ? '생성 중...' : '3채널 홍보 원고 생성 →'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
