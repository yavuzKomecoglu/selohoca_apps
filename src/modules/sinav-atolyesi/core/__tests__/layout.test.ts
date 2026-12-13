import { describe, expect, it } from 'vitest';
import { computeLayout, PAGE_H, FOOTER_H, type PlanEl } from '../layout';
import { defaultHeader, defaultLayout, createQuestion } from '../../defaults';
import type { Question, LayoutSettings } from '../../types';

const q = (hPx: number, extra: Partial<Question> = {}): Question => ({
  ...createQuestion({ blobId: 'b', widthPx: 1000, heightPx: hPx, dpi: 300 }),
  ...extra,
});
const run = (questions: Question[], l: Partial<LayoutSettings> = {}) =>
  computeLayout({ header: { ...defaultHeader(), title: 'Test' }, layout: { ...defaultLayout(), ...l }, questions, bookletCode: 'A', showCode: false });
const qEls = (els: PlanEl[]) => els.filter((e): e is Extract<PlanEl, { kind: 'question' }> => e.kind === 'question');

describe('computeLayout', () => {
  it('boş sınavda antetli tek sayfa üretir', () => {
    const p = run([]);
    expect(p.pages).toHaveLength(1);
    expect(p.pages[0].els.some((e) => e.kind === 'text' && e.text === 'Test')).toBe(true);
  });

  it('numaraları sıradan türetir ve sırayı korur', () => {
    const qs = [q(300), q(300), q(300)];
    const p = run(qs);
    expect(qs.map((x) => p.numbers[x.id])).toEqual([1, 2, 3]);
  });

  it('hiçbir soru alt sınırı aşmaz (bölünmez)', () => {
    const l = defaultLayout();
    const bottom = PAGE_H - l.marginMm - FOOTER_H;
    const p = run(Array.from({ length: 40 }, (_, i) => q(400 + (i % 5) * 200)));
    expect(p.pages.length).toBeGreaterThan(1);
    for (const pg of p.pages) for (const el of qEls(pg.els)) expect(el.box.y + el.box.h).toBeLessThanOrEqual(bottom + 0.02);
  });

  it('çift sütunda okuma sırası: sol sütun, sağ sütun, sonraki sayfa', () => {
    const p = run(Array.from({ length: 12 }, () => q(900)));
    const first = qEls(p.pages[0].els);
    const xs = first.map((e) => e.x);
    const firstRight = xs.findIndex((x) => x > xs[0]);
    expect(firstRight).toBeGreaterThan(0);
    // sağ sütuna geçtikten sonra sol sütuna dönülmez
    expect(xs.slice(firstRight).every((x) => x > xs[0])).toBe(true);
  });

  it('tek sütunda tüm sorular aynı x’te', () => {
    const p = run([q(300), q(300)], { columns: 1 });
    const xs = qEls(p.pages[0].els).map((e) => e.x);
    expect(new Set(xs).size).toBe(1);
  });

  it('tam genişlik soru iki sütunun altına yerleşir ve sonra iki sütun devam eder', () => {
    const p = run([q(300), q(300), q(300, { fullWidth: true }), q(300), q(300)]);
    const els = qEls(p.pages[0].els);
    const wide = els[2];
    expect(wide.box.w).toBeGreaterThan(els[0].box.w * 1.5);
    expect(wide.y).toBeGreaterThanOrEqual(els[1].box.y + els[1].box.h - 0.01);
    expect(els[3].y).toBeGreaterThan(wide.y);
  });

  it('manuel sayfa sonu boş sayfa üretmez', () => {
    const p = run([q(300, { breakBefore: 'page' }), q(300), q(300, { breakBefore: 'page' })]);
    expect(p.pages).toHaveLength(2);
    expect(qEls(p.pages[0].els)).toHaveLength(2);
  });

  it('manuel sütun geçişi sağ sütuna taşır', () => {
    const p = run([q(300), q(300, { breakBefore: 'column' })]);
    const [a, b] = qEls(p.pages[0].els);
    expect(b.x).toBeGreaterThan(a.x);
    expect(b.y).toBeCloseTo(a.y);
  });

  it('sayfaya sığmayan soru küçültülür ve işaretlenir (sonsuz döngü yok)', () => {
    const tall = q(20000);
    const p = run([tall]);
    expect(p.overflowIds).toContain(tall.id);
    expect(p.pages).toHaveLength(1);
  });

  it('ölçek görsel genişliğini değiştirir, en-boy oranı korunur', () => {
    const a = q(500);
    const b = q(500, { scale: 0.5 });
    const p = run([a, b]);
    const [ea, eb] = qEls(p.pages[0].els);
    expect(eb.w).toBeCloseTo(ea.w * 0.5);
    expect(eb.h / eb.w).toBeCloseTo(0.5);
  });

  it('alt bilgide sayfa numarası vardır', () => {
    const p = run(Array.from({ length: 30 }, () => q(900)));
    const last = p.pages[p.pages.length - 1].els;
    expect(last.some((e) => e.kind === 'text' && e.text.startsWith(`Sayfa ${p.pages.length} / ${p.pages.length}`))).toBe(true);
  });
});
