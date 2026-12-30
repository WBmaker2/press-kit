import {
  Circle,
  Eye,
  Grid2x2,
  Layers,
  PenTool,
  Redo2,
  RefreshCw,
  RotateCw,
  Smile,
  Square,
  Stamp,
  Sun,
  Undo2,
  Wand2,
} from 'lucide-react';
import { STICKER_META } from '../../services/image/photoMosaicEditor';
import {
  DEFAULT_PHOTO_ADJUSTMENTS,
  type AuditedPhoto,
  type PhotoAdjustments,
  type RedactionMode,
  type StickerStyle,
} from '../../types/pressKit';

interface PrivacyToolbarProps {
  activePhoto: AuditedPhoto;
  drawMode: boolean;
  showBoxes: boolean;
  showOriginal: boolean;
  canUndo: boolean;
  canRedo: boolean;
  isAuditing: boolean;
  onApplyAll: () => void;
  onToggleDrawMode: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onRerunSingleAudit: () => void;
  onToggleShowBoxes: () => void;
  onToggleShowOriginal: () => void;
  onChangeRedactionSettings: (
    mode: RedactionMode,
    strength: number,
    stickerStyle?: StickerStyle,
  ) => void;
  onChangeAdjustments: (patch: Partial<PhotoAdjustments>) => void;
}

