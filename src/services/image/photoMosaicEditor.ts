import type {
  NormalizedBBox,
  PhotoAdjustments,
  PrivacyRiskBox,
  RedactionMode,
  StickerStyle,
} from '../../types/pressKit';

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const STICKER_META: Record<
  StickerStyle,
  { emoji: string; label: string; bg: string; ring: string }
> = {
  smile: { emoji: '😊', label: '미소', bg: '#FEF3C7', ring: '#F59E0B' },
  sprout: { emoji: '🌱', label: '새싹', bg: '#DCFCE7', ring: '#16A34A' },
  star: { emoji: '⭐', label: '별', bg: '#E0F2FE', ring: '#0284C7' },
  school: { emoji: '🏫', label: '학교', bg: '#EDE9FE', ring: '#4F46E5' },
};

export function normalizedBBoxToPixelRect(
  bbox: NormalizedBBox,
  imageWidth: number,
  imageHeight: number,
): PixelRect {
  const [rawYmin, rawXmin, rawYmax, rawXmax] = bbox;
  const ymin = Math.max(0, Math.min(1000, Math.min(rawYmin, rawYmax)));
  const ymax = Math.max(0, Math.min(1000, Math.max(rawYmin, rawYmax)));
  const xmin = Math.max(0, Math.min(1000, Math.min(rawXmin, rawXmax)));
  const xmax = Math.max(0, Math.min(1000, Math.max(rawXmin, rawXmax)));

  const x = Math.floor((xmin / 1000) * imageWidth);
  const y = Math.floor((ymin / 1000) * imageHeight);
  const x2 = Math.min(imageWidth, Math.ceil((xmax / 1000) * imageWidth));
  const y2 = Math.min(imageHeight, Math.ceil((ymax / 1000) * imageHeight));

  return {
    x,
    y,
    width: Math.max(0, x2 - x),
    height: Math.max(0, y2 - y),
  };
}

/**
 * Pure brightness & contrast adjustment on an RGBA buffer (ideal for dim school auditorium/classroom photos).
 * brightness: -40..+50, contrast: -30..+40
 */
export function applyBrightnessContrastToRgbaBuffer(
  rgba: Uint8ClampedArray,
  brightness = 0,
  contrast = 0,
): Uint8ClampedArray<ArrayBuffer> {
  const output = new Uint8ClampedArray(rgba.length);
  if (brightness === 0 && contrast === 0) {
    output.set(rgba);
    return output;
  }

  const bOffset = Math.round(brightness * 1.8);
  const cVal = Math.max(-90, Math.min(90, contrast * 2.1));
  const cFactor = (259 * (cVal + 255)) / (255 * (259 - cVal));

  for (let i = 0; i < rgba.length; i += 4) {
    output[i] = Math.max(0, Math.min(255, Math.round(cFactor * (rgba[i] - 128) + 128 + bOffset)));
    output[i + 1] = Math.max(
      0,
      Math.min(255, Math.round(cFactor * (rgba[i + 1] - 128) + 128 + bOffset)),
    );
    output[i + 2] = Math.max(
      0,
      Math.min(255, Math.round(cFactor * (rgba[i + 2] - 128) + 128 + bOffset)),
    );
    output[i + 3] = rgba[i + 3];
  }

  return output;
}

