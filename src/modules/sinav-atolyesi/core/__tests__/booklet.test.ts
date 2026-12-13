import { describe, expect, it } from 'vitest';
import { answerKey, buildBooklets, mappingTable, toBlocks } from '../booklet';
import type { AnswerOption } from '../../types';

const mk = (n: number, linked: number[] = []) =>
  Array.from({ length: n }, (_, i) => ({
    id: `q${i + 1}`,
    linkedToPrev: linked.includes(i + 1),
    answer: (['A', 'B', 'C', 'D', 'E'] as AnswerOption[])[i % 5],
  }));

describe('kitapçık', () => {
  it('A ana sıradır', () => {
    const qs = mk(10);
    const [a] = buildBooklets(qs, 42, ['A', 'B']);
    expect(a.order.map((q) => q.id)).toEqual(qs.map((q) => q.id));
  });

  it('aynı seed aynı sırayı, farklı seed farklı sırayı üretir', () => {
    const qs = mk(20);
    const b1 = buildBooklets(qs, 7, ['B'])[1].order.map((q) => q.id);
    const b2 = buildBooklets(qs, 7, ['B'])[1].order.map((q) => q.id);
    const b3 = buildBooklets(qs, 8, ['B'])[1].order.map((q) => q.id);
    expect(b1).toEqual(b2);
    expect(b1).not.toEqual(b3);
  });

  it('B/C/D, A ile ve birbirleriyle aynı değildir; hiçbir soru kaybolmaz', () => {
    const qs = mk(15);
    const res = buildBooklets(qs, 123, ['B', 'C', 'D']);
    const orders = res.map((r) => r.order.map((q) => q.id).join(','));
    expect(new Set(orders).size).toBe(4);
    for (const r of res) expect([...r.order.map((q) => q.id)].sort()).toEqual(qs.map((q) => q.id).sort());
  });

  it('bağlı sorular birlikte ve aynı sırada kalır', () => {
    const qs = mk(12, [3, 4, 9]); // 2-3-4 ve 8-9 blokları
    expect(toBlocks(qs).map((b) => b.length)).toContain(3);
    for (const seed of [1, 2, 3, 4, 5]) {
      const ids = buildBooklets(qs, seed, ['B'])[1].order.map((q) => q.id);
      const i2 = ids.indexOf('q2');
      expect(ids.slice(i2, i2 + 3)).toEqual(['q2', 'q3', 'q4']);
      const i8 = ids.indexOf('q8');
      expect(ids.slice(i8, i8 + 2)).toEqual(['q8', 'q9']);
    }
  });

  it('tek soruda kopya uyarısı verir, sonsuz döngüye girmez', () => {
    const res = buildBooklets(mk(1), 1, ['B']);
    expect(res[1].duplicate).toBe(true);
  });

  it('cevap anahtarı yeni numaralara göre üretilir', () => {
    const qs = mk(10);
    const res = buildBooklets(qs, 99, ['B']);
    const key = answerKey(res[1].order);
    key.forEach((row) => {
      const orig = qs.find((q) => q.id === row.questionId)!;
      expect(row.answer).toBe(orig.answer);
      expect(res[1].order[row.number - 1].id).toBe(row.questionId);
    });
  });

  it('eşleştirme tablosu her sorunun her kitapçıktaki numarasını verir', () => {
    const qs = mk(6);
    const res = buildBooklets(qs, 5, ['B', 'C']);
    const rows = mappingTable(res);
    expect(rows).toHaveLength(6);
    rows.forEach((r, i) => {
      expect(r.numbers.A).toBe(i + 1);
      expect(res[1].order[r.numbers.B! - 1].id).toBe(r.questionId);
      expect(res[2].order[r.numbers.C! - 1].id).toBe(r.questionId);
    });
  });
});
