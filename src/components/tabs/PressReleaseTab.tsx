import { useState } from 'react';
import {
  Check,
  Copy,
  FileDown,
  FileText,
  ImagePlus,
  Loader2,
  PackageCheck,
  Plus,
  Printer,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  buildPreviewPlainText,
  TEMPLATE_PRESET_META,
} from '../../services/export/templates/pressSectionXml';
import { sanitizePersonalMobileNumbers } from '../../services/parsers/contactPiiGuard';
import type {
  AuditedPhoto,
  HeadlineSuggestion,
  HwpxExportOptions,
  PressReleaseDraft,
  PressReleaseTemplatePreset,
  SchoolPressProfile,
} from '../../types/pressKit';

interface PressReleaseTabProps {
  profile: SchoolPressProfile;
  draft: PressReleaseDraft;
  photos: AuditedPhoto[];
  hwpxOptions: HwpxExportOptions;
  onChangeHwpxOptions: (next: HwpxExportOptions) => void;
  onChangeDraft: (next: PressReleaseDraft) => void;
  onExportHwpx: () => Promise<void>;
  onExportZip: () => Promise<void>;
  onSuggestHeadlines: () => Promise<void>;
  headlineSuggestions: HeadlineSuggestion[];
  isSuggestingHeadlines: boolean;
  onRewriteLead: (instruction: string) => Promise<void>;
  isRewritingLead: boolean;
  isExporting: boolean;
  hasPhonePiiRisk: boolean;
  onOpenSettings: () => void;
  onOpenEdufineDraft: () => void;
}

