import { describe, expect, it } from 'vitest';
import { findTrimBounds } from '../image';
import { slugify } from '../slug';

function img(w: number, h: number, ink: [number, number][]) {
  const d = new Uint8ClampedArray(w * h * 4).fill(255);
  for (const [x, y] of ink) {
    const i = (y * w + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = 0;
  }
  return d;
}

describe('findTrimBounds', () => {
  it('mürekkebin etrafını payla kırpar', () => {
    const b = findTrimBounds(img(100, 100, [[40, 30], [60, 70]]), 100, 100, 235, 5);
    expect(b).toEqual({ x: 35, y: 25, w: 31, h: 51 });
  });
  it('tamamen beyaz görselde null döner', () => {
    expect(findTrimBounds(img(10, 10, []), 10, 10)).toBeNull();
  });
  it('kenara dayalı içerikte görsel dışına taşmaz', () => {
    const b = findTrimBounds(img(20, 20, [[0, 0], [19, 19]]), 20, 20, 235, 8)!;
    expect(b).toEqual({ x: 0, y: 0, w: 20, h: 20 });
  });
});

describe('slugify', () => {
  it('Türkçe karakterleri sadeleştirir', () => {
    expect(slugify('8-A Matematik 1. Yazılı')).toBe('8a-matematik-1-yazili');
    expect(slugify('İngilizce Sınavı Çğöşü')).toBe('ingilizce-sinavi-cgosu');
  });
});
