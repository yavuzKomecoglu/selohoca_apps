/**
 * Yerel depolama katmanı (IndexedDB, idb-keyval).
 * - "exams" store: Exam JSON'ları (görsel içermez)
 * - "blobs" store: PNG görseller (soru görselleri, logolar)
 *
 * İleride bir sunucuya geçilirse yalnızca bu dosyanın değiştirilmesi yeterli olmalı.
 */
import { createStore, get, set, del, values, keys, getMany } from 'idb-keyval';
import type { Exam, ExamSummary } from '../modules/sinav-atolyesi/types';
import { uid } from './id';

const examStore = createStore('selohoca-exams', 'exams');
const blobStore = createStore('selohoca-blobs', 'blobs');

// ---------- Sınavlar ----------

export async function listExams(): Promise<ExamSummary[]> {
  const all = (await values(examStore)) as Exam[];
  return all
    .map((e) => ({ id: e.id, name: e.name, updatedAt: e.updatedAt, questionCount: e.questions.length }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getExam(id: string): Promise<Exam | undefined> {
  return get(id, examStore);
}

export async function getAllExams(): Promise<Exam[]> {
  return (await values(examStore)) as Exam[];
}

export async function saveExam(exam: Exam): Promise<void> {
  await set(exam.id, exam, examStore);
}

export async function deleteExam(id: string): Promise<void> {
  await del(id, examStore);
  await collectGarbage();
}

// ---------- Görseller ----------

const urlCache = new Map<string, string>();
const blobCache = new Map<string, Blob>();

export async function putBlob(blob: Blob, id = uid()): Promise<string> {
  await set(id, blob, blobStore);
  blobCache.set(id, blob);
  return id;
}

export async function getBlob(id: string): Promise<Blob | undefined> {
  const cached = blobCache.get(id);
  if (cached) return cached;
  const b = (await get(id, blobStore)) as Blob | undefined;
  if (b) blobCache.set(id, b);
  return b;
}

export async function getBlobs(ids: string[]): Promise<(Blob | undefined)[]> {
  const missing = ids.filter((id) => !blobCache.has(id));
  if (missing.length) {
    const got = (await getMany(missing, blobStore)) as (Blob | undefined)[];
    missing.forEach((id, i) => got[i] && blobCache.set(id, got[i]!));
  }
  return ids.map((id) => blobCache.get(id));
}

export async function getBlobUrl(id: string): Promise<string | undefined> {
  const c = urlCache.get(id);
  if (c) return c;
  const b = await getBlob(id);
  if (!b) return undefined;
  const url = URL.createObjectURL(b);
  urlCache.set(id, url);
  return url;
}

export function peekBlobUrl(id: string): string | undefined {
  return urlCache.get(id);
}

/** Hiçbir sınavın referans vermediği görselleri siler. */
export async function collectGarbage(): Promise<number> {
  const exams = await getAllExams();
  const used = new Set<string>();
  for (const e of exams) {
    if (e.header.logoBlobId) used.add(e.header.logoBlobId);
    for (const q of e.questions) {
      used.add(q.originalBlobId);
      used.add(q.imageBlobId);
    }
  }
  const all = (await keys(blobStore)) as string[];
  let removed = 0;
  for (const k of all) {
    if (!used.has(k)) {
      await del(k, blobStore);
      blobCache.delete(k);
      const u = urlCache.get(k);
      if (u) URL.revokeObjectURL(u);
      urlCache.delete(k);
      removed++;
    }
  }
  return removed;
}

// ---------- Tercihler ----------

const PREF_KEY = 'selohoca:last-template';

export function saveTemplate(t: Pick<Exam, 'header' | 'layout'>) {
  try {
    const { logoBlobId: _l, logoWidthPx: _w, logoHeightPx: _h, ...header } = t.header;
    localStorage.setItem(PREF_KEY, JSON.stringify({ header, layout: t.layout }));
  } catch {
    /* yok say */
  }
}

export function loadTemplate(): Pick<Exam, 'header' | 'layout'> | undefined {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}
