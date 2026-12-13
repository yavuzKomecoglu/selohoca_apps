/**
 * Mizanpaj motoru — saf fonksiyon.
 *
 * computeLayout() bir sınavı (belirli bir kitapçık sırasıyla) A4 sayfalarına yerleştirir ve
 * mm cinsinden çizim öğeleri üretir. HTML önizleme (A4Preview) ve PDF üretici (pdfExport)
 * AYNI planı çizer; sayfalama başka hiçbir yerde yapılmaz.
 *
 * Koordinatlar: mm, sayfanın sol üst köşesi orijin, y aşağı doğru artar.
 */
import type { BookletCode, ExamHeader, LayoutSettings, NumberStyle, Question } from '../types';

export const PAGE_W = 210;
export const PAGE_H = 297;
export const PT_TO_MM = 25.4 / 72;
export const FOOTER_H = 7;
/** Metnin üst kenarından taban çizgisine oran (Noto Sans, line-height 1). */
export const BASELINE_RATIO = 0.88;
const EPS = 0.01;

export type Align = 'left' | 'center' | 'right';

export type PlanEl =
  | { kind: 'text'; x: number; y: number; w: number; text: string; sizePt: number; bold?: boolean; align: Align; muted?: boolean }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; width: number; muted?: boolean }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; width: number }
  | { kind: 'logo'; blobId: string; x: number; y: number; w: number; h: number }
  | {
      kind: 'question';
      questionId: string;
      number: number;
      blobId: string;
      x: number;
      y: number;
      w: number;
      h: number;
      /** Numara + görsel + çözüm boşluğu dahil kutu (seçim vurgusu için). */
      box: { x: number; y: number; w: number; h: number };
      overflow: boolean;
    };

export interface PlanPage {
  els: PlanEl[];
}

export interface LayoutPlan {
  pages: PlanPage[];
  /** Sayfaya sığmadığı için otomatik küçültülen sorular. */
  overflowIds: string[];
  /** Soru kimliği → görünen numara */
  numbers: Record<string, number>;
}

export interface LayoutInput {
  header: ExamHeader;
  layout: LayoutSettings;
  questions: Question[];
  bookletCode: BookletCode;
  showCode: boolean;
}

export function formatNumber(n: number, style: NumberStyle): string {
  if (style === '1)') return `${n})`;
  if (style === 'Soru 1') return `Soru ${n}`;
  return `${n}.`;
}

export function numberColumnWidth(l: LayoutSettings): number {
  return l.numberStyle === 'Soru 1' ? l.numberFontPt * 1.45 : l.numberFontPt * 0.68;
}

const lineH = (pt: number) => pt * PT_TO_MM * 1.3;

export interface HeaderBlock {
  els: PlanEl[];
  height: number;
}

