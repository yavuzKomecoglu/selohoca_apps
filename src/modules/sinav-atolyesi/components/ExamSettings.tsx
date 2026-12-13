import { useRef } from 'react';
import { toast } from 'sonner';
import { CalendarDays, ImagePlus, Trash2 } from 'lucide-react';
import { Button, Field, RangeField, Section, Segmented, TextInput, Toggle } from '../../../components/ui';
import { useBlobUrl } from '../../../hooks/useBlobUrl';
import { putBlob } from '../../../lib/db';
import { normalizeImage } from '../core/image';
import { LIMITS } from '../defaults';
import { useEditor } from '../store';
import type { ExamHeader, LayoutSettings, NumberStyle } from '../types';

export function ExamSettings() {
  const exam = useEditor((s) => s.exam)!;
  const commit = useEditor((s) => s.commit);
  const h = exam.header;
  const l = exam.layout;
  const logoRef = useRef<HTMLInputElement>(null);
  const logoUrl = useBlobUrl(h.logoBlobId);

  const setH = (patch: Partial<ExamHeader>, key?: string) => commit((e) => ({ ...e, header: { ...e.header, ...patch } }), key);
  const setL = (patch: Partial<LayoutSettings>, key?: string) => commit((e) => ({ ...e, layout: { ...e.layout, ...patch } }), key);

  const onLogo = async (f?: File) => {
    if (!f) return;
    try {
      const img = await normalizeImage(f);
      const id = await putBlob(img.blob);
      setH({ logoBlobId: id, logoWidthPx: img.width, logoHeightPx: img.height });
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const text = (k: keyof ExamHeader, label: string, placeholder: string) => (
    <Field label={label}>
      <TextInput value={(h[k] as string) ?? ''} placeholder={placeholder} onChange={(e) => setH({ [k]: e.target.value }, `h:${k}`)} />
    </Field>
  );

  const bulkSolution = (mm: number) => {
    commit((e) => ({ ...e, questions: e.questions.map((q) => ({ ...q, solutionSpaceMm: mm })) }));
    toast.success(`Tüm sorulara ${mm} mm çözüm boşluğu uygulandı`);
  };

  return (
    <div>
      <Section title="Antet (sınav başlığı)">
        {text('school', 'Okul', 'Örn. Atatürk Ortaokulu')}
        {text('title', 'Sınav başlığı', 'Örn. 2025-2026 1. Dönem 1. Yazılı')}
        <div className="grid grid-cols-2 gap-3">
          {text('subject', 'Ders', 'Matematik')}
          {text('grade', 'Sınıf', '8-A')}
          <Field label="Tarih">
            <div className="flex gap-1">
              <TextInput value={h.date} placeholder="13.12.2026" onChange={(e) => setH({ date: e.target.value }, 'h:date')} />
              <button
                type="button"
                title="Bugünün tarihi"
                onClick={() => setH({ date: new Date().toLocaleDateString('tr-TR') })}
                className="flex w-10 shrink-0 items-center justify-center rounded-xl border border-ink-200 text-ink-500 hover:text-brand-600"
              >
                <CalendarDays size={16} />
              </button>
            </div>
          </Field>
          {text('duration', 'Süre', '40 dk')}
        </div>
        <div className="flex items-center gap-3">
          <div className="checker flex h-14 w-20 items-center justify-center overflow-hidden rounded-lg border border-ink-200 bg-white">
            {logoUrl ? <img src={logoUrl} alt="Logo" className="max-h-12 max-w-[72px] object-contain" /> : <span className="text-[10px] text-ink-400">Logo yok</span>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Button size="sm" icon={<ImagePlus size={15} />} onClick={() => logoRef.current?.click()}>
              {logoUrl ? 'Logoyu değiştir' : 'Logo ekle'}
            </Button>
            {h.logoBlobId && (
              <Button size="sm" variant="ghost" icon={<Trash2 size={14} />} onClick={() => setH({ logoBlobId: undefined, logoWidthPx: undefined, logoHeightPx: undefined })}>
                Kaldır
              </Button>
            )}
          </div>
          <input ref={logoRef} type="file" accept="image/*" hidden onChange={(e) => (onLogo(e.target.files?.[0]), (e.target.value = ''))} />
        </div>
        <Toggle checked={h.showNameFields} onChange={(v) => setH({ showNameFields: v })} label="Öğrenci bilgi satırı" hint="Adı Soyadı / Numarası / Sınıfı / Puan" />
        <Toggle checked={h.showBookletCode} onChange={(v) => setH({ showBookletCode: v })} label="Kitapçık kodunu göster" hint="Birden fazla kitapçık varken antette ve sayfa altında" />
      </Section>

      <Section title="Sayfa düzeni">
        <div>
          <span className="mb-1.5 block text-sm font-medium text-ink-700">Sütun</span>
          <Segmented
            className="w-full"
            value={l.columns}
            onChange={(v) => setL({ columns: v })}
            options={[
              { value: 1, label: 'Tek sütun' },
              { value: 2, label: 'Çift sütun' },
            ]}
          />
        </div>
        <RangeField label="Kenar boşluğu" value={l.marginMm} min={LIMITS.marginMm[0]} max={LIMITS.marginMm[1]} unit=" mm" onChange={(v) => setL({ marginMm: v }, 'l:m')} />
        {l.columns === 2 && (
          <>
            <RangeField label="Sütun arası" value={l.columnGapMm} min={LIMITS.columnGapMm[0]} max={LIMITS.columnGapMm[1]} unit=" mm" onChange={(v) => setL({ columnGapMm: v }, 'l:cg')} />
            <Toggle checked={l.columnDivider} onChange={(v) => setL({ columnDivider: v })} label="Sütun ayırıcı çizgi" />
          </>
        )}
        <RangeField label="Sorular arası boşluk" value={l.questionGapMm} min={LIMITS.questionGapMm[0]} max={LIMITS.questionGapMm[1]} unit=" mm" onChange={(v) => setL({ questionGapMm: v }, 'l:qg')} />
      </Section>

      <Section title="Numaralandırma ve şıklar">
        <div>
          <span className="mb-1.5 block text-sm font-medium text-ink-700">Numara biçimi</span>
          <Segmented<NumberStyle>
            className="w-full"
            value={l.numberStyle}
            onChange={(v) => setL({ numberStyle: v })}
            options={[
              { value: '1.', label: '1.' },
              { value: '1)', label: '1)' },
              { value: 'Soru 1', label: 'Soru 1' },
            ]}
          />
        </div>
        <RangeField label="Numara yazı boyutu" value={l.numberFontPt} min={LIMITS.numberFontPt[0]} max={LIMITS.numberFontPt[1]} unit=" pt" onChange={(v) => setL({ numberFontPt: v }, 'l:nf')} />
        <div>
          <span className="mb-1.5 block text-sm font-medium text-ink-700">Şık sayısı</span>
          <Segmented
            className="w-full"
            value={l.optionCount}
            onChange={(v) => setL({ optionCount: v })}
            options={[
              { value: 4, label: 'A–D (4 şık)' },
              { value: 5, label: 'A–E (5 şık)' },
            ]}
          />
        </div>
      </Section>

      {exam.questions.length > 0 && (
        <Section title="Toplu işlem">
          <p className="text-xs text-ink-500">Tüm sorulara aynı çözüm boşluğunu uygula (klasik yazılılar için).</p>
          <div className="flex flex-wrap gap-1.5">
            {[0, 20, 40, 60, 90].map((mm) => (
              <Button key={mm} size="sm" onClick={() => bulkSolution(mm)}>
                {mm === 0 ? 'Boşluk yok' : `${mm} mm`}
              </Button>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