export function applyMosaicToRgbaBuffer(
  rgba: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  bbox: NormalizedBBox,
  blockSize = 14,
): Uint8ClampedArray<ArrayBuffer> {
  const output = new Uint8ClampedArray(rgba.length);
  output.set(rgba);
  const rect = normalizedBBoxToPixelRect(bbox, imageWidth, imageHeight);
  if (rect.width <= 0 || rect.height <= 0) return output;

  const step = Math.max(2, Math.round(blockSize));
  const endY = rect.y + rect.height;
  const endX = rect.x + rect.width;

  for (let by = rect.y; by < endY; by += step) {
    const cellEndY = Math.min(endY, by + step);
    for (let bx = rect.x; bx < endX; bx += step) {
      const cellEndX = Math.min(endX, bx + step);

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;
      let count = 0;

      for (let py = by; py < cellEndY; py++) {
        for (let px = bx; px < cellEndX; px++) {
          const idx = (py * imageWidth + px) * 4;
          sumR += rgba[idx];
          sumG += rgba[idx + 1];
          sumB += rgba[idx + 2];
          sumA += rgba[idx + 3];
          count++;
        }
      }

      if (count === 0) continue;
      const avgR = Math.round(sumR / count);
      const avgG = Math.round(sumG / count);
      const avgB = Math.round(sumB / count);
      const avgA = Math.round(sumA / count);

      for (let py = by; py < cellEndY; py++) {
        for (let px = bx; px < cellEndX; px++) {
          const idx = (py * imageWidth + px) * 4;
          output[idx] = avgR;
          output[idx + 1] = avgG;
          output[idx + 2] = avgB;
          output[idx + 3] = avgA;
        }
      }
    }
  }

  return output;
}

export function applyBlurToRgbaBuffer(
  rgba: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  bbox: NormalizedBBox,
  radius = 8,
): Uint8ClampedArray<ArrayBuffer> {
  const output = new Uint8ClampedArray(rgba.length);
  output.set(rgba);
  const rect = normalizedBBoxToPixelRect(bbox, imageWidth, imageHeight);
  if (rect.width <= 0 || rect.height <= 0) return output;

  const r = Math.max(1, Math.min(24, Math.round(radius)));
  const endY = rect.y + rect.height;
  const endX = rect.x + rect.width;

  const temp = new Uint8ClampedArray(output);

  for (let py = rect.y; py < endY; py++) {
    for (let px = rect.x; px < endX; px++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;
      let count = 0;
      const kStart = Math.max(rect.x, px - r);
      const kEnd = Math.min(endX - 1, px + r);
      for (let kx = kStart; kx <= kEnd; kx++) {
        const idx = (py * imageWidth + kx) * 4;
        sr += output[idx];
        sg += output[idx + 1];
        sb += output[idx + 2];
        sa += output[idx + 3];
        count++;
      }
      const dst = (py * imageWidth + px) * 4;
      temp[dst] = Math.round(sr / count);
      temp[dst + 1] = Math.round(sg / count);
      temp[dst + 2] = Math.round(sb / count);
      temp[dst + 3] = Math.round(sa / count);
    }
  }

  for (let py = rect.y; py < endY; py++) {
    for (let px = rect.x; px < endX; px++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;
      let count = 0;
      const kStart = Math.max(rect.y, py - r);
      const kEnd = Math.min(endY - 1, py + r);
      for (let ky = kStart; ky <= kEnd; ky++) {
        const idx = (ky * imageWidth + px) * 4;
        sr += temp[idx];
        sg += temp[idx + 1];
        sb += temp[idx + 2];
        sa += temp[idx + 3];
        count++;
      }
      const dst = (py * imageWidth + px) * 4;
      output[dst] = Math.round(sr / count);
      output[dst + 1] = Math.round(sg / count);
      output[dst + 2] = Math.round(sb / count);
      output[dst + 3] = Math.round(sa / count);
    }
  }

  return output;
}

