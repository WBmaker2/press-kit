import type {
  AuditedPhoto,
  PressKitPackage,
  SchoolPressProfile,
} from '../../types/pressKit';
import { loadImageElement } from './photoMosaicEditor';

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const lines: string[] = [];
  let cur = '';
  for (const ch of clean) {
    const next = cur + ch;
    if (ctx.measureText(next).width > maxWidth && cur.length > 0) {
      lines.push(cur.trim());
      cur = ch === ' ' ? '' : ch;
      if (lines.length >= maxLines) break;
    } else {
      cur = next;
    }
  }
  if (cur.trim() && lines.length < maxLines) lines.push(cur.trim());
  return lines;
}

function drawRoundedPhoto(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 20,
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / h;
  let dw = w;
  let dh = h;
  let dx = x;
  let dy = y;
  if (imgRatio > boxRatio) {
    dh = h;
    dw = h * imgRatio;
    dx = x - (dw - w) / 2;
  } else {
    dw = w;
    dh = w / imgRatio;
    dy = y - (dh - h) / 2;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

/**
 * Renders a print-ready A4 portrait School Hallway / Bulletin Board Photo Poster (1240x1754 PNG)
 * completely locally using HTML5 Canvas.
 */
export async function renderSchoolA4PosterDataUrl(
  profile: SchoolPressProfile,
  pressKit: PressKitPackage,
  photos: AuditedPhoto[],
): Promise<string> {
  const width = 1240;
  const height = 1754;
  const brand = /^#[0-9A-Fa-f]{6}$/.test(profile.brandColor ?? '')
    ? profile.brandColor!
    : '#1E3A5F';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Warm paper background
  ctx.fillStyle = '#F7F5EE';
  ctx.fillRect(0, 0, width, height);

  // Top Header Band
  ctx.fillStyle = brand;
  ctx.fillRect(0, 0, width, 180);

  let logoOffset = 72;
  if (profile.logoDataUrl) {
    try {
      const logo = await loadImageElement(profile.logoDataUrl);
      ctx.save();
      ctx.beginPath();
      ctx.arc(118, 90, 44, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.clip();
      ctx.drawImage(logo, 78, 50, 80, 80);
      ctx.restore();
      logoOffset = 185;
    } catch {
      // Ignore logo decode error
    }
  }

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 24px "Noto Sans KR", sans-serif';
  ctx.fillText(`${profile.educationOffice} · ${profile.schoolName} 학교소식`, logoOffset, 72);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 42px "Noto Serif KR", "Noto Sans KR", serif';
  ctx.fillText('우리 학교 특색교육 포토뉴스', logoOffset, 128);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 24px "Noto Sans KR", sans-serif';
  ctx.fillText(pressKit.pressRelease.releaseDate, width - 72, 122);
  ctx.textAlign = 'left';

  // Headline Block
  ctx.fillStyle = '#111827';
  ctx.font = '900 50px "Noto Serif KR", "Noto Sans KR", serif';
  const hLines = wrapLines(ctx, pressKit.pressRelease.headline, width - 144, 2);
  hLines.forEach((line, i) => ctx.fillText(line, 72, 265 + i * 68));

  const subY = 265 + hLines.length * 68 + 14;
  ctx.fillStyle = '#475569';
  ctx.font = '600 26px "Noto Sans KR", sans-serif';
  const sLines = wrapLines(ctx, pressKit.pressRelease.subheadline, width - 144, 2);
  sLines.forEach((line, i) => ctx.fillText(line, 72, subY + i * 38));

  // Photos Grid (1 large or 2 side-by-side)
  const photoTop = subY + sLines.length * 38 + 36;
  const loadedPhotos: HTMLImageElement[] = [];
  for (const p of photos.slice(0, 2)) {
    try {
      loadedPhotos.push(await loadImageElement(p.safeDataUrl));
    } catch {
      // ignore
    }
  }

  const photoH = 440;
  if (loadedPhotos.length >= 2) {
    const colW = (width - 144 - 28) / 2;
    drawRoundedPhoto(ctx, loadedPhotos[0], 72, photoTop, colW, photoH, 20);
    drawRoundedPhoto(ctx, loadedPhotos[1], 72 + colW + 28, photoTop, colW, photoH, 20);
  } else if (loadedPhotos.length === 1) {
    drawRoundedPhoto(ctx, loadedPhotos[0], 72, photoTop, width - 144, photoH, 20);
  }

  // Captions strip
  const captionY = photoTop + (loadedPhotos.length > 0 ? photoH + 34 : 0);
  if (loadedPhotos.length > 0) {
    ctx.fillStyle = '#475569';
    ctx.font = '500 21px "Noto Sans KR", sans-serif';
    const capText = pressKit.pressRelease.photoCaptions
      .slice(0, 2)
      .map((c, idx) => `▲ 사진 ${idx + 1}: ${c.caption}`)
      .join('   |   ');
    wrapLines(ctx, capText, width - 144, 2).forEach((line, i) =>
      ctx.fillText(line, 72, captionY + i * 30),
    );
  }

  // Main Story Card
  const storyTop = captionY + (loadedPhotos.length > 0 ? 78 : 20);
  const storyHeight = 470;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(72, storyTop, width - 144, storyHeight, 24);
  ctx.fill();
  ctx.strokeStyle = '#E2DFD5';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = brand;
  ctx.font = '800 26px "Noto Sans KR", sans-serif';
  ctx.fillText('활동 주요 내용', 112, storyTop + 58);

  ctx.fillStyle = '#1F2937';
  ctx.font = '500 25px "Noto Sans KR", sans-serif';
  const summaryBody = [
    pressKit.pressRelease.leadParagraph,
    ...pressKit.pressRelease.bodySections.map((s) => `• ${s.heading}: ${s.bullets[0] ?? ''}`),
  ].join(' ');
  const bodyLines = wrapLines(ctx, summaryBody, width - 224, 9);
  bodyLines.forEach((line, i) => ctx.fillText(line, 112, storyTop + 112 + i * 40));

  // Quote Highlight Box
  const quoteTop = storyTop + storyHeight + 32;
  const quote =
    pressKit.pressRelease.quotes.find((q) => !q.isPlaceholder) ?? pressKit.pressRelease.quotes[0];
  if (quote && quoteTop + 170 < height - 110) {
    ctx.fillStyle = `${brand}14`;
    ctx.beginPath();
    ctx.roundRect(72, quoteTop, width - 144, 165, 20);
    ctx.fill();

    ctx.fillStyle = brand;
    ctx.font = '800 22px "Noto Sans KR", sans-serif';
    ctx.fillText(`“현장 소감” — ${quote.speaker}`, 108, quoteTop + 46);

    ctx.fillStyle = '#1A1D23';
    ctx.font = '600 24px "Noto Serif KR", "Noto Sans KR", serif';
    wrapLines(ctx, `“${quote.quote}”`, width - 216, 2).forEach((line, i) =>
      ctx.fillText(line, 108, quoteTop + 92 + i * 38),
    );
  }

  // Footer
  ctx.fillStyle = brand;
  ctx.fillRect(0, height - 92, width, 92);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px "Noto Sans KR", sans-serif';
  ctx.fillText(`${profile.schoolName} | ${profile.slogan}`, 72, height - 38);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 21px "Noto Sans KR", sans-serif';
  ctx.fillText(profile.homepageUrl || `문의 ${profile.schoolPhone}`, width - 72, height - 38);

  return canvas.toDataURL('image/png');
}
