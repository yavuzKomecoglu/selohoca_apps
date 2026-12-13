/**
 * PDF üretimi (pdf-lib). Kitapçık PDF'leri computeLayout() planını birebir çizer.
 * Türkçe karakterler için Noto Sans gömülür (standart PDF fontları ğ/ş/ı/İ desteklemez).
 */
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import JSZip from 'jszip';
import { getBlob } from '../../../lib/db';
import { buildBooklets, mappingTable, type BookletResult } from './booklet';
import { BASELINE_RATIO, PAGE_H, PAGE_W, PT_TO_MM, computeLayout, type LayoutPlan, type PlanEl } from './layout';
import type { BookletCode, Exam, Question } from '../types';
import { slugify } from './slug';

const MM = 72 / 25.4; // mm → pt
const BLACK = rgb(0, 0, 0);
const MUTED = rgb(0.38, 0.38, 0.42);
const LIGHT = rgb(0.85, 0.85, 0.88);

let fontCache: Promise<[ArrayBuffer, ArrayBuffer]> | null = null;
function loadFontBytes() {
  if (!fontCache) {
    fontCache = Promise.all(
      ['/fonts/NotoSans-Regular.ttf', '/fonts/NotoSans-Bold.ttf'].map(async (u) => {
        const r = await fetch(u);
        if (!r.ok) throw new Error('Yazı tipi yüklenemedi');
        return r.arrayBuffer();
      }),
    ) as Promise<[ArrayBuffer, ArrayBuffer]>;
    fontCache.catch(() => (fontCache = null));
  }
  return fontCache;
}

interface Ctx {
  doc: PDFDocument;
  regular: PDFFont;
  bold: PDFFont;
}

async function newDoc(title: string): Promise<Ctx> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [r, b] = await loadFontBytes();
  const regular = await doc.embedFont(r, { subset: false });
  const bold = await doc.embedFont(b, { subset: false });
  doc.setTitle(title);
  doc.setCreator('Selo Hoca · Sınav Atölyesi');
  doc.setProducer('Selo Hoca');
  return { doc, regular, bold };
}

function drawText(
  ctx: Ctx,
  page: PDFPage,
  t: { x: number; y: number; w: number; text: string; sizePt: number; bold?: boolean; align: 'left' | 'center' | 'right'; muted?: boolean },
) {
  const font = t.bold ? ctx.bold : ctx.regular;
  let size = t.sizePt;
  let width = font.widthOfTextAtSize(t.text, size);
  const maxW = t.w * MM;
  if (width > maxW && maxW > 0) {
    size = (size * maxW) / width;
    width = maxW;
  }
  let x = t.x * MM;
  if (t.align === 'center') x += (maxW - width) / 2;
  else if (t.align === 'right') x += maxW - width;
  const baselineMm = t.y + t.sizePt * PT_TO_MM * BASELINE_RATIO;
  page.drawText(t.text, { x, y: (PAGE_H - baselineMm) * MM, size, font, color: t.muted ? MUTED : BLACK });
}

async function embedImages(ctx: Ctx, blobIds: string[]): Promise<Map<string, PDFImage>> {
  const map = new Map<string, PDFImage>();
  for (const id of new Set(blobIds)) {
    const blob = await getBlob(id);
    if (!blob) continue;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    map.set(id, blob.type === 'image/jpeg' ? await ctx.doc.embedJpg(bytes) : await ctx.doc.embedPng(bytes));
  }
  return map;
}

function drawPlan(ctx: Ctx, plan: LayoutPlan, images: Map<string, PDFImage>) {
  for (const p of plan.pages) {
    const page = ctx.doc.addPage([PAGE_W * MM, PAGE_H * MM]);
    for (const el of p.els) drawEl(ctx, page, el, images);
  }
}

function drawEl(ctx: Ctx, page: PDFPage, el: PlanEl, images: Map<string, PDFImage>) {
  switch (el.kind) {
    case 'text':
      drawText(ctx, page, el);
      break;
    case 'line':
      page.drawLine({
        start: { x: el.x1 * MM, y: (PAGE_H - el.y1) * MM },
        end: { x: el.x2 * MM, y: (PAGE_H - el.y2) * MM },
        thickness: el.width * MM,
        color: el.muted ? MUTED : BLACK,
      });
      break;
    case 'rect':
      page.drawRectangle({
        x: el.x * MM,
        y: (PAGE_H - el.y - el.h) * MM,
        width: el.w * MM,
        height: el.h * MM,
        borderWidth: el.width * MM,
        borderColor: BLACK,
      });
      break;
    case 'logo':
    case 'question': {
      const img = images.get(el.blobId);
      if (img) page.drawImage(img, { x: el.x * MM, y: (PAGE_H - el.y - el.h) * MM, width: el.w * MM, height: el.h * MM });
      break;
    }
  }
}

export async function buildBookletPdf(exam: Exam, code: BookletCode, order: Question[], showCode: boolean): Promise<Uint8Array> {
  const ctx = await newDoc(`${exam.name} — ${code} Kitapçığı`);
  const plan = computeLayout({ header: exam.header, layout: exam.layout, questions: order, bookletCode: code, showCode });
  const ids = order.map((q) => q.imageBlobId);
  if (exam.header.logoBlobId) ids.push(exam.header.logoBlobId);
  drawPlan(ctx, plan, await embedImages(ctx, ids));
  return ctx.doc.save();
}