export function applyEllipseBlurToRgbaBuffer(
  rgba: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  bbox: NormalizedBBox,
  radius = 10,
): Uint8ClampedArray<ArrayBuffer> {
  const blurredRect = applyBlurToRgbaBuffer(rgba, imageWidth, imageHeight, bbox, radius);
  const output = new Uint8ClampedArray(rgba.length);
  output.set(rgba);

  const rect = normalizedBBoxToPixelRect(bbox, imageWidth, imageHeight);
  if (rect.width <= 0 || rect.height <= 0) return output;

  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const rx = Math.max(1, rect.width / 2);
  const ry = Math.max(1, rect.height / 2);
  const endY = rect.y + rect.height;
  const endX = rect.x + rect.width;

  for (let py = rect.y; py < endY; py++) {
    const dy = (py + 0.5 - cy) / ry;
    const dy2 = dy * dy;
    for (let px = rect.x; px < endX; px++) {
      const dx = (px + 0.5 - cx) / rx;
      const dist2 = dx * dx + dy2;
      if (dist2 <= 1.0) {
        const idx = (py * imageWidth + px) * 4;
        const blend = dist2 <= 0.78 ? 1 : (1.0 - dist2) / 0.22;
        output[idx] = Math.round(rgba[idx] * (1 - blend) + blurredRect[idx] * blend);
        output[idx + 1] = Math.round(rgba[idx + 1] * (1 - blend) + blurredRect[idx + 1] * blend);
        output[idx + 2] = Math.round(rgba[idx + 2] * (1 - blend) + blurredRect[idx + 2] * blend);
        output[idx + 3] = Math.round(rgba[idx + 3] * (1 - blend) + blurredRect[idx + 3] * blend);
      }
    }
  }

  return output;
}

