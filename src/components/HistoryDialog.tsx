import { useEffect, useId, useRef } from 'react';
import { Clock, FileText, FolderOpen, Trash2, X } from 'lucide-react';
import type { SavedPressRecord } from '../types/pressKit';

interface HistoryDialogProps {
  open: boolean;
  onClose: () => void;
  records: SavedPressRecord[];
  onRestore: (record: SavedPressRecord) => void;
  onDelete: (id: string) => void;
}

export function HistoryDialog({
  open,
  onClose,
  records,
  onRestore,
  onDelete,
}: HistoryDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto w-[min(94vw,620px)] max-h-[85dvh] rounded-2xl border border-[#DDD8CC] bg-white p-0 text-[#1A1D23] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#E7E3D9] bg-[#FAF9F5] px-6 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F6E6E] text-white">
            <FolderOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 id={titleId} className="text-base font-bold">
              최근 보도자료 보관함
            </h1>
            <p className="text-xs text-[#525B69]">
              브라우저 IndexedDB에 저장된 최근 홍보 패키지 ({records.length}건)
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

      <div className="max-h-[65dvh] space-y-3 overflow-y-auto p-6">
        {records.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4CFC3] bg-[#FAF9F5] px-6 py-12 text-center">
            <FileText className="mx-auto mb-2.5 h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#334155]">저장된 보도자료가 없습니다.</p>
            <p className="mt-1 text-xs text-[#64748B]">
              3채널 스튜디오에서 [보관함 저장]을 누르면 이곳에 자동 기록됩니다.
            </p>
          </div>
        ) : (
          records.map((rec) => (
            <div
              key={rec.id}
              className="flex items-start justify-between gap-4 rounded-xl border border-[#E5E1D6] bg-white p-4 transition hover:border-[#1E3A5F]/40"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs text-[#64748B]">
                  <span className="rounded bg-[#EDF2F7] px-2 py-0.5 font-semibold text-[#1E3A5F]">
                    {rec.schoolName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {new Date(rec.savedAt).toLocaleString('ko-KR')}
                  </span>
                </div>
                <p className="mt-1.5 truncate text-sm font-bold text-[#1A1D23]">{rec.eventTitle}</p>
                <p className="mt-1 text-xs text-[#525B69]">
                  사진 메타 {rec.photoMeta.length}매 · 모자이크 적용{' '}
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
                  className="rounded-lg bg-[#1E3A5F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#162C49]"
                >
                  불러오기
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
          ))
        )}
      </div>
    </dialog>
  );
}
