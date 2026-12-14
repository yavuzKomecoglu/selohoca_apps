import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Check, ChevronLeft, ChevronRight, FileUp, Hand, Maximize2, MousePointerSquareDashed, Plus, SlidersHorizontal, X, ZoomIn, ZoomOut } from 'lucide-react';
import { Button, IconButton, Kbd, Spinner, cx } from '../../../components/ui';
import { useElementSize } from '../../../hooks/useElementSize';
import { useMedia } from '../../../hooks/useMedia';
import { openPdf, renderPage, renderRegion, type PDFDocumentProxy, type PDFPageProxy } from '../core/pdfImport';
import { cleanCanvas, contentRect } from '../core/image';
import { warmUpOcr } from '../core/numberDetect';
import { loadImportPrefs, saveImportPrefs, type ImportPrefs } from '../prefs';
import { ImportOptions } from './ImportOptions';
import { questionFromCanvas } from '../core/questionFactory';
import { PDF_CROP_DPI } from '../defaults';
import { useEditor } from '../store';
import { SelectionOverlay } from './SelectionOverlay';
import type { NormRect } from '../types';
import { track } from '../../../lib/analytics';

export function PdfImportModal({ initialFile, onClose }: { initialFile?: File; onClose: () => void }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [page, setPage] = useState<PDFPageProxy | null>(null);
  const [zoom, setZoom] = useState(1);
  const [sel, setSel] = useState<NormRect | null>(null);
  const [prefs, setPrefsState] = useState<ImportPrefs>(loadImportPrefs);
  const setPrefs = (p: ImportPrefs) => {
    (Object.keys(p) as (keyof ImportPrefs)[]).forEach((k) => p[k] !== prefs[k] && track('import_pref_changed', { pref: k, value: p[k] }));
    setPrefsState(p);
    saveImportPrefs(p);
  };
  const [optsOpen, setOptsOpen] = useState(false);
  const [snapping, setSnapping] = useState(false);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const coarse = useMedia('(pointer: coarse)');
  const [panMode, setPanMode] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const area = useElementSize(areaRef);
  const questions = useEditor((s) => s.exam?.questions ?? []);
  const addQuestions = useEditor((s) => s.addQuestions);

  const load = useCallback(async (f: File) => {
    setLoading(true);
    setError(null);
    try {
      const d = await openPdf(f);
      setDoc(d);
      setFileName(f.name);
      setPageNum(1);
      track('pdf_opened', { pages: d.numPages });
      setSel(null);
    } catch (e) {
      setError((e as Error).message);
      track('pdf_open_failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialFile) void load(initialFile);
  }, [initialFile, load]);

  useEffect(() => () => void doc?.loadingTask.destroy(), [doc]);

  // Sayfa yükle
  useEffect(() => {
    if (!doc) return;
    let alive = true;
    doc.getPage(pageNum).then((p) => alive && setPage(p));
    setSel(null);
    return () => {
      alive = false;
    };
  }, [doc, pageNum]);

  // Sayfayı çiz
  // %100 = sayfanın tamamı görünür (genişlik ve yükseklik sınırı); mobilde genişliğe sığar
  const fitPage = Math.min(area.width - 32, area.height > 0 ? (area.height - 32) / 1.414 : Infinity, 1100);
  const fitWidth = Math.min(area.width - 32, 1100);
  const cssWidth = Math.max(200, Math.max(fitPage, Math.min(fitWidth, 340)) * zoom);
  useEffect(() => {
    if (!page || !canvasRef.current || area.width === 0) return;
    // Ayrı bir canvas'a çiz, bitince görünen canvas'a kopyala (eşzamanlı render çakışmasını önler)
    const off = document.createElement('canvas');
    const task = renderPage(page, off, cssWidth);
    task.promise
      .then(() => {
        const c = canvasRef.current;
        if (!c) return;
        c.width = off.width;
        c.height = off.height;
        c.style.width = off.style.width;
        c.style.height = off.style.height;
        c.getContext('2d')!.drawImage(off, 0, 0);
      })
      .catch(() => {});
    return () => task.cancel();
  }, [page, cssWidth, area.width]);

  // Seçim önizlemesi
  useEffect(() => {
    if (!page || !sel || sel[2] < 0.01 || sel[3] < 0.005) {
      setPreview(null);
      return;
    }
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const c = await renderRegion(page, sel, 150);
        const { canvas } = await cleanCanvas(c, prefs);
        if (alive) setPreview(canvas.toDataURL('image/png'));
      } catch {
        /* yok say */
      }
    }, 220);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [page, sel, prefs]);

  // Numara silme açıksa OCR'ı önceden yükle
  useEffect(() => {
    if (prefs.removeNumber) warmUpOcr();
  }, [prefs.removeNumber]);

  // Akıllı çerçeve: seçimi bırakınca içerikteki sorunun sınırlarına oturt
  const snap = useCallback(
    async (r: NormRect) => {
      if (!page || !prefs.autoSnap) return;
      setSnapping(true);
      try {
        const c = await renderRegion(page, r, 72);
        const b = contentRect(c, 2);
        if (!b) return;
        // ~1 mm pay bırak
        const mx = 3 / c.width;
        const my = 3 / c.height;
        const x = Math.max(0, r[0] + (b[0] - mx) * r[2]);
        const y = Math.max(0, r[1] + (b[1] - my) * r[3]);
        const x2 = Math.min(1, r[0] + (b[0] + b[2] + mx) * r[2]);
        const y2 = Math.min(1, r[1] + (b[1] + b[3] + my) * r[3]);
        setSel([x, y, x2 - x, y2 - y]);
      } finally {
        setSnapping(false);
      }
    },
    [page, prefs.autoSnap],
  );

  const existing = useMemo(
    () =>
      questions
        .map((q, i) => ({ q, i }))
        .filter(({ q }) => q.source?.fileName === fileName && q.source.page === pageNum)
        .map(({ q, i }) => ({ rect: q.source!.rect, label: String(i + 1) })),
    [questions, fileName, pageNum],
  );

  const add = useCallback(async () => {
    if (!page || !sel || sel[2] < 0.01 || adding) return;
    setAdding(true);
    try {
      const canvas = await renderRegion(page, sel, PDF_CROP_DPI);
      const q = await questionFromCanvas(canvas, { ...prefs, dpi: PDF_CROP_DPI, source: { fileName, page: pageNum, rect: sel } });
      addQuestions([q]);
      track('questions_added', { source: 'pdf', count: 1, numbers_removed: q.numberRemoved ? 1 : 0, clean_bg: prefs.cleanBg, trim: prefs.trim, remove_number: prefs.removeNumber, auto_snap: prefs.autoSnap });
      setAdded((n) => n + 1);
      setSel(null);
      toast.success(q.numberRemoved ? 'Soru eklendi · eski numarası silindi' : 'Soru eklendi', { duration: 1400 });
    } catch (e) {
      toast.error((e as Error).message || 'Soru eklenemedi');
    } finally {
      setAdding(false);
    }
  }, [page, sel, adding, prefs, fileName, pageNum, addQuestions]);

  // Klavye: Enter ekle, Esc seçimi temizle, ←/→ sayfa
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'Enter' && sel) {
        e.preventDefault();
        void add();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (sel) setSel(null);
        else onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        if (doc) setPageNum((p) => Math.min(doc.numPages, p + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        setPageNum((p) => Math.max(1, p - 1));
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [sel, add, doc, onClose]);

  const numPages = doc?.numPages ?? 0;
  const selecting = !(coarse && panMode);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white sm:bg-ink-900/40 sm:p-4 sm:backdrop-blur-[2px]">
      <div className="animate-pop flex min-h-0 flex-1 flex-col overflow-hidden bg-white sm:mx-auto sm:w-full sm:max-w-[1500px] sm:rounded-2xl sm:shadow-2xl">
        {/* Üst çubuk */}
        <div className="flex items-center gap-2 border-b border-ink-100 px-3 py-2.5 sm:px-4">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-bold text-ink-900 sm:text-base">PDF’den soru al</h2>
            {fileName && <p className="truncate text-xs text-ink-500">{fileName}</p>}
          </div>
          {doc && (
            <div className="flex items-center gap-0.5 rounded-xl bg-ink-100 p-0.5">
              <IconButton label="Önceki sayfa" disabled={pageNum <= 1} onClick={() => setPageNum((p) => p - 1)}>
                <ChevronLeft size={18} />
              </IconButton>
              <span className="min-w-16 text-center text-xs font-semibold tabular-nums text-ink-700">
                {pageNum} / {numPages}
              </span>
              <IconButton label="Sonraki sayfa" disabled={pageNum >= numPages} onClick={() => setPageNum((p) => p + 1)}>
                <ChevronRight size={18} />
              </IconButton>
            </div>
          )}
          {doc && (
            <div className="hidden items-center gap-0.5 md:flex">
              <IconButton label="Uzaklaştır" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}>
                <ZoomOut size={18} />
              </IconButton>
              <button type="button" className="min-w-12 text-xs font-semibold text-ink-600" onClick={() => setZoom(1)} title="Sayfaya sığdır">
                {Math.round(zoom * 100)}%
              </button>
              <IconButton label="Yakınlaştır" onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}>
                <ZoomIn size={18} />
              </IconButton>
              <IconButton label="Genişliğe sığdır" onClick={() => setZoom(+(fitWidth / Math.max(fitPage, 1)).toFixed(2))}>
                <Maximize2 size={16} />
              </IconButton>
            </div>
          )}
          {doc && (
            <Button size="sm" variant="ghost" icon={<FileUp size={15} />} onClick={() => fileRef.current?.click()} className="hidden lg:inline-flex">
              Başka PDF
            </Button>
          )}
          <Button size="sm" variant="primary" icon={<Check size={16} />} onClick={onClose}>
            Bitti{added ? ` (${added})` : ''}
          </Button>
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => (e.target.files?.[0] && load(e.target.files[0]), (e.target.value = ''))} />
        </div>

        <div className="flex min-h-0 flex-1">
          {/* Sayfa küçük resimleri */}
          {doc && (
            <div className="scroll-thin hidden w-32 shrink-0 overflow-y-auto border-r border-ink-100 bg-ink-50 p-2 md:block">
              {Array.from({ length: numPages }, (_, i) => (
                <Thumb key={i} doc={doc} n={i + 1} active={i + 1 === pageNum} count={questions.filter((q) => q.source?.fileName === fileName && q.source.page === i + 1).length} onClick={() => setPageNum(i + 1)} />
              ))}
            </div>
          )}

          {/* Çalışma alanı */}
          <div ref={areaRef} className="bg-dots scroll-thin relative min-w-0 flex-1 overflow-auto">
            {!doc ? (
              <div className="flex h-full items-center justify-center p-6">
                {loading ? (
                  <div className="flex flex-col items-center gap-3 text-brand-600">
                    <Spinner size={30} />
                    <span className="text-sm font-semibold text-ink-600">PDF açılıyor…</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const f = e.dataTransfer.files[0];
                      if (f) void load(f);
                    }}
                    className="flex w-full max-w-md flex-col items-center rounded-3xl border-2 border-dashed border-brand-300 bg-white/80 px-6 py-12 text-center transition hover:border-brand-500 hover:bg-white"
                  >
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white">
                      <FileUp size={26} />
                    </span>
                    <span className="mt-4 text-base font-bold text-ink-900">PDF dosyası seç</span>
                    <span className="mt-1 text-sm text-ink-500">ya da buraya sürükleyip bırak</span>
                    {error && <span className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</span>}
                  </button>
                )}
              </div>
            ) : (
              <div className="p-4" style={{ width: cssWidth + 32 > area.width ? cssWidth + 32 : undefined }}>
                <div className="relative mx-auto bg-white shadow-paper" style={{ width: cssWidth }}>
                  <canvas ref={canvasRef} className="block" />
                  <SelectionOverlay rect={sel} onChange={setSel} onCommit={snap} existing={existing} enabled={selecting} />
                </div>
              </div>
            )}
            {doc && !sel && (
              <div className="pointer-events-none sticky bottom-4 flex justify-center">
                <span className="rounded-full bg-ink-900/80 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur">
                  {selecting ? 'Soruyu içine alacak şekilde dikdörtgen çiz' : 'Kaydırma modu — seçmek için ⬚ simgesine dokun'}
                </span>
              </div>
            )}
          </div>

          {/* Sağ panel: önizleme ve ekleme */}
          {doc && (
            <div className="hidden w-72 shrink-0 flex-col border-l border-ink-100 lg:flex">
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-400">Seçim önizlemesi</h3>
                  <div className="checker flex min-h-40 items-center justify-center rounded-xl border border-ink-200 bg-white p-2">
                    {preview ? <img src={preview} alt="" className="max-h-72 max-w-full object-contain" /> : <span className="px-4 text-center text-xs text-ink-400">Sayfada bir alan seçtiğinde burada görünür</span>}
                  </div>
                </div>
                <Button variant="primary" size="lg" className="w-full" disabled={!sel || adding || snapping} onClick={add} icon={adding ? <Spinner /> : <Plus size={18} />}>
                  Soru olarak ekle
                </Button>
                <ImportOptions value={prefs} onChange={setPrefs} />
                <div className="space-y-1.5 rounded-xl bg-ink-50 p-3 text-xs text-ink-500">
                  <p className="flex justify-between">
                    <span>Ekle</span> <Kbd>Enter</Kbd>
                  </p>
                  <p className="flex justify-between">
                    <span>Seçimi iptal</span> <Kbd>Esc</Kbd>
                  </p>
                  <p className="flex justify-between">
                    <span>Sayfa değiştir</span>
                    <span>
                      <Kbd>←</Kbd> <Kbd>→</Kbd>
                    </span>
                  </p>
                </div>
                <p className="text-center text-xs text-ink-500">
                  Bu oturumda <b className="text-ink-800">{added}</b> soru eklendi
                </p>
              </div>
            </div>
          )}
        </div>

        {doc && optsOpen && (
          <div className="animate-pop border-t border-ink-100 bg-white px-4 py-2 lg:hidden">
            <ImportOptions value={prefs} onChange={setPrefs} />
          </div>
        )}
        {/* Mobil / tablet alt çubuk */}
        {doc && (
          <div className="flex items-center gap-2 border-t border-ink-100 bg-white px-3 pt-2.5 pb-safe-sm lg:hidden">
            {coarse && (
              <IconButton label={panMode ? 'Seçim moduna geç' : 'Kaydırma moduna geç'} active={!panMode} onClick={() => setPanMode((v) => !v)}>
                {panMode ? <Hand size={18} /> : <MousePointerSquareDashed size={18} />}
              </IconButton>
            )}
            <div className="checker flex h-11 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-ink-200 bg-white">
              {preview && <img src={preview} alt="" className="max-h-10 max-w-full object-contain" />}
            </div>
            <IconButton label="Temizlik seçenekleri" active={optsOpen} onClick={() => setOptsOpen((v) => !v)}>
              <SlidersHorizontal size={18} />
            </IconButton>
            {sel && (
              <IconButton label="Seçimi iptal" onClick={() => setSel(null)}>
                <X size={18} />
              </IconButton>
            )}
            <Button variant="primary" className="ml-auto" disabled={!sel || adding || snapping} onClick={add} icon={adding ? <Spinner /> : <Plus size={18} />}>
              Ekle
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function Thumb({ doc, n, active, count, onClick }: { doc: PDFDocumentProxy; n: number; active: boolean; count: number; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!visible) return;
    let task: ReturnType<typeof renderPage> | null = null;
    let alive = true;
    doc.getPage(n).then((p) => {
      if (!alive || !canvasRef.current) return;
      task = renderPage(p, canvasRef.current, 104);
      task.promise.catch(() => {});
    });
    return () => {
      alive = false;
      task?.cancel();
    };
  }, [visible, doc, n]);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={cx('relative mb-2 block w-full rounded-lg p-1 transition', active ? 'bg-brand-100 ring-2 ring-brand-500' : 'hover:bg-ink-100')}
    >
      <canvas ref={canvasRef} className="mx-auto block min-h-20 bg-white shadow-sm" />
      <span className="mt-1 block text-center text-[11px] font-semibold text-ink-500">{n}</span>
      {count > 0 && <span className="absolute right-1.5 top-1.5 rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-white">{count}</span>}
    </button>
  );
}
