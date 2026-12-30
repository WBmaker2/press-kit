import { useEffect, useId, useRef, useState } from 'react';
import {
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { SavedPressRecord } from '../types/pressKit';

interface HistoryDialogProps {
  open: boolean;
  onClose: () => void;
  records: SavedPressRecord[];
  onRestore: (record: SavedPressRecord) => void;
  onDelete: (id: string) => void;
  onExportRecordJson: (record: SavedPressRecord) => void;
  onImportRecordJson: (file: File) => Promise<void>;
  onBuildAnnualReport: (selectedIds: string[]) => Promise<void>;
  isBuildingAnnualReport: boolean;
}

export function HistoryDialog({
  open,
  onClose,
  records,
  onRestore,
  onDelete,
  onExportRecordJson,
  onImportRecordJson,
  onBuildAnnualReport,
  isBuildingAnnualReport,
}: HistoryDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === records.length) setSelectedIds([]);
    else setSelectedIds(records.map((r) => r.id));
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto w-[min(95vw,700px)] max-h-[88dvh] rounded-2xl border border-[#DDD8CC] bg-white p-0 text-[#1A1D23] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#E7E3D9] bg-[#FAF9F5] px-6 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F6E6E] text-white">
            <FolderOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 id={titleId} className="text-base font-bold">
              보도자료 보관함 · 연간 성과보고서 취합
            </h1>
            <p className="text-xs text-[#525B69]">
              저장된 행사 기록 ({records.length}건) · 인수인계 백업(.presskit.json) 및 연말 성과보고서(.hwpx) 통합 생성
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="보관함 닫기"
          className="rounded-lg p-2 text-[#525B69] hover:bg-[#ECEAE2]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Top Action Bar: JSON Import & Annual Report Builder */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE6DC] bg-white px-6 py-3">
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.presskit.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onImportRecordJson(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 py-1.5 text-xs font-bold text-[#334155] hover:bg-[#F5F3EE]"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            백업 JSON 불러오기
          </button>

          {records.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className="text-xs font-semibold text-[#1E3A5F] underline"
            >
              {selectedIds.length === records.length ? '선택 해제' : '전체 선택'}
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={selectedIds.length === 0 || isBuildingAnnualReport}
          onClick={() => void onBuildAnnualReport(selectedIds)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#162C49] disabled:opacity-45"
        >
          {isBuildingAnnualReport ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          선택 {selectedIds.length}건 → 연간 성과보고서 (.hwpx)
        </button>
      </div>

      <div className="max-h-[60dvh] space-y-3 overflow-y-auto p-6">
        {records.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4CFC3] bg-[#FAF9F5] px-6 py-12 text-center">
            <FileText className="mx-auto mb-2.5 h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#334155]">저장된 보도자료가 없습니다.</p>
            <p className="mt-1 text-xs text-[#64748B]">
              스튜디오에서 [보관함 저장]을 누르거나, 다른 기기에서 내보낸 `.presskit.json` 파일을 불러올 수 있습니다.
            </p>
          </div>
        ) : (
          records.map((rec) => {
            const checked = selectedIds.includes(rec.id);
            return (
              <div
                key={rec.id}
                className={`flex items-start gap-3 rounded-xl border p-4 transition ${
                  checked
                    ? 'border-[#1E3A5F] bg-[#F3F6FA]/60'
                    : 'border-[#E5E1D6] bg-white hover:border-[#1E3A5F]/40'
                }`}
              >
                <input
                  type="checkbox"
                  aria-label={`${rec.eventTitle} 연간 보고서 포함 선택`}
                  checked={checked}
                  onChange={() => toggleSelect(rec.id)}
                  className="mt-1 h-4 w-4 accent-[#1E3A5F]"
                />
                {rec.photoMeta[0]?.safeDataUrl && (
                  <img
                    src={rec.photoMeta[0].safeDataUrl}
                    alt=""
                    className="h-14 w-18 shrink-0 rounded-lg border border-[#DDD8CC] object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span className="rounded bg-[#EDF2F7] px-2 py-0.5 font-semibold text-[#1E3A5F]">
                      {rec.schoolName}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {new Date(rec.savedAt).toLocaleString('ko-KR')}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-bold text-[#1A1D23]">{rec.eventTitle}</p>
                  <p className="mt-0.5 text-xs text-[#525B69]">
                    안전사진 {rec.photoMeta.length}매 (썸네일 보관{' '}
                    {rec.photoMeta.filter((p) => Boolean(p.safeDataUrl)).length}매) · 가림{' '}
                    {rec.photoMeta.reduce((sum, p) => sum + p.appliedRiskCount, 0)}건
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onRestore(rec);
                      onClose();
                    }}
                    className="rounded-lg bg-[#1E3A5F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#162C49]"
                  >
                    복원
                  </button>
                  <button
                    type="button"
                    title="인수인계용 .presskit.json 백업"
                    aria-label={`${rec.eventTitle} JSON 백업`}
                    onClick={() => onExportRecordJson(rec)}
                    className="rounded-lg border border-[#E5E1D6] p-1.5 text-[#334155] hover:bg-[#F1F5F9]"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(rec.id)}
                    aria-label={`${rec.eventTitle} 삭제`}
                    className="rounded-lg border border-[#E5E1D6] p-1.5 text-[#64748B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </dialog>
  );
}
