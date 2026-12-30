import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Copy, FileDown, FileText, X } from 'lucide-react';
import { buildEdufineApprovalDraft } from '../services/export/edufineDraftBuilder';
import type {
  AuditedPhoto,
  EventInputData,
  PressReleaseDraft,
  SchoolPressProfile,
} from '../types/pressKit';

interface EdufineDraftDialogProps {
  open: boolean;
  onClose: () => void;
  profile: SchoolPressProfile;
  eventInput: EventInputData;
  pressRelease: PressReleaseDraft;
  photos: AuditedPhoto[];
  onDownloadHwpx: (relatedRef: string) => Promise<void>;
  isExporting: boolean;
}

export function EdufineDraftDialog({
  open,
  onClose,
  profile,
  eventInput,
  pressRelease,
  photos,
  onDownloadHwpx,
  isExporting,
}: EdufineDraftDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [relatedRef, setRelatedRef] = useState(`${profile.schoolName}-0000(2026. 10. 10.)`);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  const draft = useMemo(
    () => buildEdufineApprovalDraft(profile, eventInput, pressRelease, photos, relatedRef),
    [profile, eventInput, pressRelease, photos, relatedRef],
  );

  const handleCopy = async () => {
    await navigator.clipboard.writeText(`${draft.documentTitle}\n\n${draft.bodyText}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto w-[min(94vw,680px)] max-h-[88dvh] rounded-2xl border border-[#DDD8CC] bg-white p-0 text-[#1A1D23] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#E7E3D9] bg-[#FAF9F5] px-6 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1E3A5F] text-white">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 id={titleId} className="text-base font-bold">
              K-에듀파인 내부결재 기안문 (행정 공문 표준)
            </h1>
            <p className="text-xs text-[#525B69]">
              행정안전부 항목부호(1. 가. 1)) · 초상권 점검결과 · 붙임 끝 표기가 자동 완성됩니다.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="기안문 창 닫기"
          className="rounded-lg p-2 text-[#525B69] hover:bg-[#ECEAE2]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-4 overflow-y-auto p-6">
        <div>
          <label htmlFor="edufine-related-ref" className="mb-1 block text-xs font-bold text-[#334155]">
            1. 관련 문서번호 (행사 계획서 결재번호)
          </label>
          <input
            id="edufine-related-ref"
            type="text"
            value={relatedRef}
            onChange={(e) => setRelatedRef(e.target.value)}
            className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
          />
        </div>

        <div className="rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] p-4">
          <div className="mb-2 border-b border-[#E5E1D6] pb-2 text-xs font-bold text-[#1E3A5F]">
            제목: {draft.documentTitle}
          </div>
          <pre className="whitespace-pre-wrap font-sans text-xs leading-6 text-[#1F2937]">
            {draft.bodyText}
          </pre>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E7E3D9] pt-4">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-4 py-2 text-xs font-bold text-[#334155] hover:bg-[#F5F3EE]"
          >
            {copied ? (
              <Check className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            {copied ? '기안문 복사 완료!' : 'K-에듀파인 본문 복사'}
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void onDownloadHwpx(relatedRef)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-bold text-white hover:bg-[#162C49] disabled:opacity-50"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            내부결재 기안문 .hwpx
          </button>
        </div>
      </div>
    </dialog>
  );
}
