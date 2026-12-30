import type {
  AuditedPhoto,
  CardNewsRatio,
  CardNewsTheme,
  CardSlideOverride,
  PressKitPackage,
  SchoolPressProfile,
} from '../../types/pressKit';
import { loadImageElement } from './photoMosaicEditor';

export interface RenderedCardSlide {
  index: number;
  label: string;
  fileName: string;
  defaultTitle: string;
  defaultBody: string;
  defaultPhotoIndex: number;
  dataUrl: string;
}

interface ThemePalette {
  name: string;
  bg: string;
  surface: string;
  primary: string;
  accent: string;
  text: string;
  muted: string;
  badgeBg: string;
  badgeText: string;
}

const BASE_THEME_PALETTES: Record<Exclude<CardNewsTheme, 'custom-brand'>, ThemePalette> = {
  editorial: {
    name: '에디토리얼 페이퍼',
    bg: '#F6F5F0',
    surface: '#FFFFFF',
    primary: '#1E3A5F',
    accent: '#0F6E6E',
    text: '#1A1D23',
    muted: '#525B69',
    badgeBg: '#E8EEF6',
    badgeText: '#1E3A5F',
  },
  'eco-green': {
    name: '생태·탄소중립 그린',
    bg: '#F0FDF4',
    surface: '#FFFFFF',
    primary: '#14532D',
    accent: '#15803D',
    text: '#14261C',
    muted: '#3F624D',
    badgeBg: '#DCFCE7',
    badgeText: '#166534',
  },
  'school-navy': {
    name: '스쿨 네이비',
    bg: '#0F172A',
    surface: '#1E293B',
    primary: '#38BDF8',
    accent: '#2DD4BF',
    text: '#F8FAFC',
    muted: '#CBD5E1',
    badgeBg: '#1E3A5F',
    badgeText: '#E0F2FE',
  },
};

export const CARD_NEWS_THEMES: Array<{ id: CardNewsTheme; name: string }> = [
  { id: 'editorial', name: '에디토리얼' },
  { id: 'eco-green', name: '생태 그린' },
  { id: 'school-navy', name: '스쿨 네이비' },
  { id: 'custom-brand', name: '우리학교 브랜드' },
];

function buildThemePalette(theme: CardNewsTheme, brandColor?: string): ThemePalette {
  if (theme !== 'custom-brand') return BASE_THEME_PALETTES[theme];
  const primary = /^#[0-9A-Fa-f]{6}$/.test(brandColor ?? '') ? brandColor! : '#1E3A5F';
  return {
    name: '우리학교 브랜드',
    bg: '#FAF9F6',
    surface: '#FFFFFF',
    primary,
    accent: primary,
    text: '#1A1D23',
    muted: '#4B5563',
    badgeBg: `${primary}1A`,
    badgeText: primary,
  };
}

function wrapKoreanLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const lines: string[] = [];
  let current = '';

  for (const ch of clean) {
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      lines.push(current.trim());
      current = ch === ' ' ? '' : ch;
      if (lines.length >= maxLines) break;
    } else {
      current = next;
    }
  }
  if (current.trim() && lines.length < maxLines) {
    lines.push(current.trim());
  }
  if (lines.length === maxLines && clean.length > lines.join('').length + 4) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = `${last.slice(0, Math.max(1, last.length - 1))}…`;
  }
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 24,
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();

  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;
  let drawX = x;
  let drawY = y;

  if (imgRatio > boxRatio) {
    drawH = h;
    drawW = h * imgRatio;
    drawX = x - (drawW - w) / 2;
  } else {
    drawW = w;
    drawH = w / imgRatio;
    drawY = y - (drawH - h) / 2;
  }

  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();
}

/**
 * Renders 4 high-resolution school SNS Card News slides (1080x1350 or 1080x1080) locally on HTML5 Canvas.
 * Supports school emblem logo overlay, custom brand color theme, and per-slide title/body/photo overrides.
 */
