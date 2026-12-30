import { useState } from 'react';
import { Award, Check, Copy, FileDown, Plus, Trash2 } from 'lucide-react';
import type { CaseStudyDraft, SchoolPressProfile } from '../../types/pressKit';

interface CaseStudyTabProps {
  profile: SchoolPressProfile;
  caseStudy: CaseStudyDraft;
  onChangeCaseStudy: (next: CaseStudyDraft) => void;
  onExportCaseStudyHwpx: () => Promise<void>;
  isExporting: boolean;
}

export function CaseStudyTab({
  profile,
  caseStudy,
  onChangeCaseStudy,
  onExportCaseStudyHwpx,
  isExporting,
}: CaseStudyTabProps) {
  const [copied, setCopied] = useState(false);

  const totalChars =
    caseStudy.title.length +
    caseStudy.subtitle.length +
    caseStudy.background.length +
    caseStudy.processSteps.reduce((acc, s) => acc + s.phase.length + s.description.length, 0) +
    caseStudy.studentGrowth.length +
    caseStudy.outcomesAndSuggestions.length;

  const copyAll = async () => {
    const text = [
      `[${profile.educationOffice} 학교 특색교육 우수사례 원고]`,
      caseStudy.title,
      `- ${caseStudy.subtitle} -`,
      '',
      '1. 추진 배경 및 교육적 필요성',
      caseStudy.background,
      '',
      '2. 단계별 운영 과정 및 실천 내용',
      ...caseStudy.processSteps.map((s, i) => `□ ${i + 1}단계: ${s.phase}\n○ ${s.description}`),
      '',
      '3. 학생 배움과 성장 변화',
      caseStudy.studentGrowth,
      '',
      '4. 운영 성과 및 향후 확산 제언',
      caseStudy.outcomesAndSuggestions,
    ].join('\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const updateStep = (idx: number, field: 'phase' | 'description', val: string) => {
    const next = caseStudy.processSteps.map((s, i) => (i === idx ? { ...s, [field]: val } : s));
    onChangeCaseStudy({ ...caseStudy, processSteps: next });
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#E5E1D6] bg-[#FAF9F5] px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-[#475569]">
          <Award className="h-4 w-4 text-[#0F6E6E]" aria-hidden="true" />
          <span>
            교육청 우수사례 공모전·장학자료집·학교소식지 기고용 심층 원고 (현재{' '}
            <strong>{totalChars.toLocaleString()}자</strong>)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void copyAll()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 py-1.5 text-xs font-bold text-[#334155] hover:bg-[#F1EFE9]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? '원고 복사됨' : '전문 텍스트 복사'}
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void onExportCaseStudyHwpx()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#162C49] disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            우수사례 원고 .hwpx
          </button>
        </div>
      </div>

      <article className="press-sheet mx-auto max-w-[820px] space-y-6 rounded-xl p-6 sm:p-10">
        <header className="border-b-2 border-[#1E3A5F] pb-5 text-center">
          <p className="text-xs font-bold tracking-wider text-[#0F6E6E]">
            {profile.educationOffice} · {profile.schoolName} 특색교육 우수사례
          </p>
          <input
            type="text"
            aria-label="우수사례 제목"
            value={caseStudy.title}
            onChange={(e) => onChangeCaseStudy({ ...caseStudy, title: e.target.value })}
            className="mt-2 w-full rounded px-2 py-1 text-center font-serif text-xl font-black text-[#0F172A] hover:bg-[#FAF9F5] sm:text-2xl"
          />
          <input
            type="text"
            aria-label="우수사례 부제"
            value={caseStudy.subtitle}
            onChange={(e) => onChangeCaseStudy({ ...caseStudy, subtitle: e.target.value })}
            className="mt-1 w-full rounded px-2 py-1 text-center text-sm font-semibold text-[#525B69] hover:bg-[#FAF9F5]"
          />
        </header>

        <section className="space-y-2">
          <h3 className="text-sm font-extrabold text-[#1E3A5F]">1. 추진 배경 및 교육적 필요성</h3>
          <textarea
            rows={4}
            aria-label="추진 배경"
            value={caseStudy.background}
            onChange={(e) => onChangeCaseStudy({ ...caseStudy, background: e.target.value })}
            className="w-full rounded-lg border border-[#E5E1D6] bg-[#FAF9F5]/60 p-3 text-sm leading-7 focus:bg-white"
          />
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#1E3A5F]">2. 단계별 운영 과정 및 실천 내용</h3>
            <button
              type="button"
              onClick={() =>
                onChangeCaseStudy({
                  ...caseStudy,
                  processSteps: [
                    ...caseStudy.processSteps,
                    { phase: '추가 단계', description: '구체적인 운영 내용을 입력하세요.' },
                  ],
                })
              }
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0F6E6E] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              단계 추가
            </button>
          </div>
          {caseStudy.processSteps.map((step, idx) => (
            <div key={idx} className="rounded-xl border border-[#E5E1D6] bg-white p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <input
                  type="text"
                  aria-label={`${idx + 1}단계 제목`}
                  value={step.phase}
                  onChange={(e) => updateStep(idx, 'phase', e.target.value)}
                  className="flex-1 rounded px-1.5 py-0.5 text-sm font-bold text-[#1E3A5F] hover:bg-[#F8FAFC]"
                />
                {caseStudy.processSteps.length > 1 && (
                  <button
                    type="button"
                    aria-label={`${idx + 1}단계 삭제`}
                    onClick={() =>
                      onChangeCaseStudy({
                        ...caseStudy,
                        processSteps: caseStudy.processSteps.filter((_, i) => i !== idx),
                      })
                    }
                    className="rounded p-1 text-[#94A3B8] hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                aria-label={`${idx + 1}단계 설명`}
                value={step.description}
                onChange={(e) => updateStep(idx, 'description', e.target.value)}
                className="w-full rounded border border-transparent bg-[#FAF9F5] p-2.5 text-sm leading-relaxed focus:border-[#CBD5E1] focus:bg-white"
              />
            </div>
          ))}
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-extrabold text-[#1E3A5F]">3. 학생 배움과 성장 변화</h3>
          <textarea
            rows={4}
            aria-label="학생 배움과 성장 변화"
            value={caseStudy.studentGrowth}
            onChange={(e) => onChangeCaseStudy({ ...caseStudy, studentGrowth: e.target.value })}
            className="w-full rounded-lg border border-[#E5E1D6] bg-[#FAF9F5]/60 p-3 text-sm leading-7 focus:bg-white"
          />
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-extrabold text-[#1E3A5F]">4. 운영 성과 및 향후 확산 제언</h3>
          <textarea
            rows={4}
            aria-label="운영 성과 및 제언"
            value={caseStudy.outcomesAndSuggestions}
            onChange={(e) =>
              onChangeCaseStudy({ ...caseStudy, outcomesAndSuggestions: e.target.value })
            }
            className="w-full rounded-lg border border-[#E5E1D6] bg-[#FAF9F5]/60 p-3 text-sm leading-7 focus:bg-white"
          />
        </section>
      </article>
    </div>
  );
}