export function PrivacyToolbar({
  activePhoto,
  drawMode,
  showBoxes,
  showOriginal,
  canUndo,
  canRedo,
  isAuditing,
  onApplyAll,
  onToggleDrawMode,
  onUndo,
  onRedo,
  onRerunSingleAudit,
  onToggleShowBoxes,
  onToggleShowOriginal,
  onChangeRedactionSettings,
  onChangeAdjustments,
}: PrivacyToolbarProps) {
  const adj = activePhoto.adjustments ?? DEFAULT_PHOTO_ADJUSTMENTS;

  const modeButtons: Array<{ mode: RedactionMode; label: string; icon: typeof Grid2x2 }> = [
    { mode: 'mosaic', label: '모자이크', icon: Grid2x2 },
    { mode: 'blur', label: '사각 블러', icon: Square },
    { mode: 'ellipse-blur', label: '타원 블러', icon: Circle },
    { mode: 'sticker', label: '스티커', icon: Smile },
  ];

  const isIndoorBoosted = adj.brightness === 18 && adj.contrast === 12;

  return (
    <div className="space-y-3">
      {/* Row 1: Primary Redaction & View Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE6DC] pb-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onApplyAll}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F6E6E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0B5757]"
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
            탐지 위험 일괄 가림
          </button>

          <button
            type="button"
            aria-pressed={drawMode}
            onClick={onToggleDrawMode}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
              drawMode
                ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                : 'border-[#D4CFC3] bg-white text-[#334155] hover:bg-[#F5F3EE]'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
            {drawMode ? '수동 드래그 ON' : '수동 영역 추가'}
          </button>

          <div className="inline-flex items-center rounded-lg border border-[#D4CFC3] bg-white p-0.5">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="실행 취소 (Ctrl+Z)"
              aria-label="실행 취소"
              className="rounded p-1.5 text-[#334155] hover:bg-[#F1EFE9] disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="다시 실행 (Ctrl+Shift+Z)"
              aria-label="다시 실행"
              className="rounded p-1.5 text-[#334155] hover:bg-[#F1EFE9] disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={isAuditing}
            onClick={onRerunSingleAudit}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F5F3EE] disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            이 사진만 재점검
          </button>
          <button
            type="button"
            aria-pressed={showBoxes}
            onClick={onToggleShowBoxes}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F5F3EE]"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            {showBoxes ? '박스 숨김' : '박스 표시'}
          </button>
          <button
            type="button"
            aria-pressed={showOriginal}
            onClick={onToggleShowOriginal}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
              showOriginal
                ? 'border-[#B45309] bg-[#FEF3C7] text-[#92400E]'
                : 'border-[#D4CFC3] bg-white text-[#334155] hover:bg-[#F5F3EE]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            {showOriginal ? '원본' : '원본 비교'}
          </button>
        </div>
      </div>

      {/* Row 2: Redaction Mode + Strength / Sticker */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAF9F5] px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-bold text-[#475569]">방식:</span>
          <div className="inline-flex flex-wrap rounded-lg border border-[#D4CFC3] bg-white p-0.5">
            {modeButtons.map(({ mode, label, icon: Icon }) => (
              <button
                key={mode}
                type="button"
                onClick={() =>
                  onChangeRedactionSettings(
                    mode,
                    activePhoto.redactionStrength,
                    activePhoto.stickerStyle,
                  )
                }
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-bold transition ${
                  activePhoto.redactionMode === mode
                    ? 'bg-[#1E3A5F] text-white'
                    : 'text-[#475569] hover:text-[#1A1D23]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {activePhoto.redactionMode === 'sticker' ? (
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-[#475569]">스티커:</span>
            {(Object.keys(STICKER_META) as StickerStyle[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() =>
                  onChangeRedactionSettings('sticker', activePhoto.redactionStrength, st)
                }
                aria-pressed={activePhoto.stickerStyle === st}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-bold ${
                  activePhoto.stickerStyle === st
                    ? 'border-[#1E3A5F] bg-[#EDF2F7] text-[#1E3A5F]'
                    : 'border-[#DDD8CC] bg-white text-[#475569]'
                }`}
              >
                <span>{STICKER_META[st].emoji}</span>
                <span>{STICKER_META[st].label}</span>
              </button>
            ))}
          </div>
        ) : (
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
                onChangeRedactionSettings(
                  activePhoto.redactionMode,
                  Number(e.target.value),
                  activePhoto.stickerStyle,
                )
              }
              className="w-24 accent-[#1E3A5F]"
            />
          </div>
        )}
      </div>

      {/* Row 3: Indoor Photo Brighten / Rotation / School Watermark */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAE6DC] bg-white px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={isIndoorBoosted}
            onClick={() =>
              onChangeAdjustments(
                isIndoorBoosted
                  ? { brightness: 0, contrast: 0 }
                  : { brightness: 18, contrast: 12 },
              )
            }
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold transition ${
              isIndoorBoosted
                ? 'border-[#B45309] bg-[#FEF3C7] text-[#92400E]'
                : 'border-[#D4CFC3] bg-[#FAF9F5] text-[#334155] hover:bg-[#F1EFE9]'
            }`}
          >
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            {isIndoorBoosted ? '강당 밝기 보정 ON' : '어두운 사진 밝기 보정'}
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeAdjustments({
                rotation: ((adj.rotation + 90) % 360) as 0 | 90 | 180 | 270,
              })
            }
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC3] bg-[#FAF9F5] px-2.5 py-1 font-bold text-[#334155] hover:bg-[#F1EFE9]"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            90° 회전 {adj.rotation > 0 ? `(${adj.rotation}°)` : ''}
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-[#FAF9F5] px-2.5 py-1 font-bold text-[#334155]">
            <input
              type="checkbox"
              checked={adj.watermark}
              onChange={(e) => onChangeAdjustments({ watermark: e.target.checked })}
              className="accent-[#1E3A5F]"
            />
            <Stamp className="h-3.5 w-3.5 text-[#1E3A5F]" aria-hidden="true" />
            학교 워터마크
          </label>
        </div>

        {(adj.brightness !== 0 || adj.contrast !== 0 || adj.rotation !== 0) && (
          <button
            type="button"
            onClick={() => onChangeAdjustments({ brightness: 0, contrast: 0, rotation: 0 })}
            className="text-[11px] font-semibold text-[#64748B] underline hover:text-[#1A1D23]"
          >
            보정 초기화
          </button>
        )}
      </div>
    </div>
  );
}
