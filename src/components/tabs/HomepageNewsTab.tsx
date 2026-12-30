import { useState } from 'react';
import { Accessibility, Check, Code2, Copy, Globe } from 'lucide-react';
import { buildHomepageNewsHtml } from '../../services/export/pressReleaseHwpxBuilder';
import type {
  AuditedPhoto,
  HomepagePhotoNewsDraft,
  SchoolPressProfile,
} from '../../types/pressKit';

interface HomepageNewsTabProps {
  profile: SchoolPressProfile;
  news: HomepagePhotoNewsDraft;
  photos: AuditedPhoto[];
  onChangeNews: (next: HomepagePhotoNewsDraft) => void;
}

export function HomepageNewsTab({
  profile,
  news,
  photos,
  onChangeNews,
}: HomepageNewsTabProps) {
  const [copiedType, setCopiedType] = useState<'html' | 'text' | null>(null);
  const [showHtmlPreview, setShowHtmlPreview] = useState(false);

  const htmlCode = buildHomepageNewsHtml(news, photos);
  const photoMap = new Map(photos.map((p) => [p.id, p]));

  const copyHtml = async () => {
    await navigator.clipboard.writeText(htmlCode);
    setCopiedType('html');
    window.setTimeout(() => setCopiedType(null), 2000);
  };

  const copyPlainText = async () => {
    const plain = [
      news.title,
      '',
      ...news.bodyParagraphs,
      '',
      ...news.photoBlocks.map(
        (b, idx) => `[사진 ${idx + 1}] ${b.caption}\n(웹접근성 alt: ${b.altText})`,
      ),
      '',
      news.tags.map((t) => `#${t.replace(/^#/, '')}`).join(' '),
    ].join('\n');
    await navigator.clipboard.writeText(plain);
    setCopiedType('text');
    window.setTimeout(() => setCopiedType(null), 2000);
  };

  const updateParagraph = (idx: number, val: string) => {
    const next = news.bodyParagraphs.map((p, i) => (i === idx ? val : p));
    onChangeNews({ ...news, bodyParagraphs: next });
  };

  const updatePhotoBlock = (idx: number, field: 'caption' | 'altText', val: string) => {
    const next = news.photoBlocks.map((b, i) => (i === idx ? { ...b, [field]: val } : b));
    onChangeNews({ ...news, photoBlocks: next });
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#E5E1D6] bg-[#FAF9F5] px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-[#475569]">
          <Accessibility className="h-4 w-4 text-[#0F6E6E]" aria-hidden="true" />
          <span>
            공공기관 웹접근성 표준 <code className="rounded bg-white px-1 py-0.5">&lt;img alt="..."&gt;</code> ·{' '}
            <code className="rounded bg-white px-1 py-0.5">&lt;figure&gt;</code> 태그가 자동 적용됩니다.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHtmlPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 py-1.5 text-xs font-bold text-[#334155] hover:bg-[#F1EFE9]"
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            {showHtmlPreview ? '미리보기로 돌아가기' : 'HTML 소스 보기'}
          </button>
          <button
            type="button"
            onClick={() => void copyPlainText()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 py-1.5 text-xs font-bold text-[#334155] hover:bg-[#F1EFE9]"
          >
            {copiedType === 'text' ? (
              <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copiedType === 'text' ? '복사 완료' : '본문 텍스트 복사'}
          </button>
          <button
            type="button"
            onClick={() => void copyHtml()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F6E6E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0B5757]"
          >
            {copiedType === 'html' ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copiedType === 'html' ? 'HTML 복사됨!' : '웹접근성 HTML 복사'}
          </button>
        </div>
      </div>

      {showHtmlPreview ? (
        <div className="press-sheet overflow-hidden rounded-2xl">
          <div className="border-b border-[#E5E1D6] bg-[#1E293B] px-4 py-2.5 text-xs font-bold text-white">
            학교 홈페이지 게시판 HTML 에디터 붙여넣기용 소스
          </div>
          <pre className="max-h-[560px] overflow-auto bg-[#0F172A] p-5 font-mono text-xs leading-6 text-[#E2E8F0]">
            <code>{htmlCode}</code>
          </pre>
        </div>
      ) : (
        <article className="press-sheet mx-auto max-w-[820px] overflow-hidden rounded-2xl">
          {/* Mock School Homepage Board Header */}
          <div className="flex items-center justify-between border-b border-[#E5E1D6] bg-[#F8FAFC] px-6 py-3 text-xs text-[#64748B]">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#1E3A5F]">
              <Globe className="h-4 w-4" aria-hidden="true" />
              {profile.schoolName} 홈페이지 &gt; 학교소식 &gt; 포토뉴스
            </span>
            <span>작성부서: {profile.department}</span>
          </div>

          <div className="space-y-5 p-6 sm:p-8">
            <div className="border-b border-[#EAE6DC] pb-4">
              <input
                type="text"
                aria-label="포토뉴스 제목"
                value={news.title}
                onChange={(e) => onChangeNews({ ...news, title: e.target.value })}
                className="w-full rounded-lg px-1 py-1 text-xl font-extrabold text-[#1A1D23] hover:bg-[#FAF9F5]"
              />
              <input
                type="text"
                aria-label="포토뉴스 한 줄 요약"
                value={news.summary}
                onChange={(e) => onChangeNews({ ...news, summary: e.target.value })}
                className="mt-1.5 w-full rounded-lg px-1 py-1 text-xs font-medium text-[#525B69] hover:bg-[#FAF9F5]"
              />
            </div>

            {/* Body Paragraphs */}
            <div className="space-y-3">
              {news.bodyParagraphs.map((para, idx) => (
                <textarea
                  key={idx}
                  rows={3}
                  aria-label={`포토뉴스 문단 ${idx + 1}`}
                  value={para}
                  onChange={(e) => updateParagraph(idx, e.target.value)}
                  className="w-full rounded-lg border border-transparent px-2 py-1.5 text-sm leading-7 text-[#1F2937] hover:border-[#DDD8CC] focus:bg-white"
                />
              ))}
            </div>

            {/* Accessible Photo Figures */}
            {news.photoBlocks.length > 0 && (
              <div className="space-y-6 pt-2">
                {news.photoBlocks.map((block, idx) => {
                  const matched = photoMap.get(block.photoId) ?? photos[idx];
                  return (
                    <figure
                      key={block.photoId + idx}
                      className="overflow-hidden rounded-xl border border-[#E5E1D6] bg-[#FAF9F5]"
                    >
                      {matched && (
                        <img
                          src={matched.safeDataUrl}
                          alt={block.altText}
                          className="max-h-[380px] w-full bg-[#0F172A] object-contain"
                        />
                      )}
                      <figcaption className="space-y-2 p-4">
                        <div className="flex items-center gap-2">
                          <span className="shrink-0 text-xs font-bold text-[#1E3A5F]">▲ 캡션</span>
                          <input
                            type="text"
                            aria-label={`포토뉴스 사진 ${idx + 1} 캡션`}
                            value={block.caption}
                            onChange={(e) => updatePhotoBlock(idx, 'caption', e.target.value)}
                            className="flex-1 rounded border border-[#DDD8CC] bg-white px-2.5 py-1 text-xs font-medium"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="shrink-0 rounded bg-[#0F6E6E] px-2 py-0.5 text-[10px] font-bold text-white">
                            alt 대체텍스트
                          </span>
                          <input
                            type="text"
                            aria-label={`포토뉴스 사진 ${idx + 1} 웹접근성 alt`}
                            value={block.altText}
                            onChange={(e) => updatePhotoBlock(idx, 'altText', e.target.value)}
                            className="flex-1 rounded border border-[#DDD8CC] bg-white px-2.5 py-1 text-xs text-[#334155]"
                          />
                        </div>
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            )}

            {/* Tags */}
            {news.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 border-t border-[#EAE6DC] pt-4">
                {news.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="rounded-full bg-[#EDF2F7] px-3 py-1 text-xs font-bold text-[#1E3A5F]"
                  >
                    #{tag.replace(/^#/, '')}
                  </span>
                ))}
              </div>
            )}
          </div>
        </article>
      )}
    </div>
  );
}
