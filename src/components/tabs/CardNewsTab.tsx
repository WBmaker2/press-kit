import { useEffect, useState } from 'react';
import { Download, Images, Loader2, PackageCheck, Palette } from 'lucide-react';
import {
  CARD_NEWS_THEMES,
  renderCardNewsSlides,
  type RenderedCardSlide,
} from '../../services/image/cardNewsRenderer';
import { sanitizeFileSlug, triggerBrowserDownload } from '../../services/export/pressReleaseHwpxBuilder';
import type {
  AuditedPhoto,
  CardNewsRatio,
  CardNewsTheme,
  PressKitPackage,
  SchoolPressProfile,
} from '../../types/pressKit';

interface CardNewsTabProps {
  profile: SchoolPressProfile;
  pressKit: PressKitPackage;
  photos: AuditedPhoto[];
  onSlidesRendered?: (slides: RenderedCardSlide[]) => void;
}

export function CardNewsTab({
  profile,
  pressKit,
  photos,
  onSlidesRendered,
}: CardNewsTabProps) {
  const [theme, setTheme] = useState<CardNewsTheme>('editorial');
  const [ratio, setRatio] = useState<CardNewsRatio>('4:5');
  const [slides, setSlides] = useState<RenderedCardSlide[]>([]);
  const [isRendering, setIsRendering] = useState(false);

  useEffect(() => {
    let active = true;
    setIsRendering(true);
    void (async () => {
      try {
        const rendered = await renderCardNewsSlides(profile, pressKit, photos, theme, ratio);
        if (active) {
          setSlides(rendered);
          onSlidesRendered?.(rendered);
        }
      } finally {
        if (active) setIsRendering(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [profile, pressKit, photos, theme, ratio, onSlidesRendered]);

  const downloadSingle = (slide: RenderedCardSlide) => {
    const a = document.createElement('a');
    a.href = slide.dataUrl;
    a.download = `${sanitizeFileSlug(profile.schoolName)}_${slide.fileName}`;
    a.click();
  };

  const downloadAllCardsZip = async () => {
    if (slides.length === 0) return;
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    slides.forEach((s) => {
      const b64 = s.dataUrl.split(',')[1];
      if (b64) zip.file(s.fileName, b64, { base64: true });
    });
    const blob = await zip.generateAsync({ type: 'blob' });
    triggerBrowserDownload(blob, `${sanitizeFileSlug(profile.schoolName)}_SNS_카드뉴스_4장.zip`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E1D6] bg-[#FAF9F5] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#1E3A5F]">
            <Palette className="h-4 w-4" aria-hidden="true" />
            테마:
          </span>
          <div className="inline-flex rounded-lg border border-[#D4CFC3] bg-white p-0.5">
            {CARD_NEWS_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                className={`rounded-md px-2.5 py-1 font-bold transition ${
                  theme === t.id ? 'bg-[#1E3A5F] text-white' : 'text-[#475569] hover:text-[#1A1D23]'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-[#D4CFC3] bg-white p-0.5">
            {(['4:5', '1:1'] as CardNewsRatio[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRatio(r)}
                className={`rounded-md px-2.5 py-1 font-bold ${
                  ratio === r ? 'bg-[#0F6E6E] text-white' : 'text-[#475569]'
                }`}
              >
                {r === '4:5' ? '인스타 4:5' : '정사각 1:1'}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={isRendering || slides.length === 0}
          onClick={() => void downloadAllCardsZip()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F6E6E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0B5757] disabled:opacity-50"
        >
          <PackageCheck className="h-4 w-4" aria-hidden="true" />
          카드뉴스 4장 일괄 ZIP 다운로드
        </button>
      </div>

      <p className="flex items-center gap-1.5 text-xs text-[#525B69]">
        <Images className="h-4 w-4 text-[#0F6E6E]" aria-hidden="true" />
        추가 AI 비용 없이 브라우저 로컬 Canvas에서 모자이크 처리 완료된 안전사진으로 즉시 렌더링됩니다.
      </p>

      {isRendering ? (
        <div className="press-sheet flex items-center justify-center gap-2 rounded-2xl py-20 text-sm font-bold text-[#1E3A5F]">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          카드뉴스 4장 렌더링 중...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {slides.map((slide) => (
            <div key={slide.index} className="press-sheet overflow-hidden rounded-2xl">
              <div className="bg-[#0F172A]/5 p-3">
                <img
                  src={slide.dataUrl}
                  alt={`카드뉴스 ${slide.index}번 슬라이드: ${slide.label}`}
                  className="w-full rounded-lg border border-[#DDD8CC] shadow-sm"
                />
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                <span className="font-bold text-[#1A1D23]">
                  #{slide.index} {slide.label}
                </span>
                <button
                  type="button"
                  onClick={() => downloadSingle(slide)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC3] bg-white px-2.5 py-1 font-bold text-[#1E3A5F] hover:bg-[#F3F6FA]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  PNG
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