export async function buildAnswerKeyPdf(exam: Exam, booklets: BookletResult<Question>[]): Promise<Uint8Array> {
  const ctx = await newDoc(`${exam.name} — Cevap Anahtarı`);
  const m = 15;
  const W = PAGE_W - 2 * m;
  const bottom = PAGE_H - m - 6;
  let page = ctx.doc.addPage([PAGE_W * MM, PAGE_H * MM]);
  let y = m;
  const pages: PDFPage[] = [page];
  const T = (x: number, yy: number, w: number, text: string, sizePt: number, o: { bold?: boolean; align?: 'left' | 'center' | 'right'; muted?: boolean } = {}) =>
    drawText(ctx, page, { x, y: yy, w, text, sizePt, bold: o.bold, align: o.align ?? 'left', muted: o.muted });
  const rect = (x: number, yy: number, w: number, h: number, fill?: boolean) =>
    page.drawRectangle({
      x: x * MM,
      y: (PAGE_H - yy - h) * MM,
      width: w * MM,
      height: h * MM,
      borderWidth: 0.25 * MM,
      borderColor: LIGHT,
      color: fill ? rgb(0.95, 0.95, 0.98) : undefined,
    });
  const ensure = (h: number) => {
    if (y + h > bottom) {
      page = ctx.doc.addPage([PAGE_W * MM, PAGE_H * MM]);
      pages.push(page);
      y = m;
      return true;
    }
    return false;
  };

  // Başlık
  T(m, y, W, 'CEVAP ANAHTARI', 16, { bold: true });
  y += 8;
  const sub = [exam.header.school, exam.header.title || exam.name, exam.header.subject, exam.header.grade, exam.header.date]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join('  •  ');
  T(m, y, W, sub || exam.name, 9, { muted: true });
  y += 8;

  // Her kitapçık için kompakt cevap ızgarası
  const perRow = 5;
  const cellW = W / perRow;
  const rowH = 7;
  for (const b of booklets) {
    ensure(14 + rowH);
    T(m, y, W, `${b.code} Kitapçığı`, 12, { bold: true });
    y += 7;
    for (let i = 0; i < b.order.length; i += perRow) {
      ensure(rowH);
      for (let k = 0; k < perRow && i + k < b.order.length; k++) {
        const q = b.order[i + k];
        const x = m + k * cellW;
        rect(x, y, cellW, rowH, true);
        T(x + 2, y + 1.6, 12, `${i + k + 1}.`, 9.5, { bold: true });
        T(x + 14, y + 1.6, cellW - 16, q.answer ?? '—', 10, { bold: !!q.answer, muted: !q.answer });
      }
      y += rowH;
    }
    y += 6;
  }

  // Eşleştirme tablosu
  if (booklets.length > 1) {
    const rows = mappingTable(booklets);
    const codes = booklets.map((b) => b.code);
    const colW = Math.min(26, W / (codes.length + 1));
    const head = () => {
      codes.forEach((c, i) => {
        rect(m + i * colW, y, colW, 7, true);
        T(m + i * colW, y + 1.8, colW, `${c} no`, 9, { bold: true, align: 'center' });
      });
      rect(m + codes.length * colW, y, colW, 7, true);
      T(m + codes.length * colW, y + 1.8, colW, 'Cevap', 9, { bold: true, align: 'center' });
      y += 7;
    };
    ensure(20);
    T(m, y, W, 'Kitapçık Eşleştirme Tablosu', 12, { bold: true });
    y += 6;
    T(m, y, W, 'Her satır aynı soruyu gösterir: A kitapçığındaki numarası ve diğer kitapçıklardaki karşılığı.', 8, { muted: true });
    y += 6;
    head();
    for (const r of rows) {
      if (ensure(6)) head();
      codes.forEach((c, i) => {
        rect(m + i * colW, y, colW, 6);
        T(m + i * colW, y + 1.4, colW, String(r.numbers[c] ?? ''), 9, { align: 'center' });
      });
      rect(m + codes.length * colW, y, colW, 6);
      T(m + codes.length * colW, y + 1.4, colW, r.answer ?? '—', 9, { bold: !!r.answer, align: 'center', muted: !r.answer });
      y += 6;
    }
  }

  pages.forEach((p, i) =>
    drawText(ctx, p, {
      x: m,
      y: PAGE_H - m,
      w: W,
      text: `Cevap Anahtarı  •  Sayfa ${i + 1} / ${pages.length}  •  "—" cevabı girilmemiş soru`,
      sizePt: 7,
      align: 'center',
      muted: true,
    }),
  );
  return ctx.doc.save();
}

export interface ExportOptions {
  codes: BookletCode[];
  includeKey: boolean;
  prefix: string;
}

export interface ExportFile {
  name: string;
  bytes: Uint8Array;
}

export async function exportExam(exam: Exam, opts: ExportOptions, onProgress?: (msg: string) => void): Promise<ExportFile[]> {
  const booklets = buildBooklets(exam.questions, exam.booklets.seed, opts.codes);
  const showCode = booklets.length > 1;
  const prefix = slugify(opts.prefix) || 'sinav';
  const files: ExportFile[] = [];
  for (const b of booklets) {
    onProgress?.(`${b.code} kitapçığı hazırlanıyor…`);
    files.push({ name: `${prefix}-${b.code}.pdf`, bytes: await buildBookletPdf(exam, b.code, b.order, showCode) });
  }
  if (opts.includeKey) {
    onProgress?.('Cevap anahtarı hazırlanıyor…');
    files.push({ name: `${prefix}-cevap-anahtari.pdf`, bytes: await buildAnswerKeyPdf(exam, booklets) });
  }
  return files;
}

export async function zipFiles(files: ExportFile[]): Promise<Blob> {
  const zip = new JSZip();
  files.forEach((f) => zip.file(f.name, f.bytes));
  return zip.generateAsync({ type: 'blob' });
}
