/**
 * PDF.js yardımcıları: PDF açma, sayfa render, bölge kırpma.
 *
 * Koordinat sistemi: Seçimler, sayfanın (PDF rotasyonu uygulanmış) görünür alanına göre
 * normalize [x, y, w, h] (0–1, sol üst köşe orijin) olarak tutulur. Böylece zoom ve
 * devicePixelRatio'dan bağımsızdır. Kırpım, aynı viewport yüksek ölçekte (dpi/72)
 * yeniden render edilerek alınır — ekran görüntüsü KULLANILMAZ.
 */
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { NormRect } from '../types';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export type { PDFDocumentProxy, PDFPageProxy };

export async function openPdf(file: File): Promise<PDFDocumentProxy> {
  const data = new Uint8Array(await file.arrayBuffer());
  try {
    return await pdfjs.getDocument({ data }).promise;
  } catch (e) {
    const name = (e as { name?: string })?.name;
    if (name === 'PasswordException') throw new Error('Bu PDF şifreli. Şifresiz bir kopyasını deneyin.');
    throw new Error('Bu PDF açılamadı. Dosya bozuk ya da desteklenmeyen bir biçimde olabilir.');
  }
}

/** Sayfayı verilen CSS genişliğinde, ekran yoğunluğuna uygun netlikte çizer. */
export function renderPage(page: PDFPageProxy, canvas: HTMLCanvasElement, cssWidth: number): RenderTask {
  const base = page.getViewport({ scale: 1 });
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const scale = (cssWidth / base.width) * dpr;
  const viewport = page.getViewport({ scale });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${(cssWidth * base.height) / base.width}px`;
  return page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport });
}

export function pageAspect(page: PDFPageProxy): number {
  const v = page.getViewport({ scale: 1 });
  return v.height / v.width;
}

/** Seçili bölgeyi verilen DPI'da render eder. */
export async function renderRegion(page: PDFPageProxy, rect: NormRect, dpi: number): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale: dpi / 72 });
  const [x, y, w, h] = rect;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * viewport.width));
  canvas.height = Math.max(1, Math.round(h * viewport.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
    transform: [1, 0, 0, 1, -x * viewport.width, -y * viewport.height],
  }).promise;
  return canvas;
}