export function drawStickerOnCanvas(
  ctx: CanvasRenderingContext2D,
  rect: PixelRect,
  style: StickerStyle = 'smile',
): void {
  if (rect.width <= 0 || rect.height <= 0) return;
  const meta = STICKER_META[style] ?? STICKER_META.smile;
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const rx = rect.width / 2;
  const ry = rect.height / 2;

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(8, rx), Math.max(8, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = meta.bg;
  ctx.fill();
  ctx.lineWidth = Math.max(2, Math.min(rx, ry) * 0.12);
  ctx.strokeStyle = meta.ring;
  ctx.stroke();

  const fontSize = Math.max(14, Math.round(Math.min(rect.width, rect.height) * 0.62));
  ctx.font = `${fontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.emoji, cx, cy + fontSize * 0.04);
  ctx.restore();
}

export function drawSchoolWatermark(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  schoolName: string,
): void {
  if (!schoolName.trim()) return;
  const fontSize = Math.max(14, Math.round(Math.min(canvasWidth, canvasHeight) * 0.026));
  const paddingX = Math.round(fontSize * 0.85);
  const paddingY = Math.round(fontSize * 0.45);
  const label = `${schoolName.trim()} 홍보자료`;

  ctx.save();
  ctx.font = `700 ${fontSize}px "Noto Sans KR", sans-serif`;
  const metrics = ctx.measureText(label);
  const boxW = metrics.width + paddingX * 2;
  const boxH = fontSize + paddingY * 2;
  const margin = Math.max(14, Math.round(canvasWidth * 0.02));
  const x = canvasWidth - boxW - margin;
  const y = canvasHeight - boxH - margin;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, Math.round(boxH / 2));
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + paddingX, y + boxH / 2 + 1);
  ctx.restore();
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 불러오지 못했습니다.'));
    img.src = src;
  });
}

export async function compressPhotoFile(
  file: File,
  maxDimension = 1600,
): Promise<{
  dataUrl: string;
  base64: string;
  width: number;
  height: number;
  exifStripped: boolean;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('브라우저 Canvas 2D 컨텍스트를 생성할 수 없습니다.');

    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const base64 = dataUrl.split(',')[1] ?? '';

    return { dataUrl, base64, width, height, exifStripped: true };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Resizes an uploaded school logo/emblem (PNG/SVG/WebP) to a crisp transparent <= 256px PNG data URL.
 */
export async function compressSchoolLogoFile(file: File, maxDimension = 256): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('로고 이미지를 처리할 수 없습니다.');
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function createCompactStorageDataUrl(
  dataUrl: string,
  maxDimension = 760,
): Promise<string> {
  try {
    const img = await loadImageElement(dataUrl);
    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    return dataUrl;
  }
}

/**
 * Renders an image with tone adjustments (brightness/contrast), privacy redactions, optional
 * 90° rotation, and optional bottom-right school watermark locally via HTML5 Canvas.
 */
export async function renderRedactedPhotoDataUrl(
  originalDataUrl: string,
  risks: PrivacyRiskBox[],
  defaultMode: RedactionMode = 'mosaic',
  strength = 16,
  stickerStyle: StickerStyle = 'smile',
  adjustments?: PhotoAdjustments,
  watermarkSchoolName?: string,
): Promise<string> {
  const activeRisks = risks.filter((r) => r.applied);
  const brightness = adjustments?.brightness ?? 0;
  const contrast = adjustments?.contrast ?? 0;
  const rotation = adjustments?.rotation ?? 0;
  const useWatermark = Boolean(adjustments?.watermark && watermarkSchoolName?.trim());

  if (
    activeRisks.length === 0 &&
    brightness === 0 &&
    contrast === 0 &&
    rotation === 0 &&
    !useWatermark
  ) {
    return originalDataUrl;
  }

  const img = await loadImageElement(originalDataUrl);
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = img.naturalWidth;
  baseCanvas.height = img.naturalHeight;
  const ctx = baseCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D 컨텍스트를 초기화할 수 없습니다.');

  ctx.drawImage(img, 0, 0);

  const pixelRisks = activeRisks.filter((r) => (r.mode ?? defaultMode) !== 'sticker');
  const stickerRisks = activeRisks.filter((r) => (r.mode ?? defaultMode) === 'sticker');

  if (brightness !== 0 || contrast !== 0 || pixelRisks.length > 0) {
    const imageData = ctx.getImageData(0, 0, baseCanvas.width, baseCanvas.height);
    let buffer: Uint8ClampedArray<ArrayBuffer> = new Uint8ClampedArray(imageData.data.length);
    buffer.set(imageData.data);

    if (brightness !== 0 || contrast !== 0) {
      buffer = applyBrightnessContrastToRgbaBuffer(buffer, brightness, contrast);
    }

    const sizeFactor = Math.max(1, Math.min(baseCanvas.width, baseCanvas.height) / 600);
    const scaledStrength = Math.max(6, Math.round(strength * sizeFactor));

    for (const risk of pixelRisks) {
      const mode = risk.mode ?? defaultMode;
      if (mode === 'blur') {
        buffer = applyBlurToRgbaBuffer(
          buffer,
          baseCanvas.width,
          baseCanvas.height,
          risk.bbox,
          Math.round(scaledStrength * 0.75),
        );
      } else if (mode === 'ellipse-blur') {
        buffer = applyEllipseBlurToRgbaBuffer(
          buffer,
          baseCanvas.width,
          baseCanvas.height,
          risk.bbox,
          Math.round(scaledStrength * 0.85),
        );
      } else {
        buffer = applyMosaicToRgbaBuffer(
          buffer,
          baseCanvas.width,
          baseCanvas.height,
          risk.bbox,
          scaledStrength,
        );
      }
    }

    const nextImageData = new ImageData(buffer, baseCanvas.width, baseCanvas.height);
    ctx.putImageData(nextImageData, 0, 0);
  }

  for (const risk of stickerRisks) {
    const rect = normalizedBBoxToPixelRect(risk.bbox, baseCanvas.width, baseCanvas.height);
    drawStickerOnCanvas(ctx, rect, stickerStyle);
  }

  // Apply 90° step rotation onto output canvas
  let finalCanvas = baseCanvas;
  if (rotation !== 0) {
    const rotCanvas = document.createElement('canvas');
    const swap = rotation === 90 || rotation === 270;
    rotCanvas.width = swap ? baseCanvas.height : baseCanvas.width;
    rotCanvas.height = swap ? baseCanvas.width : baseCanvas.height;
    const rctx = rotCanvas.getContext('2d')!;
    rctx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
    rctx.rotate((rotation * Math.PI) / 180);
    rctx.drawImage(baseCanvas, -baseCanvas.width / 2, -baseCanvas.height / 2);
    finalCanvas = rotCanvas;
  }

  if (useWatermark && watermarkSchoolName) {
    const fctx = finalCanvas.getContext('2d')!;
    drawSchoolWatermark(fctx, finalCanvas.width, finalCanvas.height, watermarkSchoolName);
  }

  return finalCanvas.toDataURL('image/jpeg', 0.9);
}
