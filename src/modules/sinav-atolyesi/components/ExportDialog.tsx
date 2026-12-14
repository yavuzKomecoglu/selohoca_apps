import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Download, Eye, FileArchive, KeyRound, Shuffle } from 'lucide-react';
import { Button, Field, Modal, Spinner, TextInput, Toggle, cx } from '../../../components/ui';
import { downloadBlob, downloadBytes } from '../../../lib/download';
import { buildBooklets } from '../core/booklet';
import { slugify } from '../core/slug';
import { newSeed } from '../defaults';
import { useEditor } from '../store';
import { BOOKLET_CODES, type BookletCode } from '../types';
import { track } from '../../../lib/analytics';

export function ExportDialog({ open, onClose, overflowCount }: { open: boolean; onClose: () => void; overflowCount: number }) {
  const exam = useEditor((s) => s.exam)!;
  const commit = useEditor((s) => s.commit);
  const setPreviewCode = useEditor((s) => s.setPreviewCode);
  const [includeKey, setIncludeKey] = useState(true);
  const [prefix, setPrefix] = useState(() => slugify(exam.name) || 'sinav');
  const [busy, setBusy] = useState<string | null>(null);

  const codes = exam.booklets.codes;
  const booklets = useMemo(() => buildBooklets(exam.questions, exam.booklets.seed, codes), [exam.questions, exam.booklets.seed, codes]);
  const missing = exam.questions.filter((q) => !q.answer).length;
  const dupes = booklets.filter((b) => b.duplicate).map((b) => b.code);

  const toggleCode = (c: BookletCode) => {
    const next = codes.includes(c) ? codes.filter((x) => x !== c) : [...codes, c];
    const sorted = BOOKLET_CODES.filter((x) => x === 'A' || next.includes(x));
    commit((e) => ({ ...e, booklets: { ...e.booklets, codes: sorted } }));
  };

  const reshuffle = () => {
    commit((e) => ({ ...e, booklets: { ...e.booklets, seed: newSeed() } }));
    track('booklets_reshuffled');
    toast.success('Kitapçıklar yeniden karıştırıldı');
  };

  const run = async (zip: boolean) => {
    if (!exam.questions.length) return;
    setBusy('Hazırlanıyor…');
    try {
      const { exportExam, zipFiles } = await import('../core/pdfExport');
      const files = await exportExam(exam, { codes, includeKey, prefix }, setBusy);
      const safe = slugify(prefix) || 'sinav';
      if (zip && files.length > 1) {
        setBusy('ZIP oluşturuluyor…');
        downloadBlob(await zipFiles(files), `${safe}-kitapciklar.zip`);
      } else {
        for (const f of files) {
          downloadBytes(f.bytes, f.name);
          await new Promise((r) => setTimeout(r, 350));
        }
      }
      track('booklets_exported', { booklet_count: booklets.length, include_key: includeKey, zip: zip && files.length > 1, question_count: exam.questions.length, missing_answers: missing, columns: exam.layout.columns });
      toast.success(`${files.length} dosya indirildi`);
      onClose();
    } catch (e) {
      console.error(e);
      track('booklets_export_failed');
      toast.error('PDF oluşturulamadı: ' + ((e as Error).message || 'bilinmeyen hata'));
    } finally {
      setBusy(null);
    }
  };

  const fileCount = booklets.length + (includeKey ? 1 : 0);

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      title="Kitapçıkları indir"
      footer={
        busy ? (
          <span className="flex items-center gap-2 text-sm font-semibold text-brand-700">
            <Spinner /> {busy}
          </span>
        ) : (
          <>
            {fileCount > 1 && (
              <Button icon={<FileArchive size={16} />} onClick={() => run(true)} disabled={!exam.questions.length}>
                ZIP olarak indir
              </Button>
            )}
            <Button variant="primary" icon={<Download size={16} />} onClick={() => run(false)} disabled={!exam.questions.length}>
              {fileCount > 1 ? `${fileCount} PDF indir` : 'PDF indir'}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-5 p-5">
        <div>
          <p className="mb-2 text-sm font-semibold text-ink-800">Kitapçık türleri</p>
          <div className="grid grid-cols-4 gap-2">
            {BOOKLET_CODES.map((c) => {
              const on = c === 'A' || codes.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  disabled={c === 'A'}
                  onClick={() => toggleCode(c)}
                  className={cx(
                    'relative flex h-16 flex-col items-center justify-center rounded-2xl border-2 text-2xl font-extrabold transition',
                    on ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-ink-200 text-ink-300 hover:border-ink-300 hover:text-ink-500',
                    c === 'A' && 'cursor-default',
                  )}
                >
                  {c}
                  <span className="text-[10px] font-semibold">{c === 'A' ? 'ana sıra' : on ? 'karışık' : 'kapalı'}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="soft" icon={<Shuffle size={15} />} onClick={reshuffle} disabled={booklets.length < 2}>
              Yeniden karıştır
            </Button>
            {booklets.length > 1 &&
              booklets.map((b) => (
                <Button
                  key={b.code}
                  size="sm"
                  variant="ghost"
                  icon={<Eye size={14} />}
                  onClick={() => {
                    setPreviewCode(b.code);
                    onClose();
                  }}
                >
                  {b.code}’yı önizle
                </Button>
              ))}
          </div>
          {booklets.length > 1 && (
            <p className="mt-2 text-xs text-ink-500">
              Sorular A sırasına göre karıştırılır; “önceki soruya bağlı” sorular birlikte hareket eder. Görsel içindeki şıklar değişmez.
            </p>
          )}
        </div>

        <Toggle checked={includeKey} onChange={setIncludeKey} label={<span className="inline-flex items-center gap-1.5"><KeyRound size={14} className="text-amber-500" /> Cevap anahtarı</span>} hint="Her kitapçığın cevapları ve kitapçıklar arası eşleştirme tablosu (ayrı PDF)" />

        <Field label="Dosya adı" hint={`Örn. ${slugify(prefix) || 'sinav'}-A.pdf${includeKey ? `, ${slugify(prefix) || 'sinav'}-cevap-anahtari.pdf` : ''}`}>
          <TextInput value={prefix} onChange={(e) => setPrefix(e.target.value)} />
        </Field>

        {(missing > 0 || overflowCount > 0 || dupes.length > 0 || !exam.questions.length) && (
          <div className="space-y-2">
            {!exam.questions.length && <Warn>Sınavda henüz soru yok.</Warn>}
            {missing > 0 && <Warn>{missing} sorunun cevabı girilmemiş. Cevap anahtarında “—” olarak görünecek. Yine de indirebilirsin.</Warn>}
            {overflowCount > 0 && <Warn>{overflowCount} soru sayfaya sığmadığı için küçültüldü (önizlemede kırmızı işaretli).</Warn>}
            {dupes.length > 0 && <Warn>{dupes.join(', ')} kitapçığı yeterince farklı karıştırılamadı (soru/blok sayısı çok az).</Warn>}
          </div>
        )}
      </div>
    </Modal>
  );
}

function Warn({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
      <AlertTriangle size={15} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