export function buildFirstHeader(h: ExamHeader, l: LayoutSettings, code: BookletCode, showCode: boolean): HeaderBlock {
  const m = l.marginMm;
  const x0 = m;
  const y0 = m;
  const w = PAGE_W - 2 * m;
  const pad = 3;
  const els: PlanEl[] = [];

  const lines: { text: string; pt: number; bold: boolean }[] = [];
  if (h.school.trim()) lines.push({ text: h.school.trim(), pt: 9.5, bold: true });
  lines.push({ text: h.title.trim() || ' ', pt: 13, bold: true });
  const info = [
    h.subject.trim() && `Ders: ${h.subject.trim()}`,
    h.grade.trim() && `Sınıf: ${h.grade.trim()}`,
    h.date.trim() && `Tarih: ${h.date.trim()}`,
    h.duration.trim() && `Süre: ${h.duration.trim()}`,
  ].filter(Boolean) as string[];
  if (info.length) lines.push({ text: info.join('   •   '), pt: 8.5, bold: false });

  const textH = lines.reduce((s, ln) => s + lineH(ln.pt), 0);
  const hasLogo = !!h.logoBlobId && !!h.logoWidthPx && !!h.logoHeightPx;
  const codeOn = showCode && h.showBookletCode;
  const bandH = Math.max(textH + pad * 2, hasLogo || codeOn ? 20 : 0);

  let leftInset = 0;
  if (hasLogo) {
    const maxS = bandH - 4;
    const ratio = h.logoWidthPx! / h.logoHeightPx!;
    const lw = ratio >= 1 ? Math.min(maxS * 1.6, maxS * ratio) : maxS * ratio;
    const lh = lw / ratio;
    els.push({ kind: 'logo', blobId: h.logoBlobId!, x: x0 + 3, y: y0 + (bandH - lh) / 2, w: lw, h: lh });
    leftInset = lw + 4;
  }
  const codeW = 17;
  const rightInset = codeOn ? codeW + 4 : 0;
  // Metni ortalarken iki yanı eşit tutalım ki başlık kağıdın ortasında dursun.
  const inset = Math.max(leftInset, rightInset);
  let ty = y0 + (bandH - textH) / 2;
  for (const ln of lines) {
    const lh = lineH(ln.pt);
    els.push({
      kind: 'text',
      x: x0 + inset + 2,
      y: ty + (lh - ln.pt * PT_TO_MM) / 2,
      w: w - 2 * inset - 4,
      text: ln.text,
      sizePt: ln.pt,
      bold: ln.bold,
      align: 'center',
    });
    ty += lh;
  }
  if (codeOn) {
    const bx = x0 + w - codeW - 3;
    const by = y0 + (bandH - 15) / 2;
    els.push({ kind: 'rect', x: bx, y: by, w: codeW, h: 15, width: 0.4 });
    els.push({ kind: 'text', x: bx, y: by + 1.6, w: codeW, text: 'KİTAPÇIK', sizePt: 5.5, bold: true, align: 'center', muted: true });
    els.push({ kind: 'text', x: bx, y: by + 5, w: codeW, text: code, sizePt: 20, bold: true, align: 'center' });
  }

  let totalH = bandH;
  if (h.showNameFields) {
    const rowH = 8;
    const ry = y0 + bandH;
    els.push({ kind: 'line', x1: x0, y1: ry, x2: x0 + w, y2: ry, width: 0.25 });
    const cells: [string, number][] = [
      ['Adı Soyadı:', 0],
      ['Numarası:', 0.5],
      ['Sınıfı:', 0.7],
      ['Puan:', 0.85],
    ];
    cells.forEach(([label, f], i) => {
      const cx = x0 + w * f;
      if (i > 0) els.push({ kind: 'line', x1: cx, y1: ry, x2: cx, y2: ry + rowH, width: 0.25 });
      els.push({ kind: 'text', x: cx + 2, y: ry + (rowH - 8 * PT_TO_MM) / 2, w: 30, text: label, sizePt: 8, bold: true, align: 'left' });
    });
    totalH += rowH;
  }
  els.push({ kind: 'rect', x: x0, y: y0, w, h: totalH, width: 0.4 });
  return { els, height: totalH + 4 };
}

export function buildContHeader(h: ExamHeader, l: LayoutSettings, code: BookletCode, showCode: boolean): HeaderBlock {
  const m = l.marginMm;
  const w = PAGE_W - 2 * m;
  const els: PlanEl[] = [];
  const pt = 7.5;
  const title = [h.title.trim(), h.subject.trim()].filter(Boolean).join(' — ');
  els.push({ kind: 'text', x: m, y: m, w: w * 0.75, text: title || ' ', sizePt: pt, align: 'left', muted: true });
  if (showCode && h.showBookletCode) {
    els.push({ kind: 'text', x: m + w * 0.5, y: m, w: w * 0.5, text: `${code} Kitapçığı`, sizePt: pt, bold: true, align: 'right' });
  }
  els.push({ kind: 'line', x1: m, y1: m + 4.2, x2: m + w, y2: m + 4.2, width: 0.25, muted: true });
  return { els, height: 8 };
}

