import { useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Copy, Crop, Eraser, Hash, RotateCcw, RotateCw, Sparkles, Trash2, Undo2 } from 'lucide-react';
import { Button, IconButton, RangeField, Section, Segmented, Spinner, Toggle, cx } from '../../../components/ui';
import { useBlobUrl } from '../../../hooks/useBlobUrl';
import { useEditor } from '../store';
import { LIMITS, LOW_DPI_WARNING } from '../defaults';
import { cloneQuestion, reprocess } from '../core/questionFactory';
import { ANSWER_OPTIONS, type BreakBefore, type Question, type Rotation } from '../types';
import { CropModal } from './CropModal';
import { track } from '../../../lib/analytics';

export function QuestionSettings({ q, index, overflow, printedWidthMm }: { q: Question; index: number; overflow: boolean; printedWidthMm?: number }) {
  const exam = useEditor((s) => s.exam)!;
  const update = useEditor((s) => s.updateQuestion);
  const remove = useEditor((s) => s.removeQuestion);
  const move = useEditor((s) => s.moveQuestion);
  const commit = useEditor((s) => s.commit);
  const undo = useEditor((s) => s.undo);
  const select = useEditor((s) => s.select);
  const url = useBlobUrl(q.imageBlobId);
  const [busy, setBusy] = useState(false);
  const [cropOpen, setCropOpen] = useState(false);
  const total = exam.questions.length;
  const options = ANSWER_OPTIONS.slice(0, exam.layout.optionCount);

  const edit = async (patch: Partial<Pick<Question, 'rotation' | 'crop' | 'trim' | 'cleanBg' | 'removeNumber'>>) => {
    setBusy(true);
    try {
      const next = { ...q, ...patch };
      const r = await reprocess(next);
      update(q.id, { ...patch, ...r });
      trackEdit(patch);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const duplicate = () => {
    const copy = cloneQuestion(q);
    commit((e) => {
      const list = e.questions.slice();
      list.splice(index + 1, 0, copy);
      return { ...e, questions: list };
    });
    select(copy.id);
  };

  const del = () => {
    remove(q.id);
    track('question_deleted');
    toast('Soru silindi', { action: { label: 'Geri al', onClick: () => undo() } });
  };

  const dpi = printedWidthMm ? q.widthPx / (printedWidthMm / 25.4) : q.dpi;
  const lowRes = dpi < LOW_DPI_WARNING;

  return (
    <div>
      <div className="flex items-center justify-between gap-2 border-b border-ink-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-brand-600 px-1.5 text-sm font-bold text-white">{index + 1}</span>
          <span className="text-sm font-bold text-ink-900">Soru {index + 1}</span>
        </div>
        <div className="flex items-center">
          <IconButton label="Yukarı taşı" disabled={index === 0} onClick={() => move(index, index - 1)}>
            <ArrowUp size={17} />
          </IconButton>
          <IconButton label="Aşağı taşı" disabled={index === total - 1} onClick={() => move(index, index + 1)}>
            <ArrowDown size={17} />
          </IconButton>
          <IconButton label="Çoğalt (Ctrl+D)" onClick={duplicate}>
            <Copy size={16} />
          </IconButton>
          <IconButton label="Sil (Delete)" onClick={del} className="hover:bg-rose-50 hover:text-rose-600">
            <Trash2 size={16} />
          </IconButton>
        </div>
      </div>

      <div className="px-4 pt-4">
        <div className="checker relative flex max-h-64 items-center justify-center overflow-hidden rounded-xl border border-ink-200 bg-white p-2">
          {url && <img src={url} alt={`Soru ${index + 1}`} className="max-h-60 max-w-full object-contain" />}
          {busy && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-brand-600">
              <Spinner size={26} />
            </div>
          )}
        </div>
        <p className="mt-1.5 text-[11px] text-ink-400">
          {q.widthPx}×{q.heightPx} px · baskıda ≈{Math.round(dpi)} DPI
          {q.source && ` · ${q.source.fileName}, s.${q.source.page}`}
        </p>
        {(lowRes || overflow) && (
          <div className="mt-2 space-y-1.5">
            {overflow && (
              <p className="flex gap-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-700">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" /> Bu soru bir sütuna/sayfaya sığmadığı için otomatik küçültüldü. “Tam genişlik” açmayı veya çözüm boşluğunu azaltmayı dene.
              </p>
            )}
            {lowRes && (
              <p className="flex gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" /> Görsel çözünürlüğü düşük; baskıda bulanık görünebilir. Ölçeği küçültmek netliği artırır.
              </p>
            )}
          </div>
        )}
      </div>

      <Section title="Doğru cevap">
        <div className="flex gap-1.5">
          {options.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => update(q.id, { answer: q.answer === o ? null : o })}
              className={cx(
                'h-11 flex-1 rounded-xl text-base font-bold transition',
                q.answer === o ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-ink-100 text-ink-600 hover:bg-ink-200',
              )}
            >
              {o}
            </button>
          ))}
        </div>
        <p className="text-xs text-ink-400">İpucu: Klavyede A–{options[options.length - 1]} tuşlarına bas; sonraki soruya otomatik geçer.</p>
      </Section>

      <Section title="Görsel düzenleme">
        <div className="grid grid-cols-4 gap-1.5">
          <ToolBtn label="Sola döndür" onClick={() => edit({ rotation: (((q.rotation + 270) % 360) as Rotation) })} disabled={busy}>
            <RotateCcw size={18} />
          </ToolBtn>
          <ToolBtn label="Sağa döndür" onClick={() => edit({ rotation: (((q.rotation + 90) % 360) as Rotation) })} disabled={busy}>
            <RotateCw size={18} />
          </ToolBtn>
          <ToolBtn label="Kırp" onClick={() => setCropOpen(true)} disabled={busy}>
            <Crop size={18} />
          </ToolBtn>
          <ToolBtn label="Orijinale dön" onClick={() => edit({ rotation: 0, crop: null, trim: false, cleanBg: false, removeNumber: false })} disabled={busy}>
            <Undo2 size={18} />
          </ToolBtn>
        </div>
        <Toggle
          checked={!!q.cleanBg}
          onChange={(v) => edit({ cleanBg: v })}
          label={
            <span className="inline-flex items-center gap-1.5">
              <Eraser size={14} className="text-brand-500" /> Arka planı temizle
            </span>
          }
          hint="Gri/renkli zemini ve lekeleri beyaza çeker, soluk yazıyı koyulaştırır"
        />
        <Toggle
          checked={!!q.removeNumber}
          onChange={(v) => edit({ removeNumber: v })}
          label={
            <span className="inline-flex items-center gap-1.5">
              <Hash size={14} className="text-brand-500" /> Eski soru numarasını sil
            </span>
          }
          hint={
            q.removeNumber ? (
              q.numberRemoved ? (
                <span className="inline-flex items-center gap-1 text-emerald-600">
                  <CheckCircle2 size={12} /> Kaynaktaki numara bulundu ve silindi
                </span>
              ) : (
                'Numara bulunamadı — gerekirse “Kırp” ile elle kes'
              )
            ) : (
              'Kaynaktaki “2.” gibi numarayı kaldırır'
            )
          }
        />
        <Toggle
          checked={q.trim}
          onChange={(v) => edit({ trim: v })}
          label={
            <span className="inline-flex items-center gap-1.5">
              <Sparkles size={14} className="text-brand-500" /> Beyaz kenarları temizle
            </span>
          }
          hint="Sorunun etrafındaki boşluğu otomatik kırpar"
        />
      </Section>

      <Section title="Yerleşim">
        <RangeField label="Ölçek" value={Math.round(q.scale * 100)} min={LIMITS.scale[0] * 100} max={LIMITS.scale[1] * 100} step={5} unit="%" onChange={(v) => update(q.id, { scale: v / 100 }, 'scale')} />
        <Toggle
          checked={q.fullWidth}
          onChange={(v) => update(q.id, { fullWidth: v })}
          label="Tam genişlik"
          hint={exam.layout.columns === 1 ? 'Tek sütunlu düzende zaten tam genişlik' : 'İki sütunu da kaplar (grafik, tablo, uzun paragraf için)'}
        />
        <RangeField label="Çözüm boşluğu" value={q.solutionSpaceMm} min={0} max={LIMITS.solutionSpaceMm[1]} step={5} unit=" mm" onChange={(v) => update(q.id, { solutionSpaceMm: v }, 'sol')} />
        <div>
          <span className="mb-1.5 block text-sm font-medium text-ink-700">Bu sorudan önce</span>
          <Segmented<BreakBefore>
            className="w-full"
            value={q.breakBefore}
            onChange={(v) => update(q.id, { breakBefore: v })}
            options={[
              { value: 'none', label: 'Akış' },
              { value: 'column', label: 'Yeni sütun' },
              { value: 'page', label: 'Yeni sayfa' },
            ]}
          />
        </div>
        <Toggle
          checked={q.linkedToPrev}
          onChange={(v) => update(q.id, { linkedToPrev: v })}
          label="Önceki soruya bağlı"
          hint="Kitapçıklarda önceki soruyla birlikte, aynı sırada kalır (ortak paragraf/grafik)"
        />
      </Section>

      <div className="px-4 pb-6 pt-2">
        <Button variant="ghost" className="w-full text-rose-600 hover:bg-rose-50 hover:text-rose-700" icon={<Trash2 size={16} />} onClick={del}>
          Soruyu sil
        </Button>
      </div>

      {cropOpen && (
        <CropModal
          blobId={q.originalBlobId}
          initial={q.crop}
          onClose={() => setCropOpen(false)}
          onApply={(crop) => {
            setCropOpen(false);
            void edit({ crop });
          }}
        />
      )}
    </div>
  );
}

function trackEdit(patch: Partial<Pick<Question, 'rotation' | 'crop' | 'trim' | 'cleanBg' | 'removeNumber'>>) {
  if ('cleanBg' in patch && 'rotation' in patch) track('question_edited', { action: 'reset' });
  else if ('rotation' in patch) track('question_edited', { action: 'rotate' });
  else if ('crop' in patch) track('question_edited', { action: 'crop' });
  else if ('cleanBg' in patch) track('question_edited', { action: 'clean_bg', value: !!patch.cleanBg });
  else if ('removeNumber' in patch) track('question_edited', { action: 'remove_number', value: !!patch.removeNumber });
  else if ('trim' in patch) track('question_edited', { action: 'trim', value: !!patch.trim });
}

function ToolBtn({ label, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      title={label}
      className="flex flex-col items-center gap-1 rounded-xl border border-ink-200 bg-white px-1 py-2 text-ink-600 transition hover:border-brand-300 hover:text-brand-700 disabled:opacity-40"
      {...rest}
    >
      {children}
      <span className="text-[10px] font-semibold leading-tight">{label}</span>
    </button>
  );
}
