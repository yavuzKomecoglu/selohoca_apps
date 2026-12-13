import { Eraser, Hash, Scan, Sparkles } from 'lucide-react';
import { Toggle } from '../../../components/ui';
import type { ImportPrefs } from '../prefs';

/** Soru alırken uygulanacak temizlik seçenekleri. */
export function ImportOptions({ value, onChange, showSnap = true }: { value: ImportPrefs; onChange: (p: ImportPrefs) => void; showSnap?: boolean }) {
  const set = (k: keyof ImportPrefs) => (v: boolean) => onChange({ ...value, [k]: v });
  const label = (icon: React.ReactNode, text: string) => (
    <span className="inline-flex items-center gap-1.5">
      {icon} {text}
    </span>
  );
  return (
    <div className="space-y-0.5">
      {showSnap && (
        <Toggle checked={value.autoSnap} onChange={set('autoSnap')} label={label(<Scan size={14} className="text-brand-500" />, 'Akıllı çerçeve')} hint="Seçimi bırakınca soruya tam oturtur" />
      )}
      <Toggle checked={value.cleanBg} onChange={set('cleanBg')} label={label(<Eraser size={14} className="text-brand-500" />, 'Arka planı temizle')} hint="Gri/renkli zemini ve lekeleri beyaza çeker" />
      <Toggle checked={value.removeNumber} onChange={set('removeNumber')} label={label(<Hash size={14} className="text-brand-500" />, 'Eski soru numarasını sil')} hint="Kaynaktaki “2.” gibi numarayı kaldırır" />
      <Toggle checked={value.trim} onChange={set('trim')} label={label(<Sparkles size={14} className="text-brand-500" />, 'Kenarları kırp')} hint="Etraftaki beyaz boşluğu atar" />
    </div>
  );
}
