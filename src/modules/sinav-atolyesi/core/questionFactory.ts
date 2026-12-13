/**
 * Görsel/PDF kaynağından Question nesnesi üretir ve düzenlemeleri yeniden uygular.
 * İşlem hattı (her zaman orijinalden): kırp → döndür → zemin temizle → numara sil → kenar kırp
 */
import { getBlob, putBlob } from '../../../lib/db';
import { uid } from '../../../lib/id';
import { IMAGE_DEFAULT_DPI, createQuestion } from '../defaults';
import { canvasToPng, cleanCanvas, normalizeImage, processImage, type CleanOptions } from './image';
import type { Question } from '../types';

export async function questionFromImage(file: Blob, opts: CleanOptions & { dpi?: number }): Promise<Question> {
  const norm = await normalizeImage(file);
  const originalBlobId = await putBlob(norm.blob);
  const needs = opts.trim || opts.cleanBg || opts.removeNumber;
  let img: { blob: Blob; width: number; height: number; numberRemoved?: boolean } = norm;
  let blobId = originalBlobId;
  if (needs) {
    img = await processImage(norm.blob, { rotation: 0, crop: null, ...opts });
    blobId = await putBlob(img.blob);
  }
  return createQuestion({
    blobId,
    originalBlobId,
    widthPx: img.width,
    heightPx: img.height,
    dpi: opts.dpi ?? IMAGE_DEFAULT_DPI,
    trim: opts.trim,
    cleanBg: opts.cleanBg,
    removeNumber: opts.removeNumber,
    numberRemoved: img.numberRemoved,
  });
}

export async function questionFromCanvas(
  canvas: HTMLCanvasElement,
  opts: CleanOptions & { dpi: number; source?: Question['source'] },
): Promise<Question> {
  const originalBlobId = await putBlob(await canvasToPng(canvas));
  let blobId = originalBlobId;
  let out = canvas;
  let numberRemoved = false;
  if (opts.trim || opts.cleanBg || opts.removeNumber) {
    const r = await cleanCanvas(canvas, opts);
    out = r.canvas;
    numberRemoved = r.numberRemoved;
    blobId = await putBlob(await canvasToPng(out));
  }
  return createQuestion({
    blobId,
    originalBlobId,
    widthPx: out.width,
    heightPx: out.height,
    dpi: opts.dpi,
    trim: opts.trim,
    cleanBg: opts.cleanBg,
    removeNumber: opts.removeNumber,
    numberRemoved,
    source: opts.source,
  });
}

type EditFields = Pick<Question, 'originalBlobId' | 'rotation' | 'crop' | 'trim' | 'cleanBg' | 'removeNumber'>;

/** Sorunun düzenleme ayarlarını orijinal görsele yeniden uygular. */
export async function reprocess(q: EditFields): Promise<Pick<Question, 'imageBlobId' | 'widthPx' | 'heightPx' | 'numberRemoved'>> {
  const orig = await getBlob(q.originalBlobId);
  if (!orig) throw new Error('Orijinal görsel bulunamadı');
  if (!q.trim && !q.cleanBg && !q.removeNumber && !q.crop && q.rotation === 0) {
    const bmp = await createImageBitmap(orig);
    const r = { imageBlobId: q.originalBlobId, widthPx: bmp.width, heightPx: bmp.height, numberRemoved: false };
    bmp.close();
    return r;
  }
  const r = await processImage(orig, { rotation: q.rotation, crop: q.crop, trim: q.trim, cleanBg: q.cleanBg, removeNumber: q.removeNumber });
  return { imageBlobId: await putBlob(r.blob), widthPx: r.width, heightPx: r.height, numberRemoved: !!r.numberRemoved };
}

export function cloneQuestion(q: Question): Question {
  return { ...q, id: uid() };
}
