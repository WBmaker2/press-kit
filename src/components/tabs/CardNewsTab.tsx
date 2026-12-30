import { useEffect, useState } from 'react';
import {
  Download,
  Edit3,
  FileImage,
  Images,
  Loader2,
  PackageCheck,
  Palette,
  RotateCcw,
} from 'lucide-react';
import {
  CARD_NEWS_THEMES,
  renderCardNewsSlides,
  type RenderedCardSlide,
} from '../../services/image/cardNewsRenderer';
import {
  sanitizeFileSlug,
  triggerBrowserDownload,
} from '../../services/export/pressReleaseHwpxBuilder';
import type {
  AuditedPhoto,
  CardNewsRatio,
  CardNewsTheme,
  CardSlideOverride,
  PressKitPackage,
  SchoolPressProfile,
} from '../../types/pressKit';

interface CardNewsTabProps {
  profile: SchoolPressProfile;
  pressKit: PressKitPackage;
  photos: AuditedPhoto[];
  onSlidesRendered?: (slides: RenderedCardSlide[]) => void;
  onExportA4Poster: () => Promise<void>;
  isExporting: boolean;
}

export function CardNewsTab({
  profile,
  pressKit,
  photos,
  onSlidesRendered,
  onExportA4Poster,
  isExporting,
}: CardNewsTabProps) {
  const [theme, setTheme] = useState<CardNewsTheme>(
    profile.brandColor ? 'custom-brand' : 'editorial',
  );
  const [ratio, setRatio] = useState<CardNewsRatio>('4:5');
  const [overrides, setOverrides] = useState<Record<number, CardSlideOverride>>({});
  const [editingSlideIdx, setEditingSlideIdx] = useState<number | null>(null);
  const [slides, setSlides] = useState<RenderedCardSlide[]>([]);
  const [isRendering, setIsRendering] = useState(false);

  useEffect(() => {
    let active = true;
    setIsRendering(true);
    void (async () => {
      try {
        const rendered = await renderCardNewsSlides(
          profile,
          pressKit,
          photos,
          theme,
          ratio,
          overrides,
        );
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
  }, [profile, pressKit, photos, theme, ratio, overrides, onSlidesRendered]);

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

  const updateSlideOverride = (slideIdx: number, patch: Partial<CardSlideOverride>) => {
    setOverrides((prev) => ({
      ...prev,
      [slideIdx]: { ...(prev[slideIdx] ?? {}), ...patch },
    }));
  };

  const activeEditSlide = slides.find((s) => s.index === editingSlideIdx) ?? null;

  return (
    <div className="space-y-4">
      {/* Controls & Export Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E1D6] bg-[#FAF9F5] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#1E3A5F]">
            <Palette className="h-4 w-4" aria-hidden="true" />
            테마:
          </span>
          <div className="inline-flex flex-wrap rounded-lg border border-[#D4CFC3] bg-white p-0.5">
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void onExportA4Poster()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F] bg-white px-3 py-2 text-xs font-bold text-[#1E3A5F] hover:bg-[#F3F6FA] disabled:opacity-50"
          >
            <FileImage className="h-4 w-4" aria-hidden="true" />
            교내 게시용 A4 포스터 PNG
          </button>
          <button
            type="button"
            disabled={isRendering || slides.length === 0}
            onClick={() => void downloadAllCardsZip()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F6E6E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0B5757] disabled:opacity-50"
          >
            <PackageCheck className="h-4 w-4" aria-hidden="true" />
            카드뉴스 4장 ZIP
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B69]">
        <p className="flex items-center gap-1.5">
          <Images className="h-4 w-4 text-[#0F6E6E]" aria-hidden="true" />
          학교 교표·브랜드 컬러가 자동 반영되며, 각 슬라이드의 [문구·사진 편집]으로 직접 커스터마이징할 수 있습니다.
        </p>
        {Object.keys(overrides).length > 0 && (
          <button
            type="button"
            onClick={() => {
              setOverrides({});
              setEditingSlideIdx(null);
            }}
            className="inline-flex items-center gap-1 font-bold text-[#1E3A5F] underline"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            커스텀 편집 초기화
          </button>
        )}
      </div>

      {/* Inline Slide Customizer Drawer */}
      {activeEditSlide && (
        <div className="press-sheet space-y-3 rounded-2xl border-2 border-[#1E3A5F]/30 p-4 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[#1E3A5F]">
              슬라이드 #{activeEditSlide.index} ({activeEditSlide.label}) 문구·사진 커스텀 편집
            </h3>
            <button
              type="button"
              onClick={() => setEditingSlideIdx(null)}
              className="font-bold text-[#64748B] hover:text-[#1A1D23]"
            >
              편집 닫기
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="space-y-2 md:col-span-5">
              <label htmlFor="card-edit-title" className="block font-bold text-[#334155]">
                {activeEditSlide.index === 4 ? '화자 표기' : '카드 제목'}
              </label>
              <input
                id="card-edit-title"
                type="text"
                value={overrides[activeEditSlide.index]?.title ?? activeEditSlide.defaultTitle}
                onChange={(e) =>
                  updateSlideOverride(activeEditSlide.index, { title: e.target.value })
                }
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
              />
              {activeEditSlide.index <= 3 && photos.length > 0 && (
                <div>
                  <label htmlFor="card-edit-photo" className="mb-1 block font-bold text-[#334155]">
                    사용할 안전사진 선택
                  </label>
                  <select
                    id="card-edit-photo"
                    value={
                      overrides[activeEditSlide.index]?.photoIndex ??
                      activeEditSlide.defaultPhotoIndex
                    }
                    onChange={(e) =>
                      updateSlideOverride(activeEditSlide.index, {
                        photoIndex: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs"
                  >
                    {photos.map((p, idx) => (
                      <option key={p.id} value={idx}>
                        사진 #{idx + 1} — {p.fileName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="md:col-span-7">
              <label htmlFor="card-edit-body" className="mb-1 block font-bold text-[#334155]">
                카드 본문 / 인용 문구
              </label>
              <textarea
                id="card-edit-body"
                rows={4}
                value={overrides[activeEditSlide.index]?.body ?? activeEditSlide.defaultBody}
                onChange={(e) =>
                  updateSlideOverride(activeEditSlide.index, { body: e.target.value })
                }
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs leading-relaxed"
              />
            </div>
          </div>
        </div>
      )}

      {isRendering && slides.length === 0 ? (
        <div className="press-sheet flex items-center justify-center gap-2 rounded-2xl py-20 text-sm font-bold text-[#1E3A5F]">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          카드뉴스 4장 렌더링 중...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {slides.map((slide) => (
            <div
              key={slide.index}
              className={`press-sheet overflow-hidden rounded-2xl transition ${
                editingSlideIdx === slide.index ? 'ring-2 ring-[#1E3A5F]' : ''
              }`}
            >
              <div className="bg-[#0F172A]/5 p-3">
                <img
                  src={slide.dataUrl}
                  alt={`카드뉴스 ${slide.index}번 슬라이드: ${slide.label}`}
                  className="w-full rounded-lg border border-[#DDD8CC] shadow-sm"
                />
              </div>
              <div className="flex items-center justify-between gap-1 px-3 py-2.5 text-xs">
                <span className="truncate font-bold text-[#1A1D23]">
                  #{slide.index} {slide.label}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingSlideIdx((curr) => (curr === slide.index ? null : slide.index))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC3] bg-white px-2 py-1 text-[11px] font-bold text-[#334155] hover:bg-[#F5F3EE]"
                  >
                    <Edit3 className="h-3 w-3" aria-hidden="true" />
                    편집
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSingle(slide)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC3] bg-white px-2 py-1 text-[11px] font-bold text-[#1E3A5F] hover:bg-[#F3F6FA]"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    PNG
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
