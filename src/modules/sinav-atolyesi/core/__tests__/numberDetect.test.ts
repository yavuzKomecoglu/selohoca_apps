import { describe, expect, it } from 'vitest';
import { decide, findLeadingToken, isHangingIndent } from '../numberDetect';
import { cleanBackgroundData } from '../image';

/** Beyaz gri ton görüntüye siyah dikdörtgenler çizer. */
function canvas(w: number, h: number, boxes: [number, number, number, number][]) {
  const g = new Uint8Array(w * h).fill(255);
  for (const [x, y, bw, bh] of boxes) for (let yy = y; yy < y + bh; yy++) for (let xx = x; xx < x + bw; xx++) g[yy * w + xx] = 0;
  return g;
}

describe('findLeadingToken', () => {
  // "12." (iki rakam + nokta) | boşluk | kelime ; alt satır asılı girintili
  const hanging = canvas(400, 120, [
    [10, 10, 12, 30], [25, 10, 12, 30], [40, 34, 5, 6], // 1 2 .
    [70, 10, 300, 30], // satırın geri kalanı
    [70, 60, 250, 30], // ikinci satır numaranın sağından başlıyor
  ]);

  it('ilk satırın başındaki numarayı bulur', () => {
    const t = findLeadingToken(hanging, 400, 120)!;
    expect(t).not.toBeNull();
    expect(t.token.x).toBe(10);
    expect(t.token.x + t.token.w - 1).toBe(44);
    expect(t.restStart).toBe(70);
    expect(isHangingIndent(t)).toBe(true);
    expect(t.endsWithDot).toBe(true);
  });

  it('noktasız sayıda endsWithDot false', () => {
    const g = canvas(400, 60, [[10, 10, 12, 30], [25, 10, 12, 30], [70, 10, 300, 30]]);
    expect(findLeadingToken(g, 400, 60)!.endsWithDot).toBe(false);
  });

  it('İ noktası gibi küçük bantları satıra katar', () => {
    const g = canvas(400, 120, [[10, 4, 6, 4], [10, 12, 12, 30], [70, 12, 300, 30]]);
    const t = findLeadingToken(g, 400, 120)!;
    expect(t.line.y).toBe(4);
  });

  it('metin satırını altındaki kutuyla birleştirmez', () => {
    // "1." + kelime (y 10–40), 35 px boşluk, ardından büyük bir kutu (y 75–285)
    const g = canvas(600, 300, [[10, 10, 12, 30], [26, 34, 5, 6], [60, 10, 400, 30], [60, 75, 250, 4], [60, 75, 4, 210], [306, 75, 4, 210], [60, 281, 250, 4]]);
    const t = findLeadingToken(g, 600, 300)!;
    expect(t.line.h).toBe(30);
    expect(t.endsWithDot).toBe(true);
  });

  it('uzun ilk kelimeyi numara saymaz', () => {
    const g = canvas(400, 60, [[10, 10, 200, 30], [230, 10, 100, 30]]);
    expect(findLeadingToken(g, 400, 60)).toBeNull();
  });

  it('boş görselde null', () => {
    expect(findLeadingToken(new Uint8Array(100 * 100).fill(255), 100, 100)).toBeNull();
  });
});

describe('decide', () => {
  const base = { token: { x: 10, y: 10, w: 30, h: 30 }, line: { x: 0, y: 10, w: 400, h: 30 }, restStart: 50, nextLineLeft: 10 };
  it('noktalama ile biten sayı her zaman numaradır', () => {
    expect(decide(base, '12.')).toBe(true);
    expect(decide(base, '3)')).toBe(true);
  });
  it('OCR noktayı kaçırsa da geometrik nokta varsa siler', () => {
    expect(decide({ ...base, endsWithDot: true }, '1')).toBe(true);
  });
  it('yalın sayı ("5 kg") düzen desteklemiyorsa silinmez', () => {
    expect(decide(base, '5')).toBe(false);
    expect(decide({ ...base, nextLineLeft: 60 }, '5')).toBe(true);
  });
  it('sayı olmayan metin silinmez', () => {
    expect(decide(base, 'Bu')).toBe(false);
    expect(decide(base, '')).toBe(false);
  });
  it('OCR yoksa yalnızca asılı girintide siler', () => {
    expect(decide(base, null)).toBe(false);
    expect(decide({ ...base, nextLineLeft: 60 }, null)).toBe(true);
  });
});

describe('cleanBackgroundData', () => {
  it('gri zemini beyaza çeker, yazıyı korur', () => {
    const px = (v: number) => [v, v, v, 255];
    const data = new Uint8ClampedArray([...Array(90).fill(0).flatMap(() => px(200)), ...Array(10).fill(0).flatMap(() => px(40))]);
    cleanBackgroundData(data);
    expect(data[0]).toBe(255);
    expect(data[90 * 4]).toBeLessThan(40);
  });
  it('açık sarı zemini beyaz yapar', () => {
    const data = new Uint8ClampedArray([...Array(95).fill(0).flatMap(() => [255, 248, 200, 255]), ...Array(5).fill(0).flatMap(() => [20, 20, 20, 255])]);
    cleanBackgroundData(data);
    expect([data[0], data[1], data[2]]).toEqual([255, 255, 255]);
  });
});
