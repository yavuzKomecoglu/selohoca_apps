/**
 * Selo Hoca modül kaydı. Yeni bir modül eklemek için:
 * 1) src/modules/<modul-adi>/ klasörünü oluşturun,
 * 2) buraya bir kayıt ekleyin,
 * 3) App.tsx'e rotalarını ekleyin.
 * Ana sayfa yalnızca burada kayıtlı (çalışan) modülleri gösterir.
 */
import type { LucideIcon } from 'lucide-react';
import { FileStack } from 'lucide-react';

export interface ModuleInfo {
  id: string;
  name: string;
  tagline: string;
  path: string;
  icon: LucideIcon;
  features: string[];
}

export const MODULES: ModuleInfo[] = [
  {
    id: 'sinav-atolyesi',
    name: 'Sınav Atölyesi',
    tagline: 'PDF ve görsellerden soruları kırp, A4 sınav kağıdına diz, kitapçıkları ve cevap anahtarını indir.',
    path: '/sinav-atolyesi',
    icon: FileStack,
    features: ['PDF’den soru kırpma', 'Tek / çift sütun A4', 'A·B·C·D kitapçık', 'Cevap anahtarı'],
  },
];
