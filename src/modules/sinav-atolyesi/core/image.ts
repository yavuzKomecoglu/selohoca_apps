/**
 * Görsel işleme: kırpma, döndürme, beyaz kenar temizleme (auto-trim).
 * Orijinal görsel asla değiştirilmez; her düzenleme orijinalden yeniden üretilir.
 */
import type { NormRect, Rotation } from '../types';

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Beyaz olmayan piksellerin sınırını bulur (saf fonksiyon).
 * @param threshold Gri değer bu eşiğin altındaysa "mürekkep" sayılır.
 * @returns null → görsel tamamen beyaz.
 */
export function findTrimBounds(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  threshold = 235,
  pad = 8,
): Bounds | null {
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 0; x < w; x++) {
      const i = row + x * 4;
      const a = data[i + 3] / 255;
      // Şeffaf pikseller beyaz kabul edilir
      const gray = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) * a + 255 * (1 - a);
      if (gray < threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const x0 = Math.max(0, minX - pad);
  const y0 = Math.max(0, minY - pad);
  const x1 = Math.min(w, maxX + 1 + pad);
  const y1 = Math.min(h, maxY + 1 + pad);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Görsel oluşturulamadı'))), 'image/png'),
  );
}

export async function loadBitmap(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(blob);
}

function whiteCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  return [c, ctx];
}

export function trimCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = src.getContext('2d', { willReadFrequently: true })!;
  const { data } = ctx.getImageData(0, 0, src.width, src.height);
  const b = findTrimBounds(data, src.width, src.height, 235, Math.max(6, Math.round(src.width / 150)));
  if (!b || (b.w === src.width && b.h === src.height)) return src;
  const [out, octx] = whiteCanvas(b.w, b.h);
  octx.drawImage(src, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
  return out;
}

export interface ProcessOptions {
  rotation: Rotation;
  crop: NormRect | null;
  trim: boolean;
}

export interface ProcessedImage {
  blob: Blob;
  width: number;
  height: number;
}

/** Orijinalden kırp → döndür → kenar temizle. */
export async function processImage(original: Blob, opts: ProcessOptions): Promise<ProcessedImage> {
  const bmp = await loadBitmap(original);
  let sx = 0;
  let sy = 0;
  let sw = bmp.width;
  let sh = bmp.height;
  if (opts.crop) {
    const [x, y, w, h] = opts.crop;
    sx = Math.round(x * bmp.width);
    sy = Math.round(y * bmp.height);
    sw = Math.max(1, Math.round(w * bmp.width));
    sh = Math.max(1, Math.round(h * bmp.height));
  }
  const rot = opts.rotation;
  const swap = rot === 90 || rot === 270;
  const [c, ctx] = whiteCanvas(swap ? sh : sw, swap ? sw : sh);
  ctx.save();
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.drawImage(bmp, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
  ctx.restore();
  bmp.close();
  const out = opts.trim ? trimCanvas(c) : c;
  return { blob: await canvasToPng(out), width: out.width, height: out.height };
}

const MAX_SIDE = 5000;

/** Yüklenen/yapıştırılan dosyayı beyaz zeminli PNG'ye dönüştürür (çok büyükse küçültür). */
export async function normalizeImage(file: Blob): Promise<ProcessedImage> {
  let bmp: ImageBitmap;
  try {
    bmp = await loadBitmap(file);
  } catch {
    throw new Error('Görsel okunamadı. PNG, JPEG veya WebP deneyin.');
  }
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const [c, ctx] = whiteCanvas(bmp.width * k, bmp.height * k);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return { blob: await canvasToPng(c), width: c.width, height: c.height };
}

export function isImageFile(f: File) {
  return /^image\/(png|jpe?g|webp|gif|bmp)$/i.test(f.type);
}

export function isPdfFile(f: File) {
  return f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
}