export function computeLayout(inp: LayoutInput): LayoutPlan {
  const { header, layout: l, questions, bookletCode, showCode } = inp;
  const m = l.marginMm;
  const contentW = PAGE_W - 2 * m;
  const cols = l.columns;
  const colW = cols === 2 ? (contentW - l.columnGapMm) / 2 : contentW;
  const colX = [m, m + colW + l.columnGapMm];
  const bottom = PAGE_H - m - FOOTER_H;
  const gap = l.questionGapMm;
  const numW = numberColumnWidth(l);
  const numH = l.numberFontPt * PT_TO_MM * 1.2;

  const first = buildFirstHeader(header, l, bookletCode, showCode);
  const cont = buildContHeader(header, l, bookletCode, showCode);
  const freshColH = bottom - (m + cont.height);

  const pages: PlanPage[] = [];
  const overflowIds: string[] = [];
  const numbers: Record<string, number> = {};

  let page!: PlanPage;
  let top = 0;
  let colY = [0, 0];
  let c = 0;
  let regionTop = 0;
  let pageHasContent = false;
  let col1Used = false;

  const closeRegion = (toBottom: boolean) => {
    if (!page || cols !== 2 || !l.columnDivider || !col1Used) return;
    const end = toBottom ? bottom : Math.max(colY[0], colY[1]) - gap;
    const x = m + colW + l.columnGapMm / 2;
    if (end > regionTop) page.els.push({ kind: 'line', x1: x, y1: regionTop, x2: x, y2: end, width: 0.2, muted: true });
  };

  const newPage = () => {
    closeRegion(true);
    const isFirst = pages.length === 0;
    page = { els: [...(isFirst ? first.els : cont.els)] };
    pages.push(page);
    top = m + (isFirst ? first.height : cont.height);
    regionTop = top;
    colY = [top, top];
    c = 0;
    pageHasContent = false;
    col1Used = false;
  };

  newPage();

  questions.forEach((q, i) => {
    const n = i + 1;
    numbers[q.id] = n;
    const wide = q.fullWidth && cols === 2;

    // Manuel geçişler (boş sayfa/sütun üretmez)
    if (q.breakBefore === 'page' && pageHasContent) newPage();
    else if (q.breakBefore === 'column' && pageHasContent) {
      if (cols === 2 && c === 0 && colY[0] > regionTop && !wide) c = 1;
      else if (!(c === 0 && colY[0] === regionTop)) newPage();
    }

    // Boyut: görsel önce doğal boyutuyla (sütuna sığdırılmış + ölçek) hesaplanır
    const avail = (wide ? contentW : colW) - numW;
    const natural = (q.widthPx / q.dpi) * 25.4;
    let imgW = Math.min(Math.min(natural, avail) * q.scale, avail);
    let imgH = (imgW * q.heightPx) / q.widthPx;
    let sol = q.solutionSpaceMm;
    let overflow = false;
    /** Kutuyu verilen yüksekliğe sığacak şekilde küçültür (sessiz kırpma yok). */
    const shrinkTo = (maxH: number) => {
      overflow = true;
      sol = Math.min(sol, maxH * 0.4);
      imgH = Math.max(10, maxH - sol - EPS);
      imgW = (imgH * q.widthPx) / q.heightPx;
      if (imgW > avail) {
        imgW = avail;
        imgH = (imgW * q.heightPx) / q.widthPx;
      }
    };
    const boxHeight = () => Math.max(imgH, numH) + sol;
    if (boxHeight() > freshColH) shrinkTo(freshColH);
    // Sayfa henüz boşsa (ör. antetli ilk sayfa) soruyu bir sonraki sayfaya atmak yerine buraya sığdır
    if (!pageHasContent && boxHeight() > bottom - top + EPS) shrinkTo(bottom - top);
    const boxH = boxHeight();
    if (overflow) overflowIds.push(q.id);

    let x: number;
    let y: number;
    let boxW: number;
    if (wide) {
      y = Math.max(colY[0], colY[1]);
      if (y + boxH > bottom + EPS) {
        newPage();
        y = top;
      } else {
        closeRegion(false);
      }
      x = m;
      boxW = contentW;
      regionTop = y + boxH + gap;
      colY = [regionTop, regionTop];
      c = 0;
      col1Used = false;
    } else {
      while (colY[c] + boxH > bottom + EPS) {
        if (cols === 2 && c === 0) c = 1;
        else newPage();
      }
      x = colX[c];
      y = colY[c];
      boxW = colW;
      colY[c] = y + boxH + gap;
      if (c === 1) col1Used = true;
    }
    pageHasContent = true;

    page.els.push({
      kind: 'text',
      x,
      y: y + 0.3,
      w: numW,
      text: formatNumber(n, l.numberStyle),
      sizePt: l.numberFontPt,
      bold: true,
      align: 'left',
    });
    page.els.push({
      kind: 'question',
      questionId: q.id,
      number: n,
      blobId: q.imageBlobId,
      x: x + numW,
      y,
      w: imgW,
      h: imgH,
      box: { x, y, w: boxW, h: boxH },
      overflow,
    });
  });

  // Son sayfanın sütun çizgisi içeriğin sonunda biter
  closeRegion(false);

  // Alt bilgi
  const total = pages.length;
  pages.forEach((p, i) => {
    const parts = [`Sayfa ${i + 1} / ${total}`];
    if (showCode && header.showBookletCode) parts.push(`${bookletCode} Kitapçığı`);
    p.els.push({
      kind: 'text',
      x: m,
      y: PAGE_H - m - 3,
      w: contentW,
      text: parts.join('  •  '),
      sizePt: 7.5,
      align: 'center',
      muted: true,
    });
  });

  return { pages, overflowIds, numbers };
}

/** Bir sorunun baskıdaki etkin çözünürlüğü (DPI). */
export function effectiveDpi(q: Question, printedWidthMm: number): number {
  if (printedWidthMm <= 0) return q.dpi;
  return q.widthPx / (printedWidthMm / 25.4);
}
