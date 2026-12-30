import type { NormalizedBBox, PrivacyRiskBox, RedactionMode } from '../../types/pressKit';

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Converts a normalized [ymin, xmin, ymax, xmax] (0..1000) bbox into clamped pixel coordinates.
 */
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
 * Pure pixel-level mosaic transformation on a flat RGBA Uint8ClampedArray buffer.
 * Leaves all pixels strictly outside the given bbox untouched.
 * Works identically in browser Canvas ImageData and headless unit tests.
 */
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

/**
 * Pure separable box-blur approximation of Gaussian blur inside a normalized bbox.
 * Leaves pixels outside the bbox strictly unchanged.
 */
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

  // Two-pass separable blur inside rect
  const temp = new Uint8ClampedArray(output);

  // Horizontal pass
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

  // Vertical pass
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

/**
 * Loads an HTMLImageElement from a data URL or object URL.
 */
export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 불러오지 못했습니다.'));
    img.src = src;
  });
}

/**
 * Compresses an uploaded image file to max 1600px on the longest edge (JPEG 0.88).
 */
export async function compressPhotoFile(
  file: File,
  maxDimension = 1600,
): Promise<{
  dataUrl: string;
  base64: string;
  width: number;
  height: number;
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

    return { dataUrl, base64, width, height };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Renders an image with all applied privacyRisk boxes redacted locally via HTML5 Canvas.
 */
export async function renderRedactedPhotoDataUrl(
  originalDataUrl: string,
  risks: PrivacyRiskBox[],
  defaultMode: RedactionMode = 'mosaic',
  strength = 16,
): Promise<string> {
  const activeRisks = risks.filter((r) => r.applied);
  if (activeRisks.length === 0) {
    return originalDataUrl;
  }

  const img = await loadImageElement(originalDataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D 컨텍스트를 초기화할 수 없습니다.');

  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let buffer = new Uint8ClampedArray(imageData.data);

  // Scale block/blur proportionally to image size so 1600px images stay strongly redacted
  const sizeFactor = Math.max(1, Math.min(canvas.width, canvas.height) / 600);
  const scaledStrength = Math.max(6, Math.round(strength * sizeFactor));

  for (const risk of activeRisks) {
    const mode = risk.mode ?? defaultMode;
    if (mode === 'blur') {
      buffer = applyBlurToRgbaBuffer(buffer, canvas.width, canvas.height, risk.bbox, Math.round(scaledStrength * 0.75));
    } else {
      buffer = applyMosaicToRgbaBuffer(buffer, canvas.width, canvas.height, risk.bbox, scaledStrength);
    }
  }

  const nextImageData = new ImageData(buffer, canvas.width, canvas.height);
  ctx.putImageData(nextImageData, 0, 0);

  return canvas.toDataURL('image/jpeg', 0.9);
}
