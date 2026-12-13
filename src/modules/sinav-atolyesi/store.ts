/**
 * Editör durumu (zustand).
 * - Tek açık sınav, seçili soru, önizleme kitapçığı
 * - Geri al / yinele: Exam JSON anlık görüntüleri (görseller ayrı tutulduğu için hafif)
 * - Otomatik kayıt: değişiklikten 400 ms sonra IndexedDB'ye yazılır
 */
import { create } from 'zustand';
import { getExam, saveExam, saveTemplate } from '../../lib/db';
import type { BookletCode, Exam, Question } from './types';

const HISTORY_LIMIT = 80;
const COALESCE_MS = 1200;

export type SaveState = 'saved' | 'saving' | 'error';

interface EditorState {
  exam: Exam | null;
  loading: boolean;
  notFound: boolean;
  selectedId: string | null;
  previewCode: BookletCode;
  saveState: SaveState;
  past: Exam[];
  future: Exam[];
  lastKey: string | null;
  lastAt: number;

  load: (id: string) => Promise<void>;
  close: () => void;
  /** Değişiklik uygula. coalesceKey aynı olan art arda değişiklikler tek geri-al adımı olur. */
  commit: (fn: (e: Exam) => Exam, coalesceKey?: string) => void;
  updateQuestion: (id: string, patch: Partial<Question>, coalesceKey?: string) => void;
  addQuestions: (qs: Question[]) => void;
  removeQuestion: (id: string) => void;
  moveQuestion: (from: number, to: number) => void;
  select: (id: string | null) => void;
  selectRelative: (delta: number) => void;
  setPreviewCode: (c: BookletCode) => void;
  undo: () => void;
  redo: () => void;
  flush: () => Promise<void>;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export const useEditor = create<EditorState>((set, get) => {
  const scheduleSave = () => {
    set({ saveState: 'saving' });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void get().flush(), 400);
  };

  const apply = (next: Exam, key?: string) => {
    const { exam, past, lastKey, lastAt } = get();
    if (!exam) return;
    const now = Date.now();
    const coalesce = key && key === lastKey && now - lastAt < COALESCE_MS;
    set({
      exam: { ...next, updatedAt: now },
      past: coalesce ? past : [...past, exam].slice(-HISTORY_LIMIT),
      future: [],
      lastKey: key ?? null,
      lastAt: now,
    });
    scheduleSave();
  };

  return {
    exam: null,
    loading: false,
    notFound: false,
    selectedId: null,
    previewCode: 'A',
    saveState: 'saved',
    past: [],
    future: [],
    lastKey: null,
    lastAt: 0,

    async load(id) {
      set({ loading: true, notFound: false, exam: null, past: [], future: [], selectedId: null, previewCode: 'A' });
      const exam = await getExam(id);
      set({ exam: exam ?? null, loading: false, notFound: !exam, saveState: 'saved' });
    },

    close() {
      void get().flush();
      set({ exam: null, past: [], future: [], selectedId: null });
    },

    commit(fn, key) {
      const { exam } = get();
      if (exam) apply(fn(exam), key);
    },

    updateQuestion(id, patch, key) {
      get().commit((e) => ({ ...e, questions: e.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) }), key && `${key}:${id}`);
    },

    addQuestions(qs) {
      if (!qs.length) return;
      get().commit((e) => {
        const sel = get().selectedId;
        const idx = sel ? e.questions.findIndex((q) => q.id === sel) : -1;
        const list = e.questions.slice();
        // Seçili sorunun arkasına ekle; seçim yoksa sona
        if (idx >= 0) list.splice(idx + 1, 0, ...qs);
        else list.push(...qs);
        return { ...e, questions: list };
      });
      set({ selectedId: qs[qs.length - 1].id });
    },

    removeQuestion(id) {
      const { exam } = get();
      if (!exam) return;
      const idx = exam.questions.findIndex((q) => q.id === id);
      get().commit((e) => ({ ...e, questions: e.questions.filter((q) => q.id !== id) }));
      const rest = get().exam!.questions;
      set({ selectedId: rest[Math.min(idx, rest.length - 1)]?.id ?? null });
    },

    moveQuestion(from, to) {
      if (from === to) return;
      get().commit((e) => {
        const list = e.questions.slice();
        const [it] = list.splice(from, 1);
        list.splice(to, 0, it);
        return { ...e, questions: list };
      });
    },

    select(id) {
      set({ selectedId: id });
    },

    selectRelative(delta) {
      const { exam, selectedId } = get();
      if (!exam || !exam.questions.length) return;
      const idx = selectedId ? exam.questions.findIndex((q) => q.id === selectedId) : -1;
      const next = Math.max(0, Math.min(exam.questions.length - 1, idx < 0 ? 0 : idx + delta));
      set({ selectedId: exam.questions[next].id });
    },

    setPreviewCode(c) {
      set({ previewCode: c });
    },

    undo() {
      const { past, exam, future } = get();
      if (!past.length || !exam) return;
      const prev = past[past.length - 1];
      set({ exam: prev, past: past.slice(0, -1), future: [exam, ...future], lastKey: null });
      scheduleSave();
    },

    redo() {
      const { past, exam, future } = get();
      if (!future.length || !exam) return;
      const [next, ...rest] = future;
      set({ exam: next, past: [...past, exam], future: rest, lastKey: null });
      scheduleSave();
    },

    async flush() {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      const { exam } = get();
      if (!exam) return;
      try {
        await saveExam(exam);
        saveTemplate(exam);
        if (get().exam?.id === exam.id) set({ saveState: 'saved' });
      } catch {
        set({ saveState: 'error' });
      }
    },
  };
});

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => void useEditor.getState().flush());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void useEditor.getState().flush();
  });
}
