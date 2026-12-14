# Sınav Atölyesi — Geliştirici Dokümanı

Bu doküman Selo Hoca uygulamasının ve **Sınav Atölyesi** modülünün nasıl kurulduğunu, nasıl çalıştığını ve nasıl genişletileceğini anlatır. Ürün kararlarının gerekçeleri için [`../sinav-atolyesi-analiz.md`](../sinav-atolyesi-analiz.md) dosyasına bakın.

---

## 1. Hızlı başlangıç

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # birim testleri (vitest)
npm run build      # tip kontrolü + production build → dist/
npm run preview    # dist/ klasörünü yerelde sun
```

Gereksinimler: Node 20+ ve güncel bir Chromium/Firefox/Safari.

---

## 2. Mimari özet

```
┌──────────────────────── Tarayıcı ─────────────────────────┐
│  React arayüzü (pages, modules/*/components)              │
│        │                         ▲                        │
│        ▼                         │                        │
│  zustand store (store.ts) ── undo/redo, otomatik kayıt    │
│        │                                                  │
│        ├── core/ (saf mantık, React'ten bağımsız)          │
│        │     layout.ts   → LayoutPlan (mm)                │
│        │     booklet.ts  → kitapçık sıraları, anahtar     │
│        │     image.ts    → kırp/döndür/trim (canvas)      │
│        │     pdfImport   → pdf.js                         │
│        │     pdfExport   → pdf-lib (+ fontkit, JSZip)     │
│        ▼                                                  │
│  lib/db.ts → IndexedDB (idb-keyval): exams + blobs        │
└───────────────────────────────────────────────────────────┘
```

- **Sunucu ve veritabanı yok.** Uygulama statik dosyalardan oluşur; Vercel'de veya herhangi bir statik hostingte çalışır.
- **Tek doğruluk kaynağı:** `Exam` JSON'u. Görseller ayrı tutulur ve ID ile referans verilir.
- **"Ekranda gördüğün = basılan" garantisi:** `computeLayout()` tek bir plan üretir. `A4Preview` (HTML) ve `pdfExport` (PDF) bu planı birebir çizer. Sayfalama mantığı başka hiçbir yerde tekrar edilmez.

### Teknoloji yığını

| Katman | Kütüphane | Not |
|---|---|---|
| Build | Vite 8, TypeScript | `npm run build` önce `tsc -b` çalıştırır |
| UI | React 18, Tailwind CSS 4, lucide-react, sonner (bildirimler) | `cx()` sınıf birleştirici `tailwind-merge` kullanır |
| Durum | zustand | `modules/sinav-atolyesi/store.ts` |
| Depolama | idb-keyval (IndexedDB) | `lib/db.ts` |
| PDF okuma | pdfjs-dist | Worker Vite `?url` ile yüklenir |
| PDF yazma | pdf-lib + @pdf-lib/fontkit | Noto Sans gömülür |
| Sürükle-bırak | @dnd-kit | Soru listesi |
| ZIP | JSZip | |
| OCR | tesseract.js | Yalnızca soru numarası doğrulaması; tembel yüklenir, çekirdek ve dil verisi jsDelivr CDN'den gelir |
| Kılavuz | marked | `/kilavuz` rotası, markdown'ı `?raw` ile içe alır |
| Test | vitest | `core/__tests__` |

Ağır kütüphaneler (pdf.js, pdf-lib, fontkit) **tembel yüklenir**. Ana sayfa ve sınav listesi hafif açılır. `PdfImportModal` ve `pdfExport`, ilk kullanımda indirilir.

---

## 3. Klasör yapısı

```
├─ docs/
│  ├─ sinav-atolyesi-analiz.md                 # ürün analizi ve kararlar
│  ├─ gelistirici/sinav-atolyesi-gelistirici.md  # bu dosya
│  └─ kilavuz/sinav-atolyesi-kullanim-kilavuzu.md # kullanıcı kılavuzu (uygulamada /kilavuz)
├─ public/
│  ├─ favicon*.png, apple-touch-icon.png, site.webmanifest
│  ├─ brand/                                    # maskot (selo-mascot, selo-head), logo-mark, PWA ikonları
│  └─ fonts/NotoSans-{Regular,Bold}.ttf        # önizleme + PDF için (OFL lisanslı)
├─ assets/brand/selo-maskot-orijinal.png        # maskotun kaynak dosyası (yayınlanmaz)
├─ src/
│  ├─ main.tsx, App.tsx                         # giriş, rotalar (lazy)
│  ├─ index.css                                 # Tailwind tema (brand/ink renkleri)
│  ├─ components/ui.tsx                         # Button, Modal, Segmented, Toggle, RangeField…
│  ├─ components/Logo.tsx
│  ├─ hooks/                                    # useBlobUrl, useElementSize, useMedia
│  ├─ lib/                                      # db, download, format, id
│  ├─ pages/                                    # HomePage, GuidePage, NotFoundPage
│  └─ modules/
│     ├─ registry.ts                            # Selo Hoca modül kaydı
│     └─ sinav-atolyesi/
│        ├─ types.ts, defaults.ts, store.ts
│        ├─ ExamsPage.tsx                       # /sinav-atolyesi
│        ├─ EditorPage.tsx                      # /sinav-atolyesi/:id
│        ├─ components/                         # A4Preview, QuestionList, QuestionSettings,
│        │                                      # ExamSettings, PdfImportModal, ExportDialog,
│        │                                      # CropModal, SelectionOverlay
│        └─ core/                               # saf mantık + testler
├─ vercel.json                                  # SPA rewrite
└─ vite.config.ts
```

### Rotalar

| Yol | Sayfa |
|---|---|
| `/` | Selo Hoca ana sayfası (modül kartları, son çalışmalar) |
| `/sinav-atolyesi` | Sınav listesi |
| `/sinav-atolyesi/:id` | Editör |
| `/kilavuz` | Kullanım kılavuzu |

---

## 4. Veri modeli

Ayrıntılı tipler `src/modules/sinav-atolyesi/types.ts` dosyasındadır.

```ts
Exam {
  id, name, createdAt, updatedAt,
  header: ExamHeader,        // okul, başlık, ders, sınıf, tarih, süre, logo, görünürlükler
  layout: LayoutSettings,    // sütun, boşluklar (mm), numara biçimi, şık sayısı
  questions: Question[],     // dizi sırası = A kitapçığı
  booklets: { seed, codes }  // karıştırma tohumu ve açık kitapçıklar
}

Question {
  id,                                     // kalıcı UUID; numara sıradan türetilir
  originalBlobId,                         // ilk alınan PNG — asla değişmez
  imageBlobId, widthPx, heightPx,         // düzenlenmiş, kullanılan PNG
  dpi,                                    // baskı boyutu = widthPx / dpi * 25.4 mm
  trim, cleanBg?, removeNumber?, rotation, crop,  // tahribatsız düzenleme ayarları
  numberRemoved?,                         // son işlemde eski numara bulunup silindi mi
  answer, scale, fullWidth, solutionSpaceMm, breakBefore, linkedToPrev,
  source?: { fileName, page, rect }       // PDF kaynağı (normalize koordinat)
}
```

### Depolama (IndexedDB)

| Veritabanı / store | Anahtar | Değer |
|---|---|---|
| `selohoca-exams/exams` | exam.id | `Exam` JSON |
| `selohoca-blobs/blobs` | blobId | PNG `Blob` |
| `localStorage['selohoca:last-template']` | — | Son kullanılan antet + düzen (yeni sınava kopyalanır) |

- **Çöp toplama:** `collectGarbage()` hiçbir sınavın referans vermediği blob'ları siler. Sınav listesi sayfası açıldığında çalışır. Editörde silinen bir sorunun görseli hemen silinmez; bu sayede **geri al** her zaman çalışır.
- **Tahribatsız düzenleme:** `reprocess(q)` her seferinde `originalBlobId` görselinden başlayarak `crop → rotate → trim` uygular ve yeni bir `imageBlobId` üretir.

### Proje dosyası (`.selo.json`)

```json
{ "format": "selohoca-sinav", "version": 1, "exportedAt": "…", "exam": { … }, "blobs": { "<id>": "data:image/png;base64,…" } }
```

İçe aktarmada sınava yeni bir `id` verilir. Blob ID'leri korunur; aynı içerik zaten varsa üzerine yazılır. Sürüm artırılırsa `importProject` içine bir göç (migration) adımı ekleyin.

### Koordinat sistemleri

| Yer | Birim / orijin |
|---|---|
| Mizanpaj planı (`LayoutPlan`) | **mm**, sayfanın sol üstü, y aşağı doğru |
| HTML önizleme | `px = mm × k` (`k`: 1 mm kaç piksel; zoom'a bağlı) |
| PDF (pdf-lib) | pt (`mm × 72/25.4`), sol alt orijin → `y_pt = (297 − y_mm − h_mm) × MM` |
| PDF seçimi / `source.rect` / `crop` | **normalize [x, y, w, h]** (0–1), görünür sayfanın (rotasyon uygulanmış) sol üstü |
| Metin taban çizgisi | `y_üst + boyut_mm × 0.88` (Noto Sans, `line-height: 1`) — `BASELINE_RATIO` |

---

## 5. Mizanpaj motoru (`core/layout.ts`)

`computeLayout({ header, layout, questions, bookletCode, showCode }) → { pages, overflowIds, numbers }`

Her sayfa çizim öğeleri listesidir (`PlanEl`): `text`, `line`, `rect`, `logo`, `question`. Öğeler mm cinsindendir. Önizleme ve PDF yalnızca bu öğeleri çizer.

### Algoritma

1. **Geometri.** Sayfa 210×297 mm'dir. İçerik alanı = kenar boşlukları − alt bilgi (`FOOTER_H` = 7 mm). İlk sayfada antet (`buildFirstHeader`) yer alır, diğer sayfalarda ince üst bilgi (`buildContHeader`) yer alır. Antet yüksekliği gösterilen alanlardan hesaplanır, DOM ölçümü yapılmaz.
2. **Soru boyutu.** Doğal genişlik `widthPx/dpi×25.4` mm'dir. Bu değer sütun (veya tam genişlik) alanını aşamaz. Üstüne `scale` uygulanır, yükseklik orandan bulunur. Kutu yüksekliği = max(görsel, numara) + çözüm boşluğu.
3. **Yerleştirme.** Okuma sırası: sol sütun → sağ sütun → yeni sayfa. Soru bölünmez; sığmazsa sonraki sütuna geçer.
4. **Tam genişlik.** İki sütunun en alt noktasının altına yerleşir. Bölge kapanır (sütun çizgisi biter), ardından iki sütun soru bitiminden devam eder.
5. **Manuel geçiş.** `breakBefore` alanı `column` veya `page` olabilir. Mevcut sütun/sayfa boşsa yok sayılır; bu sayede boş sayfa üretilmez.
6. **Sığmayan soru.** Boş bir sütuna bile sığmayan soru sığacak kadar küçültülür ve `overflowIds` listesine eklenir; arayüz kırmızı uyarı gösterir. Sayfa henüz boşsa soru o sayfaya sığdırılır, böylece antetli ilk sayfa boş kalmaz.
7. **Alt bilgi.** Sayfa sayısı belli olduktan sonra eklenir: `Sayfa i / n • X Kitapçığı`.

Kayan nokta hatalarına karşı karşılaştırmalarda `EPS = 0.01` mm kullanılır. Bu, sonsuz döngü riskini de ortadan kaldırır.

### Yeni bir öğe tipi eklemek (ör. metin bloğu)

1. `PlanEl` birleşimine yeni tipi ekleyin.
2. `computeLayout` içinde yerleştirin.
3. `A4Preview.El` ve `pdfExport.drawEl` içinde çizin.
4. `layout.test.ts` dosyasına test ekleyin.

---

## 6. Kitapçık mantığı (`core/booklet.ts`)

- `toBlocks`: `linkedToPrev` ile zincirlenen sorular tek bir blok olur.
- `buildBooklets(questions, seed, codes)`:
  - A kitapçığı = orijinal sıra.
  - Diğer kitapçıklar için `deriveSeed(seed, code, attempt)` → `mulberry32` PRNG → blokları **Fisher–Yates** ile karıştırır, blok içi sıra korunur.
  - Sonuç önceki bir kitapçıkla aynıysa en fazla 12 kez yeniden dener, yine aynıysa `duplicate: true` döner. Sonsuz döngü yoktur.
- **Determinizm:** Aynı `seed` her zaman aynı sırayı üretir. "Yeniden karıştır" yalnızca `exam.booklets.seed` değerini değiştirir.
- `answerKey(order)` ve `mappingTable(booklets)` cevapları **questionId üzerinden** taşır, numaraları sıradan türetir.

---

## 7. Görsel işleme ve PDF

### İçe alma (`core/pdfImport.ts`, `PdfImportModal.tsx`)

- Ekrandaki sayfa ayrı bir canvas'a çizilir ve bitince görünen canvas'a kopyalanır. Bu, zoom sırasında pdf.js'in "aynı canvas'ta eşzamanlı render" hatasını önler.
- Küçük sayfa resimleri `IntersectionObserver` ile yalnızca görünür olduklarında çizilir.
- Kırpma, ekran görüntüsünden yapılmaz. `renderRegion(page, rect, 300)` sayfayı `scale = 300/72` ile ve `transform` ofsetiyle çizer; böylece yalnızca seçilen bölge 300 DPI'da render edilir.
- `SelectionOverlay` pointer events kullanır, yani fare, kalem ve dokunmatiği aynı kodla destekler. Mobilde kaydırma/seçim modu arasında geçiş yapılabilir.

### İşlem hattı

Her düzenleme orijinalden yeniden üretilir: **kırp → döndür → zemin temizle → numara sil → kenar kırp** (`processImage` / `cleanCanvas`). Soru alma tercihleri (`prefs.ts`: `trim`, `cleanBg`, `removeNumber`, `autoSnap`) `localStorage`'da tutulur ve PDF, yükleme ve yapıştırma yollarının hepsinde kullanılır.

### Görsel işlemleri (`core/image.ts`)

- `cleanBackgroundData`: Parlaklık histogramında açık tonlardaki tepe noktası zemin kabul edilir. Beyaz nokta zeminin ~14 birim altına, siyah nokta en koyu %0,5'e çekilir (en fazla 70). Ardından bir LUT ile seviye germe uygulanır ve gerilmiş parlaklığı 232'nin üstündeki pikseller saf beyaz yapılır. Sonuç: gri tarama, açık sarı/mavi kutu zeminleri → beyaz; soluk yazı → koyu.
- `contentRect`: Akıllı çerçeve için kullanılır. Bölge düşük çözünürlükte (72 DPI) çizilir, kopyası temizlenir, `findTrimBounds` ile mürekkebin sınırları bulunur.
  - `SelectionOverlay.onCommit` sürükleme bitince **son** dikdörtgeni verir (ref'te tutulur). Böylece bırakma anında React henüz yeniden çizmemişse eski bir dikdörtgen kullanılmaz.

- `findTrimBounds`: Gri tonu 235'in altındaki pikselleri "mürekkep" sayar ve etrafına pay bırakır. Şeffaf pikseller beyaz kabul edilir. Tamamen beyaz görselde `null` döner. Saf bir fonksiyondur ve test edilmiştir.
- `normalizeImage`: Yüklenen görseli beyaz zeminli PNG'ye çevirir. Uzun kenarı 5000 px'i aşarsa küçültür.

### Eski soru numarasını silme (`core/numberDetect.ts`)

1. **Satırlar.** `rowBands` mürekkepli satır bantlarını bulur. Yalnızca çok küçük ve çok yakın bantlar (İ noktası, şapka, çengel) komşu satırla birleştirilir. Metin satırı ile altındaki kutu/şekil ayrı kalır.
2. **Adaylar.** `findLeadingTokens`, ilk satırın başındaki mürekkep parçalarının ilk 4 boşluğa kadarki birikimli hâllerini aday olarak döndürür (en uzundan kısaya). Kalın fontta "1" ile "2" arası kelime boşluğu kadar açılabildiği için tek bir eşik kullanılmaz. Genişliği yüksekliğinin 3,6 katını aşan parça numara sayılmaz.
3. **Nokta tespiti.** `endsWithDot`: son bileşen taban çizgisine yakın küçük bir lekeyse "12." gibi bir numaradır. OCR noktayı sık kaçırdığı için bu bilgi kararda kullanılır.
4. **Karar (`decide`, saf ve test edilmiş):**

   | Durum | Silinir mi? |
   |---|---|
   | OCR (rakam + `.)-:` beyaz listesi, tek kelime modu) `12.` / `3)` gibi noktalamalı sayı okudu | Evet |
   | OCR yalın sayı (`5`) okudu | Yalnızca geometrik nokta, asılı girinti, satır sonu ya da geniş boşluk varsa. Böylece "5 kg elma…" korunur. |
   | OCR yüklenemedi (çevrimdışı) | Yalnızca asılı girinti düzeninde |

5. **Silme.** Numara beyazla örtülür ve sonra kenar kırpma uygulanır.

OCR worker'ı (`tesseract.js`) ilk kullanımda oluşturulur; PDF penceresinde seçenek açıksa `warmUpOcr()` ile önceden ısıtılır. Yalnızca birkaç yüz piksellik numara kırpıntısı işlenir, hiçbir veri dışarı gönderilmez. Çekirdek ve `eng` dil verisi CDN'den indirilir.

### Dışa aktarma (`core/pdfExport.ts`)

- Noto Sans (Regular/Bold) `subset: false` ile gömülür. pdf-lib'in standart fontları Türkçe karakterleri (ğ ş ı İ) desteklemez.
- Her PDF'te aynı görsel yalnızca bir kez gömülür.
- Metin alanına sığmazsa font boyutu orantılı küçültülür.
- `exportExam()` dosya listesini (`{ name, bytes }[]`) döndürür. `zipFiles()` bu listeden ZIP üretir.

---

## 8. Durum yönetimi (`store.ts`)

- `commit(fn, coalesceKey?)` tüm değişikliklerin geçtiği tek kapıdır. Önceki `Exam` geçmişe eklenir (en fazla 80 adım).
- Aynı `coalesceKey` ile 1,2 sn içinde gelen değişiklikler tek bir geri-al adımında birleşir. Örneğin bir slider sürüklemesi veya bir metin alanına yazmak tek adım sayılır.
- **Otomatik kayıt:** Değişiklikten 400 ms sonra IndexedDB'ye yazılır. Sayfa gizlenirken ya da kapanırken `flush()` çağrılır.
- Görseller `Exam` içinde değil, ID ile tutulduğu için geçmiş anlık görüntüleri hafiftir.

---

## 9. Yeni bir Selo Hoca modülü eklemek

1. `src/modules/<modul-adi>/` klasörünü oluşturun. Modül kendi `types.ts`, `store.ts`, `core/` ve `components/` dosyalarını taşır.
2. `src/modules/registry.ts` dosyasına bir `ModuleInfo` kaydı ekleyin. Ana sayfa yalnızca buradaki çalışan modülleri gösterir; sahte "yakında" kartları eklemeyin.
3. `src/App.tsx` içine rotaları `lazy()` ile ekleyin.
4. Ortak arayüz parçalarını `src/components/ui.tsx` dosyasından kullanın.
5. Kalıcı veri gerekiyorsa `lib/db.ts` içinde **ayrı bir store** açın (`createStore('selohoca-<modul>', '<store>')`).
6. Dokümantasyon için `docs/gelistirici/<modul>-gelistirici.md` ve `docs/kilavuz/<modul>-kullanim-kilavuzu.md` dosyalarını oluşturun.

İleride sunucuya veya çok kullanıcılı yapıya geçilirse değişiklik `lib/db.ts` ile sınırlı kalacak şekilde tasarlanmıştır. Bileşenler doğrudan IndexedDB'ye erişmez.

---

## 10. Test

```bash
npm test
```

| Dosya | Kapsam |
|---|---|
| `core/__tests__/layout.test.ts` | Sıra, sütun okuma sırası, soru bölünmemesi, tam genişlik, manuel geçiş (boş sayfa yok), taşma küçültme, ölçek, alt bilgi |
| `core/__tests__/booklet.test.ts` | A ana sıra, determinizm, kitapçıkların farklılığı, bağlı blokların korunması, tek soruda kopya uyarısı, cevap anahtarı ve eşleştirme doğruluğu |
| `core/__tests__/misc.test.ts` | Beyaz kenar algoritması, Türkçe dosya adı (slug) |
| `core/__tests__/numberDetect.test.ts` | Numara adayı bulma, İ noktası birleştirme, satır/kutu ayrımı, nokta tespiti, karar kuralları ("5 kg" korunur), arka plan temizleme |

UI için otomatik test yoktur. Geliştirme sırasında puppeteer ile iki uçtan uca senaryo elle çalıştırıldı:

1. Yapıştırma, PDF'den 300 DPI kırpma, klavyeyle cevap girme, A/B/C + cevap anahtarı indirme, yeniden yükledikten sonra kalıcılık ve mobil görünüm.
2. Gri sayfa zemini ve sarı/mavi kutulu bir PDF'te geniş seçim → akıllı çerçeve, arka plan temizleme ve "7." "8." "12." "3)" numaralarının silinmesi ("5 kg" korunarak).

### Elle kontrol listesi (sürüm öncesi)

- [ ] Örnek bir PDF'den 10 soru alınıyor, eklenen bölgeler yeşil görünüyor.
- [ ] Ctrl+V ile ekran görüntüsü ekleniyor.
- [ ] Çift sütun, tam genişlik ve yeni sayfa ile çok sayfalı düzen doğru.
- [ ] B kitapçığındaki her sorunun anahtardaki cevabı doğru (eşleştirme tablosuyla kontrol).
- [ ] Türkçe karakterler PDF'te doğru (ğ ş ı İ ö ç ü).
- [ ] Sayfa yenilenince her şey yerinde, geri al/yinele çalışıyor.
- [ ] Yedek indir → sil → içe aktar ile sınav birebir geri geliyor.
- [ ] Telefonda (≈390 px) üç sekme kullanılabilir.

---

## 11. Yayınlama (Vercel)

`vercel.json` Vite çerçevesini, `dist` çıktı klasörünü ve SPA rewrite kuralını tanımlar. Bu sayede `/sinav-atolyesi/:id` gibi derin bağlantılar `index.html`'e düşer.

```bash
vercel            # önizleme dağıtımı
vercel --prod     # canlı
```

Alternatif olarak GitHub deposunu Vercel'e bağlayın; her push otomatik dağıtılır. Ortam değişkeni gerekmez.

> Veriler kullanıcının tarayıcısında durduğu için farklı alan adları (ör. önizleme URL'si ile canlı URL) **ayrı depolama** kullanır. Kullanıcıya tek bir URL verin.

---

## 12. Analitik (PostHog)

`src/lib/analytics.ts` anonim kullanım analitiğini yönetir.

- **Proje:** PostHog AB bölgesi (`eu.i.posthog.com`), proje ID `398930`. Panel: https://eu.posthog.com/project/398930
- **Anahtar:** `VITE_POSTHOG_KEY` (`phc_…` proje anahtarı; tarayıcıda çalışmak üzere tasarlanmış, herkese açık bir anahtardır) ve `VITE_POSTHOG_HOST`. İkisi de **yalnızca Vercel production** ortam değişkeni olarak tanımlıdır (`vercel env ls`).
  - Yerel geliştirmede ve yerel derlemelerde anahtar olmadığı için analitik **tamamen kapalıdır**; testler veri göndermez.
  - Gerekirse `.env.example` dosyasını `.env.local` olarak kopyalayın.
- **Gizlilik yapılandırması:**
  - Kapalı: `autocapture`, `rageclick`, ısı haritası, dead click, oturum kaydı, anketler.
  - Ayarlar: `person_profiles: 'identified_only'` (`identify` çağrılmaz, kişi profili oluşmaz), `respect_dnt: true`, `persistence: 'localStorage'`.
  - Açık: sayfa görüntüleme (`history_change`), sayfadan çıkış ve hata yakalama (`capture_exceptions`).
  - Her olaya `app_version` süper özelliği eklenir.
- **Yükleme:** `posthog-js` boşta (`requestIdleCallback`) tembel yüklenir. O ana kadarki olaylar kuyruğa alınır (en fazla 100).
- **Olaylar:** Tümü tiplidir; `AnalyticsEvents` arayüzünde listelenir. Yeni bir olay eklerken önce oraya ekleyin, sonra `track('olay_adi', {...})` çağırın.

  | Olay | Özellikler |
  |---|---|
  | `exam_created` | `source` |
  | `exam_duplicated`, `exam_imported`, `exam_deleted` | `exam_deleted` için `question_count` |
  | `exam_backup_downloaded` | `place` |
  | `pdf_opened` | `pages` |
  | `pdf_open_failed` | — |
  | `questions_added` | `source` (pdf/file/paste/drop), `count`, `numbers_removed` ve temizlik tercihleri |
  | `question_deleted` | — |
  | `question_edited` | `action`, `value` |
  | `booklets_reshuffled` | — |
  | `booklets_exported` | `booklet_count`, `include_key`, `zip`, `question_count`, `missing_answers`, `columns` |
  | `booklets_export_failed` | — |
  | `import_pref_changed` | `pref`, `value` |

- **Kural:** Olay özelliklerine kullanıcı içeriği (sınav adı, okul adı, dosya adı, görsel) **asla** eklenmez.
- **Öneri:** PostHog proje ayarlarında *Discard client IP data* seçeneğini açın.

## 13. Sürümleme

- **Tek kaynak `package.json` içindeki `version` alanıdır.** `vite.config.ts` bu alanı `__APP_VERSION__` olarak, derleme zamanını da `__BUILD_DATE__` olarak koda gömer. Bunları `src/lib/version.ts` dışa aktarır.
- **Son kullanıcı sürümü sayfaların en altında görür** (`AppFooter`). Editörde sürüm, ayarlar panelinin altında ve kısayollar penceresinde gösterilir (`VersionTag`).
- **Sürüm notları** kök dizindeki `CHANGELOG.md` dosyasındadır ve uygulamada `/surum-notlari` sayfasında açılır.
- **Anlamsal sürümleme:**
  - Hata düzeltmesi → yama (`0.2.1`)
  - Yeni özellik → ara sürüm (`0.3.0`)
  - Büyük/uyumsuz değişiklik → ana sürüm (`1.0.0`)

### Yeni sürüm çıkarma adımları

```bash
# 1) CHANGELOG.md'nin en üstüne yeni sürüm başlığını ve maddeleri ekle
# 2) Sürümü artır (git etiketi elle atılır)
npm version 0.3.0 --no-git-tag-version
# 3) Kontrol et
npm test && npm run build
# 4) Commit + etiket + yayın
git commit -am "v0.3.0: …"
git tag -a v0.3.0 -m "v0.3.0"
git push && git push --tags
npx vercel@latest --prod
```

## 14. Bilinen sınırlar ve yol haritası

### Bilinen sınırlar

- Taranmış (görsel tabanlı) PDF'lerde gerçek çözünürlük düşük olabilir. 300 DPI render ayrıntı yaratmaz.
- Şifreli PDF'ler desteklenmez.
- Bir PDF yeniden açılmadıkça daha önce eklenen bölgeler yalnızca aynı dosya adına göre işaretlenir.
- Daire/renkli kutu içindeki ya da "Soru 5" biçimindeki numaralar otomatik silinmez. Kullanıcı elle kırpar.
- Numara silindikten sonra ilk satır, numaranın genişliği kadar içeride başlayabilir.
- Arka plan temizleme açık gri tonlu grafik dolgularını da beyazlatabilir. Bu yüzden soru bazında kapatılabilir.
- `.selo.json` dosyası görselleri base64 olarak taşır. 100 soruda yaklaşık 30–60 MB olabilir.

### Faz 2 adayları (analiz dokümanından)

- Metin bloğu (bölüm başlığı, yönerge) ve numarasız açıklama bloğu ile gerçek gruplama
- Bölüm bazlı karıştırma (sabit bloklar arası bölgeler)
- Parlaklık/kontrast, gri tonlama
- Boşluk optimizasyonu (sırayı değiştirerek sayfa tasarrufu)
- Soru puanları ve puan tablosu
- Kaynak PDF'i projede saklayıp sonradan yeniden kırpma
- PWA (çevrimdışı kurulum)
