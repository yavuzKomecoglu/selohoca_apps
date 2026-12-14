import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Check,
  CircleAlert,
  CloudUpload,
  Download,
  FileText,
  FileUp,
  HardDriveDownload,
  ImagePlus,
  Keyboard,
  List,
  Minus,
  Plus,
  Redo2,
  Settings2,
  Undo2,
} from 'lucide-react';
import { Button, IconButton, Kbd, Modal, Segmented, Spinner, cx } from '../../components/ui';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { LogoMark } from '../../components/Logo';
import { VersionTag } from '../../components/AppFooter';
import { useElementSize } from '../../hooks/useElementSize';
import { downloadBlob } from '../../lib/download';
import { useEditor } from './store';
import { computeLayout } from './core/layout';
import { buildBooklets } from './core/booklet';
import { isImageFile, isPdfFile } from './core/image';
import { cloneQuestion, questionFromImage } from './core/questionFactory';
import { exportProject } from './core/projectFile';
import { slugify } from './core/slug';
import { LIMITS } from './defaults';
import { loadImportPrefs } from './prefs';
import { ANSWER_OPTIONS, type AnswerOption, type BookletCode } from './types';
import { A4Preview } from './components/A4Preview';
import { QuestionList } from './components/QuestionList';
import { QuestionSettings } from './components/QuestionSettings';
import { ExamSettings } from './components/ExamSettings';
import { ExportDialog } from './components/ExportDialog';
import { track } from '../../lib/analytics';

const PdfImportModal = lazy(() => import('./components/PdfImportModal').then((m) => ({ default: m.PdfImportModal })));

type MobileTab = 'list' | 'paper' | 'settings';

export default function EditorPage() {
  const { id } = useParams();
  const { exam, loading, notFound, load, close } = useEditor();

  useEffect(() => {
    if (id) void load(id);
    return () => close();
  }, [id, load, close]);

  if (notFound) return <NotFoundPage message="Bu sınav bulunamadı. Silinmiş ya da başka bir tarayıcıda oluşturulmuş olabilir." />;
  if (loading || !exam)
    return (
      <div className="flex h-full items-center justify-center text-brand-600">
        <Spinner size={28} />
      </div>
    );
  return <Editor />;
}