export function PressReleaseTab({
  profile,
  draft,
  photos,
  hwpxOptions,
  onChangeHwpxOptions,
  onChangeDraft,
  onExportHwpx,
  onExportZip,
  onSuggestHeadlines,
  headlineSuggestions,
  isSuggestingHeadlines,
  onRewriteLead,
  isRewritingLead,
  isExporting,
  hasPhonePiiRisk,
  onOpenSettings,
  onOpenEdufineDraft,
}: PressReleaseTabProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyPlain = async () => {
    const plain = buildPreviewPlainText(profile, draft);
    await navigator.clipboard.writeText(plain);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const updateSectionHeading = (idx: number, heading: string) => {
    const next = draft.bodySections.map((s, i) => (i === idx ? { ...s, heading } : s));
    onChangeDraft({ ...draft, bodySections: next });
  };

  const updateBullet = (secIdx: number, bulletIdx: number, value: string) => {
    const next = draft.bodySections.map((s, i) =>
      i === secIdx
        ? { ...s, bullets: s.bullets.map((b, j) => (j === bulletIdx ? value : b)) }
        : s,
    );
    onChangeDraft({ ...draft, bodySections: next });
  };

  const addBullet = (secIdx: number) => {
    const next = draft.bodySections.map((s, i) =>
      i === secIdx ? { ...s, bullets: [...s.bullets, '새로운 세부 활동 내용을 입력하세요.'] } : s,
    );
    onChangeDraft({ ...draft, bodySections: next });
  };

  const removeBullet = (secIdx: number, bulletIdx: number) => {
    const next = draft.bodySections.map((s, i) =>
      i === secIdx ? { ...s, bullets: s.bullets.filter((_, j) => j !== bulletIdx) } : s,
    );
    onChangeDraft({ ...draft, bodySections: next });
  };

  const updateQuote = (idx: number, field: 'speaker' | 'quote', value: string) => {
    const next = draft.quotes.map((q, i) =>
      i === idx
        ? {
            ...q,
            [field]: value,
            isPlaceholder: value.includes('[') && value.includes('입력란'),
          }
        : q,
    );
    onChangeDraft({ ...draft, quotes: next });
  };

  const updateCaption = (idx: number, field: 'caption' | 'altText', value: string) => {
    const next = draft.photoCaptions.map((c, i) => (i === idx ? { ...c, [field]: value } : c));
    onChangeDraft({ ...draft, photoCaptions: next });
  };

  const safePhone = sanitizePersonalMobileNumbers(profile.schoolPhone, profile.schoolPhone);
  const photoMap = new Map(photos.map((p) => [p.id, p]));
  const presetMeta = TEMPLATE_PRESET_META[hwpxOptions.templatePreset] ?? TEMPLATE_PRESET_META.standard;

  return (
    <div className="space-y-4">
      {/* HWPX Preset + Photo Embed Options + Actions Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E1D6] bg-[#FAF9F5] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <label htmlFor="hwpx-preset" className="font-bold text-[#1E3A5F]">
              교육청 양식:
            </label>
            <select
              id="hwpx-preset"
              value={hwpxOptions.templatePreset}
              onChange={(e) =>
                onChangeHwpxOptions({
                  ...hwpxOptions,
                  templatePreset: e.target.value as PressReleaseTemplatePreset,
                })
              }
              className="rounded-lg border border-[#D4CFC3] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1A1D23]"
            >
              {(Object.keys(TEMPLATE_PRESET_META) as PressReleaseTemplatePreset[]).map((key) => (
                <option key={key} value={key}>
                  {TEMPLATE_PRESET_META[key].label}
                </option>
              ))}
            </select>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#0F6E6E]/30 bg-white px-2.5 py-1.5 font-bold text-[#0F6E6E]">
            <input
              type="checkbox"
              checked={hwpxOptions.embedPhotos}
              onChange={(e) =>
                onChangeHwpxOptions({ ...hwpxOptions, embedPhotos: e.target.checked })
              }
              className="accent-[#0F6E6E]"
            />
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            안전사진 .hwpx 본문 직접 내장
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyPlain()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 py-1.5 text-xs font-bold text-[#334155] hover:bg-[#F1EFE9]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? '복사됨' : '텍스트 복사'}
          </button>
          <button
            type="button"
            onClick={onOpenEdufineDraft}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F]/40 bg-[#F3F6FA] px-3 py-1.5 text-xs font-bold text-[#1E3A5F] hover:bg-[#E4ECF7]"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            K-에듀파인 기안문
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 py-1.5 text-xs font-bold text-[#334155] hover:bg-[#F1EFE9]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            A4 인쇄
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void onExportHwpx()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#162C49] disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            보도자료 .hwpx
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void onExportZip()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F6E6E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0B5757] disabled:opacity-50"
          >
            <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
            올인원 ZIP
          </button>
        </div>
      </div>

      {/* Headline 3-Alternative AI Recommender Strip */}
      <div className="no-print mx-auto max-w-[820px] rounded-xl border border-[#CBD5E1] bg-white p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1E3A5F]">
            <Sparkles className="h-4 w-4 text-[#0F6E6E]" aria-hidden="true" />
            AI 부분 편집 도구: 언론 채택률을 높이는 헤드라인 3안 추천 &amp; 리드문 다듬기
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isSuggestingHeadlines}
              onClick={() => void onSuggestHeadlines()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#EDF2F7] px-2.5 py-1.5 text-xs font-bold text-[#1E3A5F] hover:bg-[#E2E8F0] disabled:opacity-50"
            >
              {isSuggestingHeadlines ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              헤드라인 3안 추천
            </button>
            <button
              type="button"
              disabled={isRewritingLead}
              onClick={() =>
                void onRewriteLead('육하원칙은 유지하되 20% 더 간결하고 힘 있는 언론 기사 리드문으로 다듬어줘.')
              }
              className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC3] bg-white px-2.5 py-1.5 text-xs font-bold text-[#334155] hover:bg-[#F5F3EE] disabled:opacity-50"
            >
              {isRewritingLead ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Wand2 className="h-3.5 w-3.5 text-[#0F6E6E]" aria-hidden="true" />
              )}
              리드문 20% 압축
            </button>
          </div>
        </div>

        {headlineSuggestions.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {headlineSuggestions.map((s) => (
              <button
                key={s.style}
                type="button"
                onClick={() =>
                  onChangeDraft({ ...draft, headline: s.headline, subheadline: s.subheadline })
                }
                className="rounded-lg border border-[#E2DFD5] bg-[#FAF9F5] p-2.5 text-left transition hover:border-[#1E3A5F] hover:bg-[#F3F6FA]"
              >
                <span className="inline-block rounded bg-[#1E3A5F] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {s.styleLabel}
                </span>
                <p className="mt-1.5 text-xs font-extrabold leading-snug text-[#1A1D23]">
                  {s.headline}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-[#64748B]">{s.subheadline}</p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* A4 Official Education Office Press Release Sheet */}
      <article className="press-sheet print-only-sheet mx-auto max-w-[820px] rounded-xl p-6 sm:p-10">
        <table className="w-full border-collapse border-2 border-[#1E3A5F] text-xs">
          <tbody>
            <tr>
              <th
                colSpan={4}
                className="border-b-2 border-[#1E3A5F] bg-[#E8EEF6] py-3 text-center font-serif text-lg font-black tracking-[0.2em] text-[#1E3A5F] sm:text-xl"
              >
                {presetMeta.bannerTitle}
              </th>
            </tr>
            <tr className="border-b border-[#CBD5E1]">
              <th className="w-24 border-r border-[#CBD5E1] bg-[#F1F5F9] px-3 py-2 text-center font-bold text-[#1E3A5F]">
                배포일시
              </th>
              <td className="border-r border-[#CBD5E1] px-2 py-1.5">
                <input
                  type="text"
                  aria-label="보도자료 배포일시"
                  value={draft.releaseDate}
                  onChange={(e) => onChangeDraft({ ...draft, releaseDate: e.target.value })}
                  className="w-full rounded px-1.5 py-0.5 text-xs font-medium text-[#1A1D23] hover:bg-[#F8FAFC]"
                />
              </td>
              <th className="w-20 border-r border-[#CBD5E1] bg-[#F1F5F9] px-3 py-2 text-center font-bold text-[#1E3A5F]">
                학교명
              </th>
              <td className="px-3 py-2 font-semibold text-[#1A1D23]">
                {profile.schoolName} ({profile.educationOffice})
              </td>
            </tr>
            <tr>
              <th className="border-r border-[#CBD5E1] bg-[#F1F5F9] px-3 py-2 text-center font-bold text-[#1E3A5F]">
                담당·문의
              </th>
              <td colSpan={3} className="px-3 py-2 text-[#1A1D23]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {profile.department} {profile.contactRole} (☎ {safePhone}) &nbsp;|&nbsp; 사진자료:{' '}
                    <strong>
                      {draft.photoCaptions.length > 0
                        ? `있음(${draft.photoCaptions.length}매${hwpxOptions.embedPhotos ? ', HWPX 본문 내장' : ''})`
                        : '없음'}
                    </strong>
                  </span>
                  {hasPhonePiiRisk && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="no-print inline-flex items-center gap-1 rounded bg-[#FEE2E2] px-2 py-0.5 text-[11px] font-bold text-[#B91C1C]"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      010 번호 감지됨 — 학교 대표번호로 수정
                    </button>
                  )}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        {/* Headline & Subheadline */}
        <div className="mt-7 space-y-2 border-b border-[#E2DFD5] pb-5 text-center">
          <input
            type="text"
            aria-label="보도자료 헤드라인"
            value={draft.headline}
            onChange={(e) => onChangeDraft({ ...draft, headline: e.target.value })}
            className="w-full rounded-lg px-2 py-1 text-center font-serif text-xl font-black leading-snug text-[#0F172A] hover:bg-[#FAF9F5] sm:text-2xl"
          />
          <input
            type="text"
            aria-label="보도자료 부제"
            value={draft.subheadline}
            onChange={(e) => onChangeDraft({ ...draft, subheadline: e.target.value })}
            className="w-full rounded-lg px-2 py-1 text-center text-sm font-bold text-[#475569] hover:bg-[#FAF9F5]"
          />
        </div>

        {/* Lead Paragraph */}
        <div className="mt-5">
          <label htmlFor="press-lead" className="sr-only">
            육하원칙 리드 문단
          </label>
          <textarea
            id="press-lead"
            rows={3}
            value={draft.leadParagraph}
            onChange={(e) => onChangeDraft({ ...draft, leadParagraph: e.target.value })}
            className="w-full rounded-lg border border-transparent bg-[#FAF9F5]/60 p-3 text-sm leading-7 text-[#1A1D23] hover:border-[#DDD8CC] focus:bg-white"
          />
        </div>

        {/* □ Core Sections & ○ Bullets */}
        <div className="mt-5 space-y-5">
          {draft.bodySections.map((section, secIdx) => (
            <div key={secIdx} className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#1E3A5F]" aria-hidden="true">
                  □
                </span>
                <input
                  type="text"
                  aria-label={`핵심 소제목 ${secIdx + 1}`}
                  value={section.heading}
                  onChange={(e) => updateSectionHeading(secIdx, e.target.value)}
                  className="flex-1 rounded px-1.5 py-1 text-sm font-extrabold text-[#1E3A5F] hover:bg-[#F8FAFC]"
                />
              </div>
              <div className="space-y-2 pl-4">
                {section.bullets.map((bullet, bIdx) => (
                  <div key={bIdx} className="group flex items-start gap-2">
                    <span className="mt-1.5 text-xs font-bold text-[#475569]" aria-hidden="true">
                      ○
                    </span>
                    <textarea
                      rows={2}
                      aria-label={`세부 내용 ${secIdx + 1}-${bIdx + 1}`}
                      value={bullet}
                      onChange={(e) => updateBullet(secIdx, bIdx, e.target.value)}
                      className="flex-1 rounded-lg border border-transparent px-2 py-1 text-sm leading-relaxed text-[#1F2937] hover:border-[#DDD8CC] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => removeBullet(secIdx, bIdx)}
                      aria-label="세부 항목 삭제"
                      className="no-print mt-1 rounded p-1 text-[#94A3B8] opacity-0 transition hover:bg-[#FEE2E2] hover:text-[#B91C1C] group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addBullet(secIdx)}
                  className="no-print ml-5 inline-flex items-center gap-1 text-xs font-semibold text-[#64748B] hover:text-[#1E3A5F]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  세부 내용(○) 추가
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Quotes */}
        {draft.quotes.length > 0 && (
          <div className="mt-6 space-y-2.5 rounded-xl border border-[#E5E1D6] bg-[#FAF9F5] p-4">
            <h3 className="text-sm font-extrabold text-[#1E3A5F]">□ 관계자 및 참여자 소감</h3>
            {draft.quotes.map((q, idx) => (
              <div
                key={idx}
                className={`rounded-lg border p-3 ${
                  q.isPlaceholder
                    ? 'border-[#F59E0B]/50 bg-[#FFFBEB]'
                    : 'border-[#E5E1D6] bg-white'
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <input
                    type="text"
                    aria-label={`인용 화자 ${idx + 1}`}
                    value={q.speaker}
                    onChange={(e) => updateQuote(idx, 'speaker', e.target.value)}
                    className="text-xs font-bold text-[#1E3A5F]"
                  />
                  {q.isPlaceholder && (
                    <span className="rounded bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                      허구 창작 방지 · 실제 소감을 직접 입력해주세요
                    </span>
                  )}
                </div>
                <textarea
                  rows={2}
                  aria-label={`인용 내용 ${idx + 1}`}
                  value={q.quote}
                  onChange={(e) => updateQuote(idx, 'quote', e.target.value)}
                  className="w-full rounded bg-transparent text-sm leading-relaxed text-[#334155]"
                />
              </div>
            ))}
          </div>
        )}

        {/* Closing Note */}
        <div className="mt-5">
          <textarea
            rows={2}
            aria-label="보도자료 마무리 문단"
            value={draft.closingNote}
            onChange={(e) => onChangeDraft({ ...draft, closingNote: e.target.value })}
            className="w-full rounded-lg border border-transparent px-2 py-1.5 text-sm leading-relaxed text-[#1F2937] hover:border-[#DDD8CC]"
          />
        </div>

        {/* Attached Safe Photos Caption Table */}
        {draft.photoCaptions.length > 0 && (
          <div className="mt-7 border-t border-[#E2DFD5] pt-5">
            <h3 className="mb-3 text-sm font-extrabold text-[#1E3A5F]">
              붙임 &nbsp;행사 현장 사진 자료 (초상권·개인정보 안전점검 완료
              {hwpxOptions.embedPhotos ? ' · .hwpx 본문 직접 내장' : ''})
            </h3>
            <table className="w-full border-collapse border border-[#CBD5E1] text-xs">
              <thead>
                <tr className="bg-[#F1F5F9] text-[#1E3A5F]">
                  <th className="w-24 border border-[#CBD5E1] px-2 py-2">안전사진</th>
                  <th className="w-36 border border-[#CBD5E1] px-2 py-2">파일명</th>
                  <th className="border border-[#CBD5E1] px-2 py-2 text-left">
                    사진 캡션 &amp; 웹접근성 alt
                  </th>
                </tr>
              </thead>
              <tbody>
                {draft.photoCaptions.map((item, idx) => {
                  const matched = photoMap.get(item.photoId) ?? photos[idx];
                  return (
                    <tr key={item.photoId + idx}>
                      <td className="border border-[#CBD5E1] p-2 text-center">
                        {matched ? (
                          <img
                            src={matched.safeDataUrl}
                            alt={item.altText}
                            className="mx-auto h-14 w-20 rounded object-cover"
                          />
                        ) : (
                          <span>사진 {idx + 1}</span>
                        )}
                      </td>
                      <td className="border border-[#CBD5E1] px-2 py-2 font-mono text-[11px] text-[#334155]">
                        {item.fileName}
                      </td>
                      <td className="space-y-1.5 border border-[#CBD5E1] p-2">
                        <input
                          type="text"
                          aria-label={`사진 ${idx + 1} 캡션`}
                          value={item.caption}
                          onChange={(e) => updateCaption(idx, 'caption', e.target.value)}
                          className="w-full rounded border border-[#E2E8F0] px-2 py-1 text-xs font-medium"
                        />
                        <div className="flex items-center gap-1.5">
                          <span className="shrink-0 rounded bg-[#E0F2FE] px-1.5 py-0.5 text-[10px] font-bold text-[#0369A1]">
                            alt
                          </span>
                          <input
                            type="text"
                            aria-label={`사진 ${idx + 1} 대체텍스트`}
                            value={item.altText}
                            onChange={(e) => updateCaption(idx, 'altText', e.target.value)}
                            className="w-full rounded border border-[#E2E8F0] px-2 py-1 text-[11px] text-[#475569]"
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-6 text-center text-xs font-bold tracking-widest text-[#475569]">끝.</p>
      </article>
    </div>
  );
}