export async function renderCardNewsSlides(
  profile: SchoolPressProfile,
  pressKit: PressKitPackage,
  photos: AuditedPhoto[],
  theme: CardNewsTheme = 'editorial',
  ratio: CardNewsRatio = '4:5',
  overrides: Record<number, CardSlideOverride> = {},
): Promise<RenderedCardSlide[]> {
  const width = 1080;
  const height = ratio === '4:5' ? 1350 : 1080;
  const palette = buildThemePalette(theme, profile.brandColor);

  const loadedPhotos: HTMLImageElement[] = [];
  for (const photo of photos) {
    try {
      loadedPhotos.push(await loadImageElement(photo.safeDataUrl));
    } catch {
      // Skip unreadable image
    }
  }

  let logoImg: HTMLImageElement | null = null;
  if (profile.logoDataUrl) {
    try {
      logoImg = await loadImageElement(profile.logoDataUrl);
    } catch {
      logoImg = null;
    }
  }

  const slides: RenderedCardSlide[] = [];

  const createSlideCanvas = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);
    return { canvas, ctx };
  };

  const drawHeaderFooter = (ctx: CanvasRenderingContext2D, pageNum: number, total: number) => {
    ctx.fillStyle = palette.primary;
    ctx.fillRect(0, 0, width, 16);

    const badgeX = logoImg ? 136 : 72;
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(96, 88, 28, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.clip();
      ctx.drawImage(logoImg, 70, 62, 52, 52);
      ctx.restore();
    }

    ctx.fillStyle = palette.badgeBg;
    ctx.beginPath();
    ctx.roundRect(badgeX, 62, 340, 52, 26);
    ctx.fill();

    ctx.fillStyle = palette.badgeText;
    ctx.font = '700 26px "Noto Sans KR", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${profile.schoolName} 소식`, badgeX + 26, 88);

    ctx.fillStyle = palette.muted;
    ctx.font = '700 26px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`0${pageNum} / 0${total}`, width - 72, 88);
    ctx.textAlign = 'left';

    ctx.fillStyle = palette.muted;
    ctx.font = '500 22px "Noto Sans KR", sans-serif';
    ctx.fillText(`${profile.educationOffice} · ${profile.schoolName}`, 72, height - 54);
    ctx.textAlign = 'right';
    ctx.fillText(pressKit.pressRelease.releaseDate, width - 72, height - 54);
    ctx.textAlign = 'left';
  };

  const totalSlides = 4;

  // Slide 1: Cover
  {
    const ov = overrides[1] ?? {};
    const defaultTitle = pressKit.pressRelease.headline;
    const defaultBody = pressKit.pressRelease.subheadline;
    const defaultPhotoIndex = 0;
    const chosenPhoto = loadedPhotos[ov.photoIndex ?? defaultPhotoIndex] ?? loadedPhotos[0];

    const { canvas, ctx } = createSlideCanvas();
    drawHeaderFooter(ctx, 1, totalSlides);

    const imgTop = 152;
    const imgHeight = ratio === '4:5' ? 560 : 410;
    if (chosenPhoto) {
      drawCoverImage(ctx, chosenPhoto, 72, imgTop, width - 144, imgHeight, 28);
    } else {
      ctx.fillStyle = palette.surface;
      ctx.beginPath();
      ctx.roundRect(72, imgTop, width - 144, imgHeight, 28);
      ctx.fill();
    }

    const titleY = imgTop + imgHeight + 70;
    ctx.fillStyle = palette.text;
    ctx.font = '900 54px "Noto Serif KR", "Noto Sans KR", serif';
    const titleLines = wrapKoreanLines(ctx, ov.title ?? defaultTitle, width - 144, 3);
    titleLines.forEach((line, i) => ctx.fillText(line, 72, titleY + i * 74));

    const subY = titleY + titleLines.length * 74 + 28;
    ctx.fillStyle = palette.muted;
    ctx.font = '500 30px "Noto Sans KR", sans-serif';
    const subLines = wrapKoreanLines(ctx, ov.body ?? defaultBody, width - 144, 3);
    subLines.forEach((line, i) => ctx.fillText(line, 72, subY + i * 44));

    slides.push({
      index: 1,
      label: '표지 (헤드라인)',
      fileName: 'card_01_cover.png',
      defaultTitle,
      defaultBody,
      defaultPhotoIndex,
      dataUrl: canvas.toDataURL('image/png'),
    });
  }

  // Slide 2: Highlight 1
  {
    const ov = overrides[2] ?? {};
    const sec1 = pressKit.pressRelease.bodySections[0];
    const defaultTitle = sec1?.heading || pressKit.homepageNews.title;
    const defaultBody = sec1?.bullets.join(' ') || pressKit.pressRelease.leadParagraph;
    const defaultPhotoIndex = 0;
    const chosenPhoto = loadedPhotos[ov.photoIndex ?? defaultPhotoIndex] ?? loadedPhotos[0];

    const { canvas, ctx } = createSlideCanvas();
    drawHeaderFooter(ctx, 2, totalSlides);

    ctx.fillStyle = palette.accent;
    ctx.font = '800 28px "Noto Sans KR", sans-serif';
    ctx.fillText('POINT 01', 72, 185);

    ctx.fillStyle = palette.text;
    ctx.font = '800 44px "Noto Sans KR", sans-serif';
    const hLines = wrapKoreanLines(ctx, ov.title ?? defaultTitle, width - 144, 2);
    hLines.forEach((line, i) => ctx.fillText(line, 72, 245 + i * 60));

    const photoY = 395;
    const photoH = ratio === '4:5' ? 430 : 300;
    if (chosenPhoto) {
      drawCoverImage(ctx, chosenPhoto, 72, photoY, width - 144, photoH, 24);
    }

    const cardY = chosenPhoto ? photoY + photoH + 40 : 410;
    ctx.fillStyle = palette.surface;
    ctx.beginPath();
    ctx.roundRect(72, cardY, width - 144, height - cardY - 105, 24);
    ctx.fill();

    ctx.fillStyle = palette.text;
    ctx.font = '500 30px "Noto Sans KR", sans-serif';
    const bLines = wrapKoreanLines(ctx, ov.body ?? defaultBody, width - 224, ratio === '4:5' ? 6 : 4);
    bLines.forEach((line, i) => ctx.fillText(line, 112, cardY + 64 + i * 48));

    slides.push({
      index: 2,
      label: '핵심 활동 1',
      fileName: 'card_02_highlight1.png',
      defaultTitle,
      defaultBody,
      defaultPhotoIndex,
      dataUrl: canvas.toDataURL('image/png'),
    });
  }

  // Slide 3: Highlight 2
  {
    const ov = overrides[3] ?? {};
    const sec2 = pressKit.pressRelease.bodySections[1] ?? pressKit.pressRelease.bodySections[0];
    const defaultTitle = sec2?.heading || '현장 활동 모습';
    const defaultBody = sec2?.bullets.join(' ') || pressKit.homepageNews.summary;
    const defaultPhotoIndex = loadedPhotos.length > 1 ? 1 : 0;
    const chosenPhoto = loadedPhotos[ov.photoIndex ?? defaultPhotoIndex] ?? loadedPhotos[0];

    const { canvas, ctx } = createSlideCanvas();
    drawHeaderFooter(ctx, 3, totalSlides);

    ctx.fillStyle = palette.accent;
    ctx.font = '800 28px "Noto Sans KR", sans-serif';
    ctx.fillText('POINT 02', 72, 185);

    ctx.fillStyle = palette.text;
    ctx.font = '800 44px "Noto Sans KR", sans-serif';
    const hLines = wrapKoreanLines(ctx, ov.title ?? defaultTitle, width - 144, 2);
    hLines.forEach((line, i) => ctx.fillText(line, 72, 245 + i * 60));

    const photoY = 395;
    const photoH = ratio === '4:5' ? 430 : 300;
    if (chosenPhoto) {
      drawCoverImage(ctx, chosenPhoto, 72, photoY, width - 144, photoH, 24);
    }

    const cardY = chosenPhoto ? photoY + photoH + 40 : 410;
    ctx.fillStyle = palette.surface;
    ctx.beginPath();
    ctx.roundRect(72, cardY, width - 144, height - cardY - 105, 24);
    ctx.fill();

    ctx.fillStyle = palette.text;
    ctx.font = '500 30px "Noto Sans KR", sans-serif';
    const bLines = wrapKoreanLines(ctx, ov.body ?? defaultBody, width - 224, ratio === '4:5' ? 6 : 4);
    bLines.forEach((line, i) => ctx.fillText(line, 112, cardY + 64 + i * 48));

    slides.push({
      index: 3,
      label: '핵심 활동 2',
      fileName: 'card_03_highlight2.png',
      defaultTitle,
      defaultBody,
      defaultPhotoIndex,
      dataUrl: canvas.toDataURL('image/png'),
    });
  }

  // Slide 4: Quote & School Outro
  {
    const ov = overrides[4] ?? {};
    const quote =
      pressKit.pressRelease.quotes.find((q) => !q.isPlaceholder) ?? pressKit.pressRelease.quotes[0];
    const defaultTitle = quote ? `— ${quote.speaker}` : profile.schoolName;
    const defaultBody = quote ? quote.quote : pressKit.pressRelease.closingNote;
    const defaultPhotoIndex = 0;

    const { canvas, ctx } = createSlideCanvas();
    drawHeaderFooter(ctx, 4, totalSlides);

    ctx.fillStyle = palette.surface;
    ctx.beginPath();
    ctx.roundRect(72, 180, width - 144, ratio === '4:5' ? 620 : 460, 32);
    ctx.fill();

    ctx.fillStyle = palette.accent;
    ctx.font = '900 88px Georgia, serif';
    ctx.fillText('“', 112, 275);

    ctx.fillStyle = palette.text;
    ctx.font = '700 38px "Noto Serif KR", "Noto Sans KR", serif';
    const qLines = wrapKoreanLines(ctx, ov.body ?? defaultBody, width - 230, ratio === '4:5' ? 6 : 4);
    qLines.forEach((line, i) => ctx.fillText(line, 116, 355 + i * 62));

    ctx.fillStyle = palette.muted;
    ctx.font = '700 28px "Noto Sans KR", sans-serif';
    ctx.fillText(ov.title ?? defaultTitle, 116, ratio === '4:5' ? 730 : 585);

    const visionY = ratio === '4:5' ? 880 : 710;
    ctx.fillStyle = palette.primary;
    ctx.font = '800 34px "Noto Sans KR", sans-serif';
    ctx.fillText(profile.schoolName, 72, visionY);

    ctx.fillStyle = palette.muted;
    ctx.font = '500 28px "Noto Sans KR", sans-serif';
    const sloganLines = wrapKoreanLines(ctx, profile.slogan, width - 144, 2);
    sloganLines.forEach((line, i) => ctx.fillText(line, 72, visionY + 52 + i * 42));

    const tagsLine = pressKit.parentSns.hashtags
      .slice(0, 5)
      .map((t) => (t.startsWith('#') ? t : `#${t}`))
      .join(' ');
    ctx.fillStyle = palette.accent;
    ctx.font = '700 24px "Noto Sans KR", sans-serif';
    ctx.fillText(tagsLine, 72, height - 125);

    slides.push({
      index: 4,
      label: '소감 · 마무리',
      fileName: 'card_04_outro.png',
      defaultTitle,
      defaultBody,
      defaultPhotoIndex,
      dataUrl: canvas.toDataURL('image/png'),
    });
  }

  return slides;
}