function Editor() {
  const exam = useEditor((s) => s.exam)!;
  const selectedId = useEditor((s) => s.selectedId);
  const previewCode = useEditor((s) => s.previewCode);
  const saveState = useEditor((s) => s.saveState);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const { select, selectRelative, undo, redo, commit, addQuestions, updateQuestion, removeQuestion, setPreviewCode } = useEditor.getState();

  const [tab, setTab] = useState<MobileTab>('paper');
  const [panel, setPanel] = useState<'question' | 'exam'>('exam');
  const [zoom, setZoom] = useState(1);
  const [pdfOpen, setPdfOpen] = useState<{ file?: File } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(0);
  const imgInput = useRef<HTMLInputElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const paperSize = useElementSize(paperRef);

  // ---- Mizanpaj planı (önizleme ve PDF ile aynı) ----
  const booklets = useMemo(() => buildBooklets(exam.questions, exam.booklets.seed, exam.booklets.codes), [exam.questions, exam.booklets.seed, exam.booklets.codes]);
  const activeCode: BookletCode = booklets.some((b) => b.code === previewCode) ? previewCode : 'A';
  const order = booklets.find((b) => b.code === activeCode)!.order;
  const plan = useMemo(
    () => computeLayout({ header: exam.header, layout: exam.layout, questions: order, bookletCode: activeCode, showCode: booklets.length > 1 }),
    [exam.header, exam.layout, order, activeCode, booklets.length],
  );
  const overflowIds = useMemo(() => new Set(plan.overflowIds), [plan]);
  const answers = useMemo(() => Object.fromEntries(exam.questions.map((q) => [q.id, q.answer])), [exam.questions]);

  const fitK = paperSize.width ? Math.min(paperSize.width - 32, 880) / 210 : 3;
  const k = fitK * zoom;

  const selIndex = exam.questions.findIndex((q) => q.id === selectedId);
  const selQ = selIndex >= 0 ? exam.questions[selIndex] : null;
  const printedW = useMemo(() => {
    for (const p of plan.pages) for (const el of p.els) if (el.kind === 'question' && el.questionId === selectedId) return el.w;
    return undefined;
  }, [plan, selectedId]);

  useEffect(() => {
    if (selectedId) setPanel('question');
  }, [selectedId]);

  useEffect(() => {
    if (selectedId) document.getElementById(`pq-${selectedId}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selectedId, activeCode]);

  // ---- Görsel ekleme ----
  const addFiles = useCallback(
    async (files: File[], source: 'file' | 'paste' | 'drop' = 'file') => {
      const pdf = files.find(isPdfFile);
      if (pdf) {
        setPdfOpen({ file: pdf });
        return;
      }
      const imgs = files.filter(isImageFile);
      if (!imgs.length) {
        if (files.length) toast.error('Desteklenmeyen dosya. PDF, PNG, JPEG veya WebP kullan.');
        return;
      }
      const room = LIMITS.maxQuestions - useEditor.getState().exam!.questions.length;
      if (room <= 0) {
        toast.error(`En fazla ${LIMITS.maxQuestions} soru eklenebilir.`);
        return;
      }
      setImporting(imgs.length);
      const prefs = loadImportPrefs();
      const qs = [];
      try {
        for (const f of imgs.slice(0, room)) {
          qs.push(await questionFromImage(f, prefs));
          setImporting((n) => n - 1);
        }
        addQuestions(qs);
        track('questions_added', { source, count: qs.length, numbers_removed: qs.filter((q) => q.numberRemoved).length, clean_bg: prefs.cleanBg, trim: prefs.trim, remove_number: prefs.removeNumber });
        const nr = qs.filter((q) => q.numberRemoved).length;
        toast.success((qs.length === 1 ? 'Soru eklendi' : `${qs.length} soru eklendi`) + (nr ? ` · ${nr} eski numara silindi` : ''));
      } catch (e) {
        toast.error((e as Error).message);
        if (qs.length) addQuestions(qs);
      } finally {
        setImporting(0);
      }
    },
    [addQuestions],
  );

  // Yapıştır (Ctrl+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target;
      if (pdfOpen || (t instanceof Element && t.closest('input, textarea, [contenteditable=true]'))) return;
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length) {
        e.preventDefault();
        void addFiles(files, 'paste');
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addFiles, pdfOpen]);

  // Sürükle-bırak
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const enter = (e: DragEvent) => {
      if (!hasFiles(e) || pdfOpen) return;
      depth++;
      setDragging(true);
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const over = (e: DragEvent) => hasFiles(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!hasFiles(e) || pdfOpen) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      void addFiles(Array.from(e.dataTransfer!.files), 'drop');
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [addFiles, pdfOpen]);

  // ---- Klavye kısayolları ----
  const anyModal = !!pdfOpen || exportOpen || helpOpen;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (anyModal || document.querySelector('[role=dialog]')) return;
      const t = e.target;
      if (t instanceof Element && t.closest('input, textarea, select, [contenteditable=true]')) return;
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      const s = useEditor.getState();
      const q = s.exam?.questions.find((x) => x.id === s.selectedId);
      if (mod && key === 'd' && q) {
        e.preventDefault();
        const copy = cloneQuestion(q);
        commit((ex) => {
          const list = ex.questions.slice();
          list.splice(list.findIndex((x) => x.id === q.id) + 1, 0, copy);
          return { ...ex, questions: list };
        });
        select(copy.id);
        return;
      }
      if (mod || e.altKey) return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        selectRelative(1);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        selectRelative(-1);
      } else if (e.key === 'Escape') {
        select(null);
      } else if (q && (e.key === 'Delete' || (e.key === 'Backspace' && e.shiftKey))) {
        e.preventDefault();
        removeQuestion(q.id);
        track('question_deleted');
        toast('Soru silindi', { action: { label: 'Geri al', onClick: () => undo() } });
      } else if (q && e.key === 'Backspace') {
        e.preventDefault();
        updateQuestion(q.id, { answer: null });
      } else if (q && /^[a-e]$/.test(key)) {
        const opt = key.toUpperCase() as AnswerOption;
        if (ANSWER_OPTIONS.indexOf(opt) >= s.exam!.layout.optionCount) return;
        e.preventDefault();
        updateQuestion(q.id, { answer: opt });
        selectRelative(1);
      } else if (e.key === '?') {
        setHelpOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [anyModal, undo, redo, commit, select, selectRelative, removeQuestion, updateQuestion]);

  const backup = async () => {
    downloadBlob(await exportProject(exam), `${slugify(exam.name) || 'sinav'}.selo.json`);
    track('exam_backup_downloaded', { place: 'editor' });
    toast.success('Yedek dosyası indirildi');
  };

  const codesForPreview = booklets.map((b) => b.code);

  return (
    <div className="flex h-full flex-col bg-ink-50">
      {/* ---------- Üst çubuk ---------- */}
      <header className="z-20 flex h-14 shrink-0 items-center gap-1.5 border-b border-ink-200 bg-white px-2 sm:gap-2 sm:px-3">
        <Link to="/sinav-atolyesi">
          <IconButton label="Sınavlarım">
            <ArrowLeft size={20} />
          </IconButton>
        </Link>
        <Link to="/" className="hidden sm:block" title="Selo Hoca ana sayfa">
          <LogoMark size={32} />
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <input
            value={exam.name}
            onChange={(e) => commit((ex) => ({ ...ex, name: e.target.value }), 'name')}
            onBlur={(e) => !e.target.value.trim() && commit((ex) => ({ ...ex, name: 'Adsız Sınav' }))}
            className="min-w-0 max-w-xs flex-1 truncate rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-bold text-ink-900 hover:border-ink-200 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-100 sm:text-base"
            aria-label="Sınav adı"
          />
          <SaveBadge state={saveState} />
        </div>

        <div className="hidden items-center sm:flex">
          <IconButton label="Geri al (Ctrl+Z)" disabled={!canUndo} onClick={undo}>
            <Undo2 size={18} />
          </IconButton>
          <IconButton label="Yinele (Ctrl+Shift+Z)" disabled={!canRedo} onClick={redo}>
            <Redo2 size={18} />
          </IconButton>
        </div>
        <IconButton label="Geri al" disabled={!canUndo} onClick={undo} className="sm:hidden">
          <Undo2 size={18} />
        </IconButton>

        {codesForPreview.length > 1 && (
          <Segmented<BookletCode>
            className="hidden md:inline-flex"
            value={activeCode}
            onChange={setPreviewCode}
            options={codesForPreview.map((c) => ({ value: c, label: c, title: `${c} kitapçığını önizle` }))}
          />
        )}

        <div className="hidden items-center gap-0.5 rounded-xl bg-ink-100 p-0.5 lg:flex">
          <IconButton label="Uzaklaştır" onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))}>
            <Minus size={16} />
          </IconButton>
          <button type="button" className="w-11 text-xs font-semibold text-ink-600" onClick={() => setZoom(1)} title="Sığdır">
            {Math.round(zoom * 100)}%
          </button>
          <IconButton label="Yakınlaştır" onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.1).toFixed(2)))}>
            <Plus size={16} />
          </IconButton>
        </div>
        <IconButton label="Yedek indir (.selo.json)" onClick={backup} className="hidden md:inline-flex">
          <HardDriveDownload size={18} />
        </IconButton>
        <IconButton label="Klavye kısayolları (?)" onClick={() => setHelpOpen(true)} className="hidden lg:inline-flex">
          <Keyboard size={18} />
        </IconButton>
        <Button variant="primary" icon={<Download size={17} />} onClick={() => setExportOpen(true)} className="px-3 sm:px-4">
          <span className="hidden sm:inline">İndir</span>
        </Button>
      </header>

      {/* ---------- Üç panel ---------- */}
      <div className="flex min-h-0 flex-1">
        {/* Sol: soru listesi */}
        <aside className={cx('min-h-0 w-full flex-col border-r border-ink-200 bg-white lg:flex lg:w-[300px] lg:shrink-0', tab === 'list' ? 'flex' : 'hidden')}>
          <div className="grid grid-cols-2 gap-2 p-3">
            <Button variant="soft" size="md" icon={<FileUp size={17} />} onClick={() => setPdfOpen({})}>
              PDF’den al
            </Button>
            <Button variant="soft" size="md" icon={importing ? <Spinner size={16} /> : <ImagePlus size={17} />} onClick={() => imgInput.current?.click()} disabled={!!importing}>
              Görsel ekle
            </Button>
            <input
              ref={imgInput}
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              multiple
              hidden
              onChange={(e) => {
                void addFiles(Array.from(e.target.files ?? []));
                e.target.value = '';
              }}
            />
          </div>
          <QuestionList overflowIds={overflowIds} onAddPdf={() => setPdfOpen({})} onAddImages={() => imgInput.current?.click()} />
        </aside>

        {/* Orta: A4 önizleme */}
        <main ref={paperRef} className={cx('bg-dots scroll-thin relative min-w-0 flex-1 overflow-auto lg:block', tab === 'paper' ? 'block' : 'hidden')}>
          {codesForPreview.length > 1 && (
            <div className="sticky top-2 z-10 flex justify-center md:hidden">
              <div className="flex items-center gap-2 rounded-2xl bg-white/90 py-1 pl-3 pr-1 shadow-md ring-1 ring-ink-200 backdrop-blur">
                <span className="text-xs font-semibold text-ink-500">Kitapçık</span>
                <Segmented<BookletCode> value={activeCode} onChange={setPreviewCode} options={codesForPreview.map((c) => ({ value: c, label: c }))} />
              </div>
            </div>
          )}
          <div style={{ minWidth: 210 * k + 32 }}>
            <A4Preview plan={plan} k={k} selectedId={selectedId} onSelect={select} answers={answers} />
          </div>
          {!exam.questions.length && (
            <div className="pointer-events-none absolute inset-x-0 top-1/3 flex justify-center px-6">
              <div className="pointer-events-auto max-w-sm rounded-2xl bg-white/95 p-5 text-center shadow-xl ring-1 ring-ink-200 backdrop-blur">
                <p className="font-bold text-ink-900">Kağıdın hazır, sorular bekleniyor</p>
                <p className="mt-1 text-sm text-ink-500">PDF’den soru kırp ya da ekran görüntüsü yapıştır (Ctrl+V).</p>
                <div className="mt-4 flex justify-center gap-2">
                  <Button variant="primary" icon={<FileUp size={16} />} onClick={() => setPdfOpen({})}>
                    PDF’den al
                  </Button>
                  <Button icon={<ImagePlus size={16} />} onClick={() => imgInput.current?.click()}>
                    Görsel
                  </Button>
                </div>
              </div>
            </div>
          )}
          {/* Mobil: seçili soru hızlı çubuğu */}
          {selQ && (
            <div className="sticky bottom-3 z-10 mx-auto flex w-fit max-w-[calc(100%-24px)] items-center gap-1 rounded-2xl bg-white p-1.5 shadow-xl ring-1 ring-ink-200 lg:hidden">
              <span className="px-2 text-xs font-bold text-ink-700">#{selIndex + 1}</span>
              {ANSWER_OPTIONS.slice(0, exam.layout.optionCount).map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => updateQuestion(selQ.id, { answer: selQ.answer === o ? null : o })}
                  className={cx('h-9 w-9 rounded-xl text-sm font-bold', selQ.answer === o ? 'bg-emerald-500 text-white' : 'bg-ink-100 text-ink-600')}
                >
                  {o}
                </button>
              ))}
              <IconButton label="Soru ayarları" onClick={() => setTab('settings')}>
                <Settings2 size={18} />
              </IconButton>
            </div>
          )}
        </main>

        {/* Sağ: ayarlar */}
        <aside className={cx('scroll-thin min-h-0 w-full flex-col overflow-y-auto border-l border-ink-200 bg-white pb-20 lg:flex lg:w-[320px] lg:shrink-0 lg:pb-0', tab === 'settings' ? 'flex' : 'hidden')}>
          <div className="sticky top-0 z-10 border-b border-ink-100 bg-white p-3">
            <Segmented
              className="w-full"
              value={panel}
              onChange={setPanel}
              options={[
                { value: 'question', label: selQ ? `Soru ${selIndex + 1}` : 'Soru' },
                { value: 'exam', label: 'Sınav ayarları' },
              ]}
            />
          </div>
          {panel === 'question' ? (
            selQ ? (
              <QuestionSettings key={selQ.id} q={selQ} index={selIndex} overflow={overflowIds.has(selQ.id)} printedWidthMm={printedW} />
            ) : (
              <div className="p-6 text-center text-sm text-ink-500">
                <p className="font-semibold text-ink-700">Seçili soru yok</p>
                <p className="mt-1">Listeden ya da kağıt üzerinden bir soruya dokun.</p>
              </div>
            )
          ) : (
            <ExamSettings />
          )}
          <div className="mt-auto border-t border-ink-100 px-4 py-3 text-center">
            <VersionTag />
          </div>
        </aside>
      </div>

      {/* ---------- Mobil alt sekmeler ---------- */}
      <nav className="z-20 grid shrink-0 grid-cols-3 border-t border-ink-200 bg-white pb-safe-0 lg:hidden">
        {(
          [
            ['list', List, `Sorular (${exam.questions.length})`],
            ['paper', FileText, 'Kağıt'],
            ['settings', Settings2, 'Ayarlar'],
          ] as const
        ).map(([t, Icon, label]) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cx('flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition', tab === t ? 'text-brand-600' : 'text-ink-500')}
          >
            <Icon size={20} />
            {label}
          </button>
        ))}
      </nav>

      {/* ---------- Katmanlar ---------- */}
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-brand-600/15 p-6 backdrop-blur-sm">
          <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-brand-500 bg-white px-10 py-8 shadow-2xl">
            <CloudUpload size={40} className="text-brand-600" />
            <p className="mt-3 text-lg font-bold text-ink-900">Bırak, Selo eklesin</p>
            <p className="text-sm text-ink-500">Görseller soru olarak eklenir · PDF açılır</p>
          </div>
        </div>
      )}
      {pdfOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/30 text-white">
              <Spinner size={30} />
            </div>
          }
        >
          <PdfImportModal initialFile={pdfOpen.file} onClose={() => setPdfOpen(null)} />
        </Suspense>
      )}
      {exportOpen && <ExportDialog open onClose={() => setExportOpen(false)} overflowCount={overflowIds.size} />}
      <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="Klavye kısayolları" size="sm">
        <div className="space-y-2 p-5 text-sm">
          {(
            [
              ['A – E', 'Seçili soruya cevap ver ve sonrakine geç'],
              ['Backspace', 'Cevabı temizle'],
              ['↑ / ↓', 'Önceki / sonraki soru'],
              ['Delete', 'Soruyu sil'],
              ['Ctrl + D', 'Soruyu çoğalt'],
              ['Ctrl + Z', 'Geri al'],
              ['Ctrl + Shift + Z', 'Yinele'],
              ['Ctrl + V', 'Panodaki görseli soru olarak ekle'],
              ['Esc', 'Seçimi kaldır'],
            ] as const
          ).map(([k, d]) => (
            <div key={k} className="flex items-center justify-between gap-4">
              <span className="text-ink-600">{d}</span>
              <Kbd>{k}</Kbd>
            </div>
          ))}
          <p className="flex items-center justify-between pt-2 text-xs text-ink-400">
            <span>Mac’te Ctrl yerine ⌘ kullanabilirsin.</span>
            <VersionTag />
          </p>
        </div>
      </Modal>
    </div>
  );
}

function SaveBadge({ state }: { state: 'saved' | 'saving' | 'error' }) {
  if (state === 'error')
    return (
      <span className="hidden items-center gap-1 text-xs font-semibold text-rose-600 sm:flex">
        <CircleAlert size={14} /> Kaydedilemedi
      </span>
    );
  return (
    <span className={cx('hidden items-center gap-1 text-xs font-medium sm:flex', state === 'saving' ? 'text-ink-400' : 'text-emerald-600')}>
      {state === 'saving' ? <Spinner size={12} /> : <Check size={14} />}
      {state === 'saving' ? 'Kaydediliyor' : 'Kaydedildi'}
    </span>
  );
}
