/**
 * Kitapçık üretimi — saf fonksiyonlar.
 *
 * - A kitapçığı = ana sıra (exam.questions).
 * - B/C/D: sorular bloklara ayrılır (linkedToPrev ile bağlı sorular aynı blokta),
 *   bloklar seed'li Fisher–Yates ile karıştırılır, blok içi sıra korunur.
 * - Aynı seed her zaman aynı sırayı üretir.
 */
import type { AnswerOption, BookletCode, Question } from '../types';

/** Küçük, hızlı, deterministik PRNG. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deriveSeed(seed: number, code: BookletCode, attempt = 0): number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  const s = `${code}:${attempt}`;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  }
  return h;
}

export function toBlocks<T extends Pick<Question, 'linkedToPrev'>>(questions: T[]): T[][] {
  const blocks: T[][] = [];
  questions.forEach((q, i) => {
    if (i > 0 && q.linkedToPrev) blocks[blocks.length - 1].push(q);
    else blocks.push([q]);
  });
  return blocks;
}

export function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const sameOrder = (a: { id: string }[], b: { id: string }[]) => a.every((q, i) => q.id === b[i]?.id);

export interface BookletResult<T> {
  code: BookletCode;
  order: T[];
  /** Karıştırma yeterli permütasyon üretemediği için başka bir kitapçıkla aynı sıra. */
  duplicate: boolean;
}

export function buildBooklets<T extends Pick<Question, 'id' | 'linkedToPrev'>>(
  questions: T[],
  seed: number,
  codes: BookletCode[],
): BookletResult<T>[] {
  const results: BookletResult<T>[] = [];
  const blocks = toBlocks(questions);
  const wanted: BookletCode[] = ['A', ...codes.filter((c) => c !== 'A')];
  for (const code of wanted) {
    if (code === 'A') {
      results.push({ code, order: questions.slice(), duplicate: false });
      continue;
    }
    let order: T[] = questions;
    let duplicate = true;
    for (let attempt = 0; attempt < 12; attempt++) {
      order = shuffle(blocks, mulberry32(deriveSeed(seed, code, attempt))).flat();
      if (!results.some((r) => sameOrder(r.order, order))) {
        duplicate = false;
        break;
      }
    }
    results.push({ code, order, duplicate });
  }
  return results;
}

export interface KeyRow {
  number: number;
  answer: AnswerOption | null;
  questionId: string;
}

export function answerKey(order: Pick<Question, 'id' | 'answer'>[]): KeyRow[] {
  return order.map((q, i) => ({ number: i + 1, answer: q.answer, questionId: q.id }));
}

export interface MappingRow {
  questionId: string;
  answer: AnswerOption | null;
  numbers: Partial<Record<BookletCode, number>>;
}

/** A sırasına göre: her sorunun her kitapçıktaki numarası. */
export function mappingTable(booklets: BookletResult<Pick<Question, 'id' | 'answer' | 'linkedToPrev'>>[]): MappingRow[] {
  const a = booklets.find((b) => b.code === 'A');
  if (!a) return [];
  const pos = booklets.map((b) => ({ code: b.code, idx: new Map(b.order.map((q, i) => [q.id, i + 1])) }));
  return a.order.map((q) => ({
    questionId: q.id,
    answer: q.answer,
    numbers: Object.fromEntries(pos.map((p) => [p.code, p.idx.get(q.id)!])),
  }));
}
