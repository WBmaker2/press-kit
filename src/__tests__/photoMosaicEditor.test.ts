import { describe, expect, it } from 'vitest';
import {
  applyBlurToRgbaBuffer,
  applyBrightnessContrastToRgbaBuffer,
  applyEllipseBlurToRgbaBuffer,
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
    const bbox: NormalizedBBox = [100, 200, 300, 400];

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
  });

  it('applies soft blur strictly within bbox without touching outside pixels', () => {
    const width = 80;
    const height = 80;
    const original = createGradientRgba(width, height);
    const bbox: NormalizedBBox = [250, 250, 500, 500];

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

  it('applies ellipse blur inside the inscribed ellipse while preserving bbox corners and exterior', () => {
    const width = 100;
    const height = 100;
    const original = createGradientRgba(width, height);
    const bbox: NormalizedBBox = [200, 200, 600, 600]; // x: 20..60, y: 20..60

    const ellipseBlurred = applyEllipseBlurToRgbaBuffer(original, width, height, bbox, 6);

    // Center pixel (40, 40) must be modified
    const centerIdx = (40 * width + 40) * 4;
    const centerChanged =
      original[centerIdx] !== ellipseBlurred[centerIdx] ||
      original[centerIdx + 1] !== ellipseBlurred[centerIdx + 1] ||
      original[centerIdx + 2] !== ellipseBlurred[centerIdx + 2];
    expect(centerChanged).toBe(true);

    // Top-left corner of bbox (20, 20) lies outside the inscribed ellipse -> MUST stay intact
    const cornerIdx = (20 * width + 20) * 4;
    expect(ellipseBlurred[cornerIdx]).toBe(original[cornerIdx]);
    expect(ellipseBlurred[cornerIdx + 1]).toBe(original[cornerIdx + 1]);
    expect(ellipseBlurred[cornerIdx + 2]).toBe(original[cornerIdx + 2]);

    // Exterior pixel (5, 5) MUST stay intact
    const extIdx = (5 * width + 5) * 4;
    expect(ellipseBlurred[extIdx]).toBe(original[extIdx]);
    expect(ellipseBlurred[extIdx + 1]).toBe(original[extIdx + 1]);
  });

  it('brightens dim RGBA pixels accurately without altering alpha channel', () => {
    const dim = new Uint8ClampedArray([40, 50, 60, 255, 100, 110, 120, 200]);
    const boosted = applyBrightnessContrastToRgbaBuffer(dim, 20, 10);
    expect(boosted[0]).toBeGreaterThan(dim[0]);
    expect(boosted[1]).toBeGreaterThan(dim[1]);
    expect(boosted[2]).toBeGreaterThan(dim[2]);
    expect(boosted[3]).toBe(255);
    expect(boosted[7]).toBe(200);
  });
});
