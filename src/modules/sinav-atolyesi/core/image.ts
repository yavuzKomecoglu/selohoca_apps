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

export interface CleanOptions {
  /** Beyaz kenarları kırp */
  trim: boolean;
  /** Gri/renkli zemini ve lekeleri beyaza çek, soluk yazıyı koyulaştır */
  cleanBg?: boolean;
  /** Kaynaktaki soru numarasını sil */
  removeNumber?: boolean;
}

export interface ProcessOptions extends CleanOptions {
  rotation: Rotation;
  crop: NormRect | null;
}

export interface ProcessedImage {
  blob: Blob;
  width: number;
  height: number;
  /** Kaynaktaki soru numarası bulunup silindi mi */
  numberRemoved?: boolean;
}

/**
 * Arka plan temizleme (yerinde). Histogramdan zemin parlaklığını bulur, beyaz noktayı
 * zeminin biraz altına çeker (zemin → beyaz), çok açık renkleri tamamen beyaz yapar.
 * Saf veri fonksiyonu: test edilebilir.
 */
export function cleanBackgroundData(data: Uint8ClampedArray): boolean {
  const hist = new Uint32Array(256);
  const step = Math.max(1, Math.floor(data.length / 4 / 400_000)) * 4;
  for (let i = 0; i < data.length; i += step) {
    hist[(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) | 0]++;
  }
  // Zemin: açık tonlardaki en kalabalık parlaklık
  let bg = 255;
  let peak = 0;
  for (let v = 130; v < 256; v++) {
    const c = hist[v] + (hist[v - 1] ?? 0) + (hist[v + 1] ?? 0);
    if (c > peak) {
      peak = c;
      bg = v;
    }
  }
  if (peak === 0) return false;
  // Koyu uç: en koyu %0.5 (soluk yazıyı koyulaştırmak için), en fazla 70
  let total = 0;
  for (let v = 0; v < 256; v++) total += hist[v];
  let acc = 0;
  let black = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= total * 0.005) {
      black = Math.min(v, 70);
      break;
    }
  }
  const white = Math.max(black + 40, bg - 14);
  const k = 255 / (white - black);
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) lut[v] = (v - black) * k;
  for (let i = 0; i < data.length; i += 4) {
    const r = lut[data[i]];
    const g = lut[data[i + 1]];
    const b = lut[data[i + 2]];
    if (0.299 * r + 0.587 * g + 0.114 * b > 232) {
      data[i] = data[i + 1] = data[i + 2] = 255;
    } else {
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }
  }
  return true;
}

export function cleanBackground(c: HTMLCanvasElement) {
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  if (cleanBackgroundData(img.data)) ctx.putImageData(img, 0, 0);
}

/** Kırp → (zemin temizle) → (numara sil) → (kenar kırp). Girdi canvas'ı değiştirilebilir. */
export async function cleanCanvas(c: HTMLCanvasElement, opts: CleanOptions): Promise<{ canvas: HTMLCanvasElement; numberRemoved: boolean }> {
  if (opts.cleanBg) cleanBackground(c);
  let numberRemoved = false;
  if (opts.removeNumber) {
    const { removeLeadingNumber } = await import('./numberDetect');
    numberRemoved = await removeLeadingNumber(c);
  }
  return { canvas: opts.trim ? trimCanvas(c) : c, numberRemoved };
}

/**
 * Bir canvas içindeki içeriğin (mürekkebin) sınırlarını normalize olarak döndürür.
 * Seçimi soruya "oturtmak" (akıllı çerçeve) için kullanılır.
 */
export function contentRect(c: HTMLCanvasElement, padPx = 4): NormRect | null {
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  const copy = new Uint8ClampedArray(data);
  cleanBackgroundData(copy);
  const b = findTrimBounds(copy, c.width, c.height, 200, padPx);
  if (!b) return null;
  return [b.x / c.width, b.y / c.height, b.w / c.width, b.h / c.height];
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
  const { canvas: out, numberRemoved } = await cleanCanvas(c, opts);
  return { blob: await canvasToPng(out), width: out.width, height: out.height, numberRemoved };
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
