/**
 * Kaynaktaki soru numarasını ("2.", "14)", "3-") bulup silme.
 *
 * 1) findLeadingToken (saf): ilk metin satırının başındaki, arkasında boşluk olan kısa
 *    "kelimeyi" geometrik olarak bulur.
 * 2) Doğrulama: OCR (tesseract.js, yalnızca rakam ve . ) - karakterleri) ile bunun gerçekten
 *    bir numara olduğu kontrol edilir. OCR yüklenemezse (çevrimdışı) yalnızca "asılı girinti"
 *    düzeninde (alt satırlar numaranın sağından başlıyorsa) silinir. Emin olunamayan
 *    durumda HİÇBİR ŞEY silinmez.
 */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LeadingToken {
  token: Box;
  line: Box;
  /** Aynı satırda numaradan sonraki ilk mürekkep sütunu */
  restStart: number | null;
  /** Bir sonraki satırın en soldaki mürekkep sütunu */
  nextLineLeft: number | null;
  /** Parça taban çizgisinde küçük bir noktayla bitiyor ("12." gibi) */
  endsWithDot?: boolean;
}

/** Bir sonraki adım için gri ton dizisi (0 = siyah). */
export function toGray(data: Uint8ClampedArray): Uint8Array {
  const g = new Uint8Array(data.length / 4);
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    const a = data[i + 3] / 255;
    g[j] = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) * a + 255 * (1 - a);
  }
  return g;
}

interface Band {
  y0: number;
  y1: number;
}

function rowBands(gray: Uint8Array, w: number, h: number, ink: number): Band[] {
  const minPx = Math.max(1, Math.round(w * 0.002));
  const inked: boolean[] = [];
  for (let y = 0; y < h; y++) {
    let n = 0;
    const row = y * w;
    for (let x = 0; x < w; x++) if (gray[row + x] < ink && ++n >= minPx) break;
    inked.push(n >= minPx);
  }
  const bands: Band[] = [];
  let y = 0;
  while (y < h) {
    if (!inked[y]) {
      y++;
      continue;
    }
    const y0 = y;
    while (y < h && inked[y]) y++;
    bands.push({ y0, y1: y - 1 });
  }
  // Küçük bantları (İ'nin noktası, şapkalar, ş/ç çengelleri) komşu satırla birleştir
  const merged: Band[] = [];
  for (let i = 0; i < bands.length; i++) {
    const b = { ...bands[i] };
    while (i + 1 < bands.length) {
      const n = bands[i + 1];
      const bh = b.y1 - b.y0 + 1;
      const nh = n.y1 - n.y0 + 1;
      const gap = n.y0 - b.y1 - 1;
      // Yalnızca çok küçük ve çok yakın parçalar (nokta, şapka, çengel) birleşir;
      // metin satırı ile altındaki kutu/şekil ayrı kalır
      const small = (a: number, big: number) => a < big * 0.3 && gap < Math.min(a * 0.8 + 2, big * 0.25);
      if (small(bh, nh) || small(nh, bh)) {
        b.y1 = n.y1;
        i++;
      } else break;
    }
    merged.push(b);
  }
  return merged;
}

/**
 * İlk satırın başındaki numara adaylarını döndürür (en uzundan kısaya).
 * Kalın fontlarda "1" ile "2" arası kelime boşluğu kadar açılabildiği için tek bir eşik
 * yerine ilk birkaç boşlukta biten tüm kısa parçalar aday olur; OCR hangisinin numara
 * olduğuna karar verir.
 */
export function findLeadingTokens(gray: Uint8Array, w: number, h: number, ink = 170): LeadingToken[] {
  const bands = rowBands(gray, w, h, ink);
  if (!bands.length) return [];
  const line = bands[0];
  const lineH = line.y1 - line.y0 + 1;
  if (lineH < 6) return [];

  const colInk = (x: number, b: Band) => {
    for (let y = b.y0; y <= b.y1; y++) if (gray[y * w + x] < ink) return true;
    return false;
  };
  const cols: boolean[] = [];
  for (let x = 0; x < w; x++) cols.push(colInk(x, line));

  // Mürekkep parçaları (aralarında en az minGap boş sütun olan)
  const minGap = Math.max(2, Math.round(lineH * 0.1));
  const runs: [number, number][] = [];
  let x = 0;
  while (x < w) {
    if (!cols[x]) {
      x++;
      continue;
    }
    const a = x;
    let last = x;
    while (x < w && (cols[x] || x - last <= minGap)) {
      if (cols[x]) last = x;
      x++;
    }
    runs.push([a, last]);
  }
  if (!runs.length) return [];

  let nextLineLeft: number | null = null;
  if (bands[1]) {
    for (let xx = 0; xx < w; xx++)
      if (colInk(xx, bands[1])) {
        nextLineLeft = xx;
        break;
      }
  }

  const x0 = runs[0][0];
  const out: LeadingToken[] = [];
  for (let i = 0; i < Math.min(runs.length, 4); i++) {
    const x1 = runs[i][1];
    let ty0 = line.y1;
    let ty1 = line.y0;
    for (let y = line.y0; y <= line.y1; y++)
      for (let xx = x0; xx <= x1; xx++)
        if (gray[y * w + xx] < ink) {
          if (y < ty0) ty0 = y;
          if (y > ty1) ty1 = y;
          break;
        }
    const token = { x: x0, y: ty0, w: x1 - x0 + 1, h: ty1 - ty0 + 1 };
    // Numara kısa ve yaklaşık bir harf yüksekliğindedir ("100." bile ~3 karakter)
    if (token.w > token.h * 3.6) break;
    if (token.h < lineH * 0.35) continue;
    out.push({ token, line: { x: 0, y: line.y0, w, h: lineH }, restStart: runs[i + 1]?.[0] ?? null, nextLineLeft, endsWithDot: endsWithDot(gray, w, token, ink) });
  }
  return out.reverse();
}

