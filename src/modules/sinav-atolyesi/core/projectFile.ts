/**
 * Proje dosyası (.selo.json): sınav + tüm görselleri tek dosyada taşır.
 * Yedekleme ve başka cihaza aktarma için.
 */
import { getBlob, putBlob, saveExam } from '../../../lib/db';
import { blobToDataUrl, dataUrlToBlob } from '../../../lib/download';
import { uid } from '../../../lib/id';
import type { Exam } from '../types';

export const PROJECT_FORMAT = 'selohoca-sinav';
export const PROJECT_VERSION = 1;

interface ProjectFile {
  format: typeof PROJECT_FORMAT;
  version: number;
  exportedAt: string;
  exam: Exam;
  blobs: Record<string, string>;
}

function blobIds(exam: Exam): string[] {
  const ids = new Set<string>();
  if (exam.header.logoBlobId) ids.add(exam.header.logoBlobId);
  exam.questions.forEach((q) => {
    ids.add(q.originalBlobId);
    ids.add(q.imageBlobId);
  });
  return [...ids];
}

export async function exportProject(exam: Exam): Promise<Blob> {
  const blobs: Record<string, string> = {};
  for (const id of blobIds(exam)) {
    const b = await getBlob(id);
    if (b) blobs[id] = await blobToDataUrl(b);
  }
  const file: ProjectFile = { format: PROJECT_FORMAT, version: PROJECT_VERSION, exportedAt: new Date().toISOString(), exam, blobs };
  return new Blob([JSON.stringify(file)], { type: 'application/json' });
}

export async function importProject(file: File): Promise<Exam> {
  let data: ProjectFile;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('Dosya okunamadı. Geçerli bir .selo.json dosyası seçin.');
  }
  if (data?.format !== PROJECT_FORMAT || !data.exam) throw new Error('Bu bir Selo Hoca sınav dosyası değil.');
  if (data.version > PROJECT_VERSION) throw new Error('Bu dosya uygulamanın daha yeni bir sürümüyle oluşturulmuş.');
  for (const [id, url] of Object.entries(data.blobs ?? {})) {
    await putBlob(await dataUrlToBlob(url), id);
  }
  const now = Date.now();
  const exam: Exam = { ...data.exam, id: uid(), createdAt: now, updatedAt: now };
  await saveExam(exam);
  return exam;
}
