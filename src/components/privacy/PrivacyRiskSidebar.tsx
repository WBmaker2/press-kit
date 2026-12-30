import { AlertTriangle, CheckCircle2, Sparkles, Trash2 } from 'lucide-react';
import type { AuditedPhoto, PrivacyRiskCategory } from '../../types/pressKit';

const CATEGORY_LABELS: Record<PrivacyRiskCategory, string> = {
  name_tag: '명찰·이름표',
  student_roster: '학급 명렬표',
  license_plate: '차량 번호판',
  closeup_face: '근접 얼굴',
  personal_info_other: '기타 개인정보',
};

interface PrivacyRiskSidebarProps {
  activePhoto: AuditedPhoto;
  isAuditing: boolean;
  isGenerating: boolean;
  onClearAllRisks: () => void;
  onToggleRisk: (riskId: string) => void;
  onDeleteRisk: (riskId: string) => void;
  onUpdateMetadata: (
    patch: Partial<
      Pick<AuditedPhoto, 'altText' | 'sceneSummary' | 'captionDraft' | 'safetyConfirmed'>
    >,
  ) => void;
  onBackToInput: () => void;
  onProceedStage2: () => void;
}

export function PrivacyRiskSidebar({
  activePhoto,
  isAuditing,
  isGenerating,
  onClearAllRisks,
  onToggleRisk,
  onDeleteRisk,
  onUpdateMetadata,
  onBackToInput,
  onProceedStage2,
}: PrivacyRiskSidebarProps) {
  return (
    <div className="flex flex-col gap-5 lg:col-span-5">
      <div className="press-sheet rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-[#1A1D23]">
            탐지된 초상권·개인정보 영역 ({activePhoto.privacyRisks.length}건)
          </h3>
          {activePhoto.privacyRisks.length > 0 && (
            <button
              type="button"
              onClick={onClearAllRisks}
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
              : '아직 AI 점검 전입니다. [이 사진만 재점검]을 누르거나 [수동 영역 추가]로 직접 가려보세요.'}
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
                    <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">{risk.reason}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleRisk(risk.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        risk.applied ? 'bg-[#15803D] text-white' : 'bg-[#DC2626] text-white'
                      }`}
                    >
                      {risk.applied ? '가림됨' : '가리기'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRisk(risk.id)}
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
            <span className="text-[11px] font-normal text-[#64748B]">스크린리더용</span>
          </label>
          <textarea
            id="photo-alt-text"
            rows={2}
            value={activePhoto.altText}
            onChange={(e) => onUpdateMetadata({ altText: e.target.value })}
            placeholder="예: 한빛초등학교 학생들이 교내 생태 텃밭에서 가을 모종을 심고 있는 모습"
            className="w-full rounded-lg border border-[#D4CFC3] bg-white px-3 py-2 text-xs leading-relaxed"
          />
        </div>

        <div>
          <label
            htmlFor="photo-scene-summary"
            className="mb-1 block text-xs font-bold text-[#334155]"
          >
            보도자료 작성용 객관적 활동 장면 묘사
          </label>
          <textarea
            id="photo-scene-summary"
            rows={3}
            value={activePhoto.sceneSummary}
            onChange={(e) => onUpdateMetadata({ sceneSummary: e.target.value })}
            placeholder="AI가 사진을 분석해 생성한 객관적 현장 묘사입니다."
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
            onClick={onProceedStage2}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3A5F] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#162C49] disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {isGenerating ? '생성 중...' : '홍보 스튜디오 생성 →'}
          </button>
        </div>
      </div>
    </div>
  );
}