/** Parçanın son bileşeni taban çizgisine yakın küçük bir lekeyse (nokta) true. */
function endsWithDot(gray: Uint8Array, w: number, t: Box, ink: number): boolean {
  const colHas = (x: number) => {
    for (let y = t.y; y < t.y + t.h; y++) if (gray[y * w + x] < ink) return true;
    return false;
  };
  const x1 = t.x + t.w - 1;
  let a = x1;
  while (a > t.x && colHas(a - 1)) a--;
  if (a <= t.x) return false; // tek bileşen
  let ys = t.y + t.h;
  let ye = t.y - 1;
  for (let y = t.y; y < t.y + t.h; y++)
    for (let x = a; x <= x1; x++)
      if (gray[y * w + x] < ink) {
        if (y < ys) ys = y;
        if (y > ye) ye = y;
        break;
      }
  const dh = ye - ys + 1;
  const dw = x1 - a + 1;
  return dh <= t.h * 0.3 && dw <= t.h * 0.4 && ys >= t.y + t.h * 0.55;
}

/** En uzun numara adayı (yoksa null). */
export function findLeadingToken(gray: Uint8Array, w: number, h: number, ink = 170): LeadingToken | null {
  return findLeadingTokens(gray, w, h, ink)[0] ?? null;
}

/** "Asılı girinti": alt satır, numaranın bittiği yerin sağından başlıyor. */
export function isHangingIndent(t: LeadingToken): boolean {
  if (t.restStart == null || t.nextLineLeft == null) return false;
  return t.nextLineLeft >= t.token.x + t.token.w + 1 && t.nextLineLeft <= t.restStart + t.line.h;
}

/** "12." "3)" "4-" "7:" → kesin numara */
export const NUMBER_PUNCT_RE = /^\d{1,3}[.)\-:]$/;
/** Yalnız rakam ("12") → ancak düzen numara olduğunu destekliyorsa */
export const NUMBER_BARE_RE = /^\d{1,3}$/;

/** OCR metnine ve geometriye göre karar (saf). */
export function decide(t: LeadingToken, ocrText: string | null): boolean {
  const gapAfter = t.restStart != null ? t.restStart - (t.token.x + t.token.w) : Infinity;
  const layoutSays = isHangingIndent(t) || t.restStart == null || gapAfter > t.line.h * 0.6;
  if (ocrText == null) return isHangingIndent(t);
  if (NUMBER_PUNCT_RE.test(ocrText)) return true;
  // OCR küçük noktayı sık kaçırır; nokta geometrik olarak görülüyorsa kesin numaradır
  if (NUMBER_BARE_RE.test(ocrText)) return layoutSays || !!t.endsWithDot;
  return false;
}

// ---------------- OCR (tembel yüklenir) ----------------

type OcrWorker = { recognize: (img: HTMLCanvasElement) => Promise<{ data: { text: string; confidence: number } }> };
let workerP: Promise<OcrWorker | null> | null = null;

function getWorker(): Promise<OcrWorker | null> {
  if (!workerP) {
    workerP = (async () => {
      try {
        const T = await import('tesseract.js');
        const worker = await T.createWorker('eng');
        await worker.setParameters({
          tessedit_char_whitelist: '0123456789.)-:',
          tessedit_pageseg_mode: T.PSM.SINGLE_WORD,
        });
        return worker as unknown as OcrWorker;
      } catch (e) {
        console.warn('OCR yüklenemedi, yalnızca geometrik tespit kullanılacak', e);
        return null;
      }
    })();
  }
  return workerP;
}

/** Arka planda OCR'ı önceden ısıtır (PDF penceresi açılınca çağrılır). */
export function warmUpOcr() {
  void getWorker();
}

/** Numara adayını okur; OCR yoksa null. */
async function ocrText(src: HTMLCanvasElement, b: Box): Promise<string | null> {
  const worker = await getWorker();
  if (!worker) return null;
  // Numarayı ~48 px yüksekliğe ölçekle, etrafına beyaz pay bırak
  const k = Math.min(4, Math.max(0.5, 48 / b.h));
  const pad = 12;
  const c = document.createElement('canvas');
  c.width = Math.round(b.w * k) + pad * 2;
  c.height = Math.round(b.h * k) + pad * 2;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, b.x, b.y, b.w, b.h, pad, pad, c.width - pad * 2, c.height - pad * 2);
  try {
    const { data } = await worker.recognize(c);
    return data.confidence >= 35 ? data.text.replace(/\s+/g, '') : '';
  } catch {
    return null;
  }
}

/** Canvas üzerinde baştaki soru numarasını bulur ve beyazla örter. Silindiyse true. */
export async function removeLeadingNumber(c: HTMLCanvasElement): Promise<boolean> {
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  const candidates = findLeadingTokens(toGray(data), c.width, c.height);
  let t: LeadingToken | null = null;
  for (const cand of candidates) {
    if (decide(cand, await ocrText(c, cand.token))) {
      t = cand;
      break;
    }
  }
  if (!t) return false;
  const pad = Math.max(2, Math.round(t.line.h * 0.12));
  const x0 = Math.max(0, t.token.x - pad);
  const right = t.restStart != null ? Math.min(t.token.x + t.token.w + pad, t.restStart - 1) : t.token.x + t.token.w + pad;
  ctx.fillStyle = '#fff';
  ctx.fillRect(x0, Math.max(0, t.token.y - pad), right - x0, t.token.h + pad * 2);
  return true;
}
