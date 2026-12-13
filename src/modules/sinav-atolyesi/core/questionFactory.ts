/**
 * Görsel/PDF kaynağından Question nesnesi üretir ve düzenlemeleri yeniden uygular.
 */
import { getBlob, putBlob } from '../../../lib/db';
import { IMAGE_DEFAULT_DPI, createQuestion } from '../defaults';
import { uid } from '../../../lib/id';
import { canvasToPng, normalizeImage, processImage, trimCanvas } from './image';
import type { Question } from '../types';

export async function questionFromImage(file: Blob, opts: { trim?: boolean; dpi?: number } = {}): Promise<Question> {
  const norm = await normalizeImage(file);
  const originalBlobId = await putBlob(norm.blob);
  const trim = opts.trim ?? true;
  let img = norm;
  let blobId = originalBlobId;
  if (trim) {
    img = await processImage(norm.blob, { rotation: 0, crop: null, trim: true });
    blobId = await putBlob(img.blob);
  }
  return createQuestion({ blobId, originalBlobId, widthPx: img.width, heightPx: img.height, dpi: opts.dpi ?? IMAGE_DEFAULT_DPI, trim });
}

export async function questionFromCanvas(
  canvas: HTMLCanvasElement,
  opts: { trim: boolean; dpi: number; source?: Question['source'] },
): Promise<Question> {
  const originalBlobId = await putBlob(await canvasToPng(canvas));
  let out = canvas;
  let blobId = originalBlobId;
  if (opts.trim) {
    out = trimCanvas(canvas);
    if (out !== canvas) blobId = await putBlob(await canvasToPng(out));
  }
  return createQuestion({ blobId, originalBlobId, widthPx: out.width, heightPx: out.height, dpi: opts.dpi, trim: opts.trim, source: opts.source });
}

/** Sorunun düzenleme ayarlarını orijinal görsele yeniden uygular. */
export async function reprocess(q: Pick<Question, 'originalBlobId' | 'rotation' | 'crop' | 'trim'>): Promise<Pick<Question, 'imageBlobId' | 'widthPx' | 'heightPx'>> {
  const orig = await getBlob(q.originalBlobId);
  if (!orig) throw new Error('Orijinal görsel bulunamadı');
  if (!q.trim && !q.crop && q.rotation === 0) {
    const bmp = await createImageBitmap(orig);
    const r = { imageBlobId: q.originalBlobId, widthPx: bmp.width, heightPx: bmp.height };
    bmp.close();
    return r;
  }
  const r = await processImage(orig, q);
  return { imageBlobId: await putBlob(r.blob), widthPx: r.width, heightPx: r.height };
}

export function cloneQuestion(q: Question): Question {
  return { ...q, id: uid() };
}
