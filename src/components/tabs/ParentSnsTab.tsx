import { useState } from 'react';
import { Bell, Check, Copy, Globe2, Hash, Loader2, Share2, Wand2 } from 'lucide-react';
import { NOTICE_LANGUAGE_OPTIONS } from '../../services/gemini/noticeTranslator';
import type {
  AuditedPhoto,
  NoticeLanguageCode,
  ParentSnsDraft,
  SchoolPressProfile,
} from '../../types/pressKit';

interface ParentSnsTabProps {
  profile: SchoolPressProfile;
  parentSns: ParentSnsDraft;
  photos: AuditedPhoto[];
  onChangeParentSns: (next: ParentSnsDraft) => void;
  onTranslateNotice: (languages: NoticeLanguageCode[]) => Promise<void>;
  onRewriteNotice: (instruction: string) => Promise<void>;
  isTranslating: boolean;
  isRewriting: boolean;
}

export function ParentSnsTab({
  profile,
  parentSns,
  photos,
  onChangeParentSns,
  onTranslateNotice,
  onRewriteNotice,
  isTranslating,
  isRewriting,
}: ParentSnsTabProps) {
  const [copiedTarget, setCopiedTarget] = useState<'hiclass' | 'hiclass-multi' | 'sns' | null>(
    null,
  );
  const [selectedLangs, setSelectedLangs] = useState<NoticeLanguageCode[]>(['en', 'vi', 'zh']);

  const toggleLang = (code: NoticeLanguageCode) => {
    setSelectedLangs((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const copyHiclass = async (includeTranslations = false) => {
    let text = `${parentSns.hiclassTitle}\n\n${parentSns.hiclassBody}`;
    if (includeTranslations && parentSns.translations?.length) {
      text +=
        '\n\n────────────────────────\n[다문화 가정 안내 / Multilingual Notice]\n' +
        parentSns.translations
          .map((t) => `\n■ ${t.languageLabel}\n${t.title}\n${t.body}`)
          .join('\n');
    }
    await navigator.clipboard.writeText(text);
    setCopiedTarget(includeTranslations ? 'hiclass-multi' : 'hiclass');
    window.setTimeout(() => setCopiedTarget(null), 2000);
  };

  const copySns = async () => {
    const tags = parentSns.hashtags
      .map((h) => (h.startsWith('#') ? h : `#${h}`))
      .join(' ');
    await navigator.clipboard.writeText(`${parentSns.snsCaption}\n\n${tags}`);
    setCopiedTarget('sns');
    window.setTimeout(() => setCopiedTarget(null), 2000);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: HiClass / e-Alimi Parent Notice + Multicultural Translation (7 cols) */}
      <div className="space-y-5 lg:col-span-7">
        <div className="press-sheet flex flex-col rounded-2xl p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE6DC] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1E3A5F] text-white">
                <Bell className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[#1A1D23]">
                  하이클래스 · e알리미 학부모 알림장
                </h3>
                <p className="text-xs text-[#64748B]">
                  정중하고 따뜻한 가정통신문·알림장 어조 ({parentSns.hiclassBody.length}자)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={isRewriting}
                onClick={() =>
                  void onRewriteNotice(
                    '학부모가 모바일에서 한눈에 읽을 수 있도록 20% 더 간결하고 따뜻한 어조로 다듬어줘.',
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC3] bg-white px-2.5 py-2 text-xs font-bold text-[#334155] hover:bg-[#F5F3EE] disabled:opacity-50"
              >
                {isRewriting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5 text-[#0F6E6E]" aria-hidden="true" />
                )}
                20% 간결하게
              </button>
              <button
                type="button"
                onClick={() => void copyHiclass(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#162C49]"
              >
                {copiedTarget === 'hiclass' ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedTarget === 'hiclass' ? '알림장 복사됨!' : '알림장 복사'}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="hiclass-title" className="mb-1 block text-xs font-bold text-[#334155]">
                알림장 제목
              </label>
              <input
                id="hiclass-title"
                type="text"
                value={parentSns.hiclassTitle}
                onChange={(e) =>
                  onChangeParentSns({ ...parentSns, hiclassTitle: e.target.value })
                }
                className="w-full rounded-lg border border-[#D4CFC3] bg-white px-3.5 py-2.5 text-sm font-bold text-[#1A1D23]"
              />
            </div>

            <div>
              <label htmlFor="hiclass-body" className="mb-1 block text-xs font-bold text-[#334155]">
                학부모 안내 본문
              </label>
              <textarea
                id="hiclass-body"
                rows={9}
                value={parentSns.hiclassBody}
                onChange={(e) => onChangeParentSns({ ...parentSns, hiclassBody: e.target.value })}
                className="w-full rounded-xl border border-[#D4CFC3] bg-[#FAF9F5] p-4 text-sm leading-7 text-[#1F2937] focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* Multicultural Family Multilingual Notice Box */}
        <div className="press-sheet rounded-2xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-[#0F6E6E]" aria-hidden="true" />
              <h4 className="text-sm font-extrabold text-[#1A1D23]">
                다문화 가정 다국어 알림장 자동 병기
              </h4>
            </div>
            {parentSns.translations && parentSns.translations.length > 0 && (
              <button
                type="button"
                onClick={() => void copyHiclass(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F6E6E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0B5757]"
              >
                {copiedTarget === 'hiclass-multi' ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedTarget === 'hiclass-multi' ? '통합본 복사됨!' : '한국어+다국어 통합 복사'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAF9F5] p-3">
            <div className="flex flex-wrap items-center gap-2">
              {NOTICE_LANGUAGE_OPTIONS.map((lang) => (
                <label
                  key={lang.code}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DDD8CC] bg-white px-2.5 py-1 text-xs font-semibold text-[#334155]"
                >
                  <input
                    type="checkbox"
                    checked={selectedLangs.includes(lang.code)}
                    onChange={() => toggleLang(lang.code)}
                    className="accent-[#0F6E6E]"
                  />
                  <span>{lang.label}</span>
                </label>
              ))}
            </div>
            <button
              type="button"
              disabled={isTranslating || selectedLangs.length === 0}
              onClick={() => void onTranslateNotice(selectedLangs)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#162C49] disabled:opacity-50"
            >
              {isTranslating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {isTranslating ? '번역 중...' : 'AI 다국어 번역 생성'}
            </button>
          </div>

          {parentSns.translations && parentSns.translations.length > 0 && (
            <div className="mt-3 space-y-2.5">
              {parentSns.translations.map((tr) => (
                <div
                  key={tr.lang}
                  className="rounded-xl border border-[#E5E1D6] bg-white p-3.5 text-xs"
                >
                  <div className="mb-1 font-bold text-[#0F6E6E]">{tr.languageLabel}</div>
                  <p className="font-bold text-[#1A1D23]">{tr.title}</p>
                  <p className="mt-1 whitespace-pre-line leading-relaxed text-[#475569]">
                    {tr.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: School Official SNS Card Preview (5 cols) */}
      <div className="press-sheet flex flex-col rounded-2xl p-6 lg:col-span-5">
        <div className="mb-4 flex items-center justify-between border-b border-[#EAE6DC] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F6E6E] text-white">
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#1A1D23]">학교 공식 SNS 홍보 문구</h3>
              <p className="text-xs text-[#64748B]">인스타그램 · 블로그 · 교육청 소식지용</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void copySns()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F6E6E] px-3 py-2 text-xs font-bold text-white hover:bg-[#0B5757]"
          >
            {copiedTarget === 'sns' ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copiedTarget === 'sns' ? 'SNS 복사됨!' : '캡션+태그 복사'}
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#E5E1D6] bg-white">
          <div className="flex items-center gap-2 border-b border-[#F1F5F9] px-3.5 py-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1E3A5F] text-[11px] font-bold text-white">
              {profile.schoolName.slice(0, 1)}
            </div>
            <div className="text-xs">
              <p className="font-bold text-[#1A1D23]">{profile.schoolName} 공식 홍보</p>
              <p className="text-[10px] text-[#64748B]">{profile.educationOffice}</p>
            </div>
          </div>

          {photos[0] && (
            <img
              src={photos[0].safeDataUrl}
              alt={photos[0].altText || '대표 안전점검 사진'}
              className="aspect-[16/10] w-full bg-[#0F172A] object-cover"
            />
          )}

          <div className="space-y-3 p-4">
            <textarea
              rows={5}
              aria-label="SNS 홍보 캡션"
              value={parentSns.snsCaption}
              onChange={(e) => onChangeParentSns({ ...parentSns, snsCaption: e.target.value })}
              className="w-full rounded-lg border border-transparent bg-[#FAF9F5] p-2.5 text-sm leading-relaxed text-[#1F2937] focus:border-[#CBD5E1] focus:bg-white"
            />

            <div>
              <label
                htmlFor="sns-hashtags"
                className="mb-1 flex items-center gap-1 text-[11px] font-bold text-[#475569]"
              >
                <Hash className="h-3 w-3" aria-hidden="true" />
                해시태그 (공백으로 구분 편집)
              </label>
              <input
                id="sns-hashtags"
                type="text"
                value={parentSns.hashtags
                  .map((h) => (h.startsWith('#') ? h : `#${h}`))
                  .join(' ')}
                onChange={(e) =>
                  onChangeParentSns({
                    ...parentSns,
                    hashtags: e.target.value
                      .split(/\s+/)
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full rounded-lg border border-[#D4CFC3] bg-white px-3 py-2 text-xs font-semibold text-[#1E3A5F]"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
