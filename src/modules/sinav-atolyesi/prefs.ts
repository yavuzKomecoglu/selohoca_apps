/**
 * Soru alma tercihleri (bu tarayıcıda hatırlanır).
 */
export interface ImportPrefs {
  /** Beyaz kenarları kırp */
  trim: boolean;
  /** Arka planı temizle */
  cleanBg: boolean;
  /** Kaynaktaki soru numarasını sil */
  removeNumber: boolean;
  /** Seçimi bırakınca soruya otomatik oturt */
  autoSnap: boolean;
}

const KEY = 'selohoca:import-prefs';
const DEFAULTS: ImportPrefs = { trim: true, cleanBg: true, removeNumber: true, autoSnap: true };

export function loadImportPrefs(): ImportPrefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveImportPrefs(p: ImportPrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* yok say */
  }
}
