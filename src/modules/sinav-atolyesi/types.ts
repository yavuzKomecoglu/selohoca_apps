export type BookletCode = 'A' | 'B' | 'C' | 'D';
export const BOOKLET_CODES: BookletCode[] = ['A', 'B', 'C', 'D'];

export type AnswerOption = 'A' | 'B' | 'C' | 'D' | 'E';
export const ANSWER_OPTIONS: AnswerOption[] = ['A', 'B', 'C', 'D', 'E'];

export type Rotation = 0 | 90 | 180 | 270;
export type BreakBefore = 'none' | 'column' | 'page';
export type NumberStyle = '1.' | '1)' | 'Soru 1';

/** Normalize (0–1) dikdörtgen: [x, y, w, h], sol üst köşe orijin. */
export type NormRect = [number, number, number, number];

export interface Question {
  /** Kalıcı kimlik. Görünen numara buradan değil, sıradan türetilir. */
  id: string;
  /** İlk alınan (kırpılmış) PNG. Hiç değişmez. */
  originalBlobId: string;
  /** Düzenlemeler (kırp, döndür, trim) uygulanmış, kullanılan PNG. */
  imageBlobId: string;
  widthPx: number;
  heightPx: number;
  /** Kaynak çözünürlüğü — baskı boyutu hesabında kullanılır. */
  dpi: number;
  trim: boolean;
  /** Arka planı temizle (zemin → beyaz). Eski kayıtlarda yok → false. */
  cleanBg?: boolean;
  /** Kaynaktaki soru numarasını sil. */
  removeNumber?: boolean;
  /** Son işlemde kaynaktaki numara bulunup silindi mi (bilgi amaçlı). */
  numberRemoved?: boolean;
  rotation: Rotation;
  /** Orijinal görsel üzerinde ek kırpma (normalize). */
  crop: NormRect | null;
  answer: AnswerOption | null;
  /** 1 = doğal boyut (sütun genişliğiyle sınırlı). */
  scale: number;
  fullWidth: boolean;
  solutionSpaceMm: number;
  breakBefore: BreakBefore;
  /** Önceki soruyla aynı blokta kalır (kitapçık karıştırmada birlikte hareket eder). */
  linkedToPrev: boolean;
  source?: { fileName: string; page: number; rect: NormRect };
}

export interface ExamHeader {
  school: string;
  title: string;
  subject: string;
  grade: string;
  date: string;
  duration: string;
  showNameFields: boolean;
  showBookletCode: boolean;
  logoBlobId?: string;
  logoWidthPx?: number;
  logoHeightPx?: number;
}

export interface LayoutSettings {
  columns: 1 | 2;
  marginMm: number;
  columnGapMm: number;
  questionGapMm: number;
  columnDivider: boolean;
  numberStyle: NumberStyle;
  numberFontPt: number;
  optionCount: 4 | 5;
}

export interface Exam {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  header: ExamHeader;
  layout: LayoutSettings;
  /** Dizi sırası = A kitapçığı sırası. */
  questions: Question[];
  booklets: { seed: number; codes: BookletCode[] };
}

export interface ExamSummary {
  id: string;
  name: string;
  updatedAt: number;
  questionCount: number;
}
