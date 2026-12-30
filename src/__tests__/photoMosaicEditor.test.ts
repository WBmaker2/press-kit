import { describe, expect, it } from 'vitest';
import {
  applyBlurToRgbaBuffer,
  applyMosaicToRgbaBuffer,
  normalizedBBoxToPixelRect,
} from '../services/image/photoMosaicEditor';
import type { NormalizedBBox } from '../types/pressKit';

function createGradientRgba(width: number, height: number): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      buf[idx] = (x * 7 + y * 3) % 256;
      buf[idx + 1] = (x * 5 + y * 11) % 256;
      buf[idx + 2] = (x * 13 + y * 2) % 256;
      buf[idx + 3] = 255;
    }
  }
  return buf;
}

describe('photoMosaicEditor', () => {
  it('converts normalized bbox [100, 200, 300, 400] into exact pixel coordinates', () => {
    const rect = normalizedBBoxToPixelRect([100, 200, 300, 400], 100, 100);
    expect(rect).toEqual({ x: 20, y: 10, width: 20, height: 20 });
  });

  it('modifies pixels strictly inside [100, 200, 300, 400] and preserves every outside pixel', () => {
    const width = 100;
    const height = 100;
    const original = createGradientRgba(width, height);
    const bbox: NormalizedBBox = [100, 200, 300, 400]; // y: 10..30, x: 20..40

    const mosaic = applyMosaicToRgbaBuffer(original, width, height, bbox, 10);

    let insideChangedCount = 0;
    let outsideChangedCount = 0;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const diff =
          original[idx] !== mosaic[idx] ||
          original[idx + 1] !== mosaic[idx + 1] ||
          original[idx + 2] !== mosaic[idx + 2];

        const isInside = x >= 20 && x < 40 && y >= 10 && y < 30;
        if (isInside) {
          if (diff) insideChangedCount++;
        } else if (diff) {
          outsideChangedCount++;
        }
      }
    }

    expect(insideChangedCount).toBeGreaterThan(200);
    expect(outsideChangedCount).toBe(0);

    // Every pixel within the first 10x10 mosaic block (x: 20..29, y: 10..19) must share identical RGB
    const baseIdx = (10 * width + 20) * 4;
    const blockR = mosaic[baseIdx];
    const blockG = mosaic[baseIdx + 1];
    const blockB = mosaic[baseIdx + 2];
    for (let y = 10; y < 20; y++) {
      for (let x = 20; x < 30; x++) {
        const idx = (y * width + x) * 4;
        expect(mosaic[idx]).toBe(blockR);
        expect(mosaic[idx + 1]).toBe(blockG);
        expect(mosaic[idx + 2]).toBe(blockB);
      }
    }
  });

  it('applies soft blur strictly within bbox without touching outside pixels', () => {
    const width = 80;
    const height = 80;
    const original = createGradientRgba(width, height);
    const bbox: NormalizedBBox = [250, 250, 500, 500]; // x: 20..40, y: 20..40

    const blurred = applyBlurToRgbaBuffer(original, width, height, bbox, 4);

    let insideChanged = 0;
    let outsideChanged = 0;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const diff =
          original[idx] !== blurred[idx] ||
          original[idx + 1] !== blurred[idx + 1] ||
          original[idx + 2] !== blurred[idx + 2];
        const inside = x >= 20 && x < 40 && y >= 20 && y < 40;
        if (inside) {
          if (diff) insideChanged++;
        } else if (diff) {
          outsideChanged++;
        }
      }
    }

    expect(insideChanged).toBeGreaterThan(100);
    expect(outsideChanged).toBe(0);
  });
});
