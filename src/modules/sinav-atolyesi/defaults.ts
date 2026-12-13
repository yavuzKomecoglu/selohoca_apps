import type { Exam, ExamHeader, LayoutSettings, Question } from './types';
import { uid } from '../../lib/id';

export const LIMITS = {
  marginMm: [5, 30],
  columnGapMm: [0, 20],
  questionGapMm: [0, 30],
  solutionSpaceMm: [0, 150],
  scale: [0.3, 2],
  numberFontPt: [8, 16],
  maxQuestions: 200,
} as const;

export const PDF_CROP_DPI = 300;
export const IMAGE_DEFAULT_DPI = 150;
/** Bu DPI'nin altında baskı kalitesi uyarısı gösterilir. */
export const LOW_DPI_WARNING = 140;

export function defaultLayout(): LayoutSettings {
  return {
    columns: 2,
    marginMm: 12,
    columnGapMm: 8,
    questionGapMm: 4,
    columnDivider: true,
    numberStyle: '1.',
    numberFontPt: 11,
    optionCount: 5,
  };
}

export function defaultHeader(): ExamHeader {
  return {
    school: '',
    title: '',
    subject: '',
    grade: '',
    date: '',
    duration: '',
    showNameFields: true,
    showBookletCode: true,
  };
}

export function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

export function createExam(name: string, template?: Pick<Exam, 'header' | 'layout'>): Exam {
  const now = Date.now();
  const header = template ? { ...template.header } : defaultHeader();
  header.title = name;
  return {
    id: uid(),
    name,
    createdAt: now,
    updatedAt: now,
    header,
    layout: template ? { ...template.layout } : defaultLayout(),
    questions: [],
    booklets: { seed: newSeed(), codes: ['A', 'B'] },
  };
}

export function createQuestion(p: {
  blobId: string;
  widthPx: number;
  heightPx: number;
  dpi: number;
  originalBlobId?: string;
  trim?: boolean;
  cleanBg?: boolean;
  removeNumber?: boolean;
  numberRemoved?: boolean;
  source?: Question['source'];
}): Question {
  return {
    id: uid(),
    originalBlobId: p.originalBlobId ?? p.blobId,
    imageBlobId: p.blobId,
    widthPx: p.widthPx,
    heightPx: p.heightPx,
    dpi: p.dpi,
    trim: p.trim ?? true,
    cleanBg: p.cleanBg ?? false,
    removeNumber: p.removeNumber ?? false,
    numberRemoved: p.numberRemoved ?? false,
    rotation: 0,
    crop: null,
    answer: null,
    scale: 1,
    fullWidth: false,
    solutionSpaceMm: 0,
    breakBefore: 'none',
    linkedToPrev: false,
    source: p.source,
  };
}

export function clamp(v: number, [min, max]: readonly [number, number]): number {
  if (Number.isNaN(v)) return min;
  return Math.min(max, Math.max(min, v));
}
