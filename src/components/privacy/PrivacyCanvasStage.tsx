import { useRef, useState } from 'react';
import type { AuditedPhoto, NormalizedBBox } from '../../types/pressKit';

type BoxDragState =
  | {
      kind: 'move' | 'resize';
      riskId: string;
      originBBox: NormalizedBBox;
      startX: number;
      startY: number;
      currentBBox: NormalizedBBox;
      moved: boolean;
    }
  | null;

interface PrivacyCanvasStageProps {
  activePhoto: AuditedPhoto;
  drawMode: boolean;
  showBoxes: boolean;
  showOriginal: boolean;
  onAddManualBox: (bbox: NormalizedBBox) => Promise<void>;
  onUpdateRiskBox: (riskId: string, bbox: NormalizedBBox) => Promise<void>;
  onToggleRisk: (riskId: string) => Promise<void>;
}

export function PrivacyCanvasStage({
  activePhoto,
  drawMode,
  showBoxes,
  showOriginal,
  onAddManualBox,
  onUpdateRiskBox,
  onToggleRisk,
}: PrivacyCanvasStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(null);
  const [boxDrag, setBoxDrag] = useState<BoxDragState>(null);

  const getRelativePoint = (e: React.PointerEvent) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const x = Math.max(0, Math.min(1000, Math.round(((e.clientX - rect.left) / rect.width) * 1000)));
    const y = Math.max(0, Math.min(1000, Math.round(((e.clientY - rect.top) / rect.height) * 1000)));
    return { x, y };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawMode) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getRelativePoint(e);
    setDragStart(pt);
    setDragCurrent(pt);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (boxDrag) {
      const pt = getRelativePoint(e);
      const dx = pt.x - boxDrag.startX;
      const dy = pt.y - boxDrag.startY;
      const [ymin, xmin, ymax, xmax] = boxDrag.originBBox;

      if (boxDrag.kind === 'move') {
        const w = xmax - xmin;
        const h = ymax - ymin;
        const nextXmin = Math.max(0, Math.min(1000 - w, xmin + dx));
        const nextYmin = Math.max(0, Math.min(1000 - h, ymin + dy));
        setBoxDrag({
          ...boxDrag,
          moved: Math.abs(dx) > 4 || Math.abs(dy) > 4,
          currentBBox: [nextYmin, nextXmin, nextYmin + h, nextXmin + w],
        });
      } else {
        const nextXmax = Math.max(xmin + 20, Math.min(1000, xmax + dx));
        const nextYmax = Math.max(ymin + 20, Math.min(1000, ymax + dy));
        setBoxDrag({
          ...boxDrag,
          moved: true,
          currentBBox: [ymin, xmin, nextYmax, nextXmax],
        });
      }
      return;
    }

    if (!drawMode || !dragStart) return;
    setDragCurrent(getRelativePoint(e));
  };

  const handleStagePointerUp = async () => {
    if (boxDrag) {
      const finished = boxDrag;
      setBoxDrag(null);
      if (finished.moved) {
        await onUpdateRiskBox(finished.riskId, finished.currentBBox);
      } else if (finished.kind === 'move') {
        await onToggleRisk(finished.riskId);
      }
      return;
    }

    if (!drawMode || !dragStart || !dragCurrent) return;
    const ymin = Math.min(dragStart.y, dragCurrent.y);
    const ymax = Math.max(dragStart.y, dragCurrent.y);
    const xmin = Math.min(dragStart.x, dragCurrent.x);
    const xmax = Math.max(dragStart.x, dragCurrent.x);

    setDragStart(null);
    setDragCurrent(null);

    if (xmax - xmin >= 18 && ymax - ymin >= 18) {
      await onAddManualBox([ymin, xmin, ymax, xmax]);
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

  const rotated = (activePhoto.adjustments?.rotation ?? 0) !== 0;

  return (
    <div className="relative flex items-center justify-center overflow-hidden rounded-xl border border-[#DDD8CC] bg-[#0F172A]/95 p-2">
      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={() => void handleStagePointerUp()}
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

        {showBoxes &&
          !rotated &&
          activePhoto.privacyRisks.map((risk) => {
            const activeBBox =
              boxDrag && boxDrag.riskId === risk.id ? boxDrag.currentBBox : risk.bbox;
            const [ymin, xmin, ymax, xmax] = activeBBox;
            const top = `${ymin / 10}%`;
            const left = `${xmin / 10}%`;
            const width = `${Math.max(1, xmax - xmin) / 10}%`;
            const height = `${Math.max(1, ymax - ymin) / 10}%`;
            const borderColor = risk.applied
              ? 'border-[#10B981] bg-[#10B981]/15'
              : risk.severity === 'high'
                ? 'border-[#EF4444] bg-[#EF4444]/20'
                : 'border-[#F59E0B] bg-[#F59E0B]/20';
            const isEllipse =
              activePhoto.redactionMode === 'ellipse-blur' ||
              activePhoto.redactionMode === 'sticker';

            return (
              <div
                key={risk.id}
                role="button"
                tabIndex={drawMode ? -1 : 0}
                aria-label={`${risk.label} (${risk.applied ? '가림 적용됨' : '미적용'})`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    void onToggleRisk(risk.id);
                  }
                }}
                onPointerDown={(e) => {
                  if (drawMode) return;
                  e.stopPropagation();
                  stageRef.current?.setPointerCapture(e.pointerId);
                  const pt = getRelativePoint(e);
                  setBoxDrag({
                    kind: 'move',
                    riskId: risk.id,
                    originBBox: risk.bbox,
                    startX: pt.x,
                    startY: pt.y,
                    currentBBox: risk.bbox,
                    moved: false,
                  });
                }}
                style={{ top, left, width, height }}
                className={`absolute border-2 transition-colors ${borderColor} ${
                  isEllipse ? 'rounded-full' : 'rounded'
                } ${drawMode ? 'pointer-events-none' : 'cursor-move touch-none'}`}
              >
                <span
                  className={`pointer-events-none absolute -top-5 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold text-white shadow ${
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

                {!drawMode && (
                  <span
                    aria-hidden="true"
                    title="크기 조절"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      stageRef.current?.setPointerCapture(e.pointerId);
                      const pt = getRelativePoint(e);
                      setBoxDrag({
                        kind: 'resize',
                        riskId: risk.id,
                        originBBox: risk.bbox,
                        startX: pt.x,
                        startY: pt.y,
                        currentBBox: risk.bbox,
                        moved: false,
                      });
                    }}
                    className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border-2 border-[#1E3A5F] bg-white shadow"
                  />
                )}
              </div>
            );
          })}

        {draftRectStyle && (
          <div
            style={draftRectStyle}
            className="pointer-events-none absolute border-2 border-dashed border-[#38BDF8] bg-[#38BDF8]/25"
          />
        )}
      </div>
    </div>
  );
}
