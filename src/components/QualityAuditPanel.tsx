import { AlertCircle, CheckCircle2, Info, ShieldCheck, Wand2 } from 'lucide-react';
import type { PressQualityReport } from '../services/parsers/pressQualityAuditor';

interface QualityAuditPanelProps {
  report: PressQualityReport;
  onAutoPolishWithAi?: () => void;
  isPolishing?: boolean;
}

export function QualityAuditPanel({
  report,
  onAutoPolishWithAi,
  isPolishing,
}: QualityAuditPanelProps) {
  const gradeColors =
    report.grade === 'A'
      ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
      : report.grade === 'B'
        ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
        : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]';

  return (
    <details className="no-print rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-xs">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${gradeColors}`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            보도품질 검수 {report.score}점 ({report.grade}등급)
          </span>
          <span className="font-bold text-[#1E3A5F]">
            공공언어·육하원칙·가독성·웹접근성 자동 진단 ({report.checksPassed}/{report.totalChecks} 통과)
          </span>
        </div>
        <span className="text-[11px] font-semibold text-[#64748B]">
          {report.issues.length === 0
            ? '모든 항목 통과 · 배포 준비 완료'
            : `확인 필요 ${report.issues.length}건 (펼쳐보기)`}
        </span>
      </summary>

      <div className="mt-3 space-y-2 border-t border-[#EAE6DC] pt-3">
        {report.issues.length === 0 ? (
          <p className="flex items-center gap-1.5 font-semibold text-[#15803D]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            육하원칙, 기사체 어조, 공공언어 기준, 웹접근성 대체텍스트 모두 우수합니다.
          </p>
        ) : (
          <>
            <ul className="space-y-1.5">
              {report.issues.map((issue) => (
                <li
                  key={issue.id}
                  className={`flex items-start gap-2 rounded-lg p-2.5 ${
                    issue.severity === 'error'
                      ? 'bg-[#FEF2F2] text-[#991B1B]'
                      : issue.severity === 'warning'
                        ? 'bg-[#FFFBEB] text-[#92400E]'
                        : 'bg-[#F8FAFC] text-[#334155]'
                  }`}
                >
                  {issue.severity === 'info' ? (
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="font-bold">[{issue.location}]</span> {issue.message}
                    <p className="mt-0.5 text-[11px] opacity-85">권장: {issue.suggestion}</p>
                  </div>
                </li>
              ))}
            </ul>

            {onAutoPolishWithAi && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  disabled={isPolishing}
                  onClick={onAutoPolishWithAi}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#162C49] disabled:opacity-50"
                >
                  <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {isPolishing ? 'AI 순화 중...' : '리드문 공공언어·기사체 AI 순화'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </details>
  );
}
