# Selo Hoca — Sınav Atölyesi · Analiz Dokümanı (v0 / Kişisel MVP)

> **Slogan:** "Sen dersini anlat hocam, gerisini Selo halleder."
> **Tarih:** 13.12.2026 · **Kullanıcı:** Tek kişi (uygulamanın sahibi) · **Platform:** Masaüstü tarayıcı (Chrome)

---

## 1. Özet ve temel karar

Selo Hoca, öğretmen araçlarını toplayacak bir web uygulamasıdır. Şu an tek modül var: **Sınav Atölyesi**.

Sınav Atölyesi tek bir işi iyi yapar:

> **PDF veya görselden soruları kırp → A4 sınav kağıdına diz → A/B kitapçıklarını ve cevap anahtarını PDF olarak indir.**

**Temel mimari kararı:** Sunucu yok, veritabanı yok, giriş yok. Uygulama tamamen tarayıcıda çalışan statik bir web sayfasıdır. Veriler tarayıcının kendi deposunda (IndexedDB) tutulur. Yedek için proje tek bir `.selo.json` dosyası olarak dışa aktarılabilir.

Bunun sonuçları:
- `npm run dev` ile çalışır, istenirse herhangi bir statik hostinge (Netlify / Vercel / GitHub Pages) tek komutla konur.
- Bakım maliyeti sıfıra yakın. Kırılacak backend yok.
- Bedeli: Veriler tek tarayıcıda yaşar. Tarayıcı verisi temizlenirse projeler gider. Bu yüzden "Projeyi dışa aktar" düğmesi MVP'de var.

---

## 2. Verilen fikir dokümanının değerlendirmesi

Fikir dokümanı iyi düşünülmüş ama **çok kullanıcılı, ticari bir ürün** için yazılmış. Bu ihtiyaç "sadece ben kullanacağım, en basit ama işe yarar" olunca çoğu gereksinim maliyet getiriyor, değer getirmiyor. Aşağıda neyi aldığım, neyi sadeleştirdiğim ve neyi attığım var.

| Fikir dokümanındaki madde | Karar | Gerekçe |
|---|---|---|
| PDF.js ile sayfa render, manuel dikdörtgen kırpma | **Alındı** | Uygulamanın kalbi. |
| Kırpımı ekran görüntüsünden değil yüksek çözünürlükte yeniden render ile alma | **Alındı** | Baskı kalitesini belirleyen tek şey bu. Ucuz da. |
| Görsel yükleme + panodan yapıştırma (Ctrl+V) | **Alındı** | Ekran görüntüsünden soru almak en sık kullanılacak yol olabilir. |
| Beyaz kenar temizleme (auto-trim) | **Alındı** | Basit bir eşik algoritması. Mizanpajı belirgin şekilde iyileştirir. |
| Soru listesi, sürükle-bırak sıralama, silme | **Alındı** | Zorunlu. |
| Cevap (A–E) girişi | **Alındı** | Kitapçık ve cevap anahtarı için zorunlu. |
| A4, tek/çift sütun, antet, kenar boşluğu, soru arası boşluk | **Alındı** | Zorunlu. |
| Otomatik sayfalama, soru bölünmemesi | **Alındı** | Zorunlu. |
| Önizleme ve PDF'in aynı layout planını kullanması | **Alındı** | "Ekranda gördüğün = basılan" garantisi. Mimariyi de sadeleştiriyor. |
| Seeded karıştırma, A/B(/C/D) kitapçık, cevap anahtarı | **Alındı** | Zorunlu. |
| Soru başına çözüm boşluğu, tam genişlik, ölçek | **Alındı** | Küçük ama işe yarar özellikler. |
| 90° döndürme | **Alındı (ucuz)** | Yan taranmış sayfalar için. |
| Gruplama (ortak paragraf + bağlı sorular) | **Sadeleştirildi → Faz 2** | Karmaşıklığın büyük kısmı burada. MVP'de "bu soruyu bir öncekine bağla" bayrağı yeterli olur. Karıştırmada birlikte hareket ederler. |
| Bölüm başlığı / sabit blok / karıştırma bölgeleri | **Faz 2** | Tek dersli, tek bölümlü sınavda gerek yok. |
| Manuel sütun/sayfa sonu | **Alındı (basit)** | Soruya "bundan önce yeni sayfa/sütun" bayrağı. Ayrı bir öğe tipi değil. |
| Undo/redo | **Sadeleştirildi** | Genel undo/redo yok. Görsel düzenlemede "orijinale dön" var, silmede onay var. |
| Non-destructive edit recipe | **Sadeleştirildi** | Kırpılan orijinal PNG saklanır, trim/döndürme sonucu ayrı PNG olarak üretilir. "Sıfırla" orijinale döner. Recipe sistemi gereksiz. |
| ZIP indirme | **Alındı (ucuz)** | JSZip ile birkaç satır. Tek tek indirmek de mümkün. |
| C/D kitapçıkları | **Alındı** | A/B yapınca C/D bedava geliyor. |
| Antet şablonları, logo | **Logo alındı, şablon yok** | Tek antet, alanları doldurulur. Son kullanılan antet yeni sınavlara kopyalanır. |
| Otomatik soru numarası kapatma (görseldeki numarayı örtme) | **Atıldı** | Kırparken numarayı dışarıda bırakmak yeterli. |
| Minimum okunabilir ölçek, export engelleme | **Sadeleştirildi** | Sayfaya sığmayan soru otomatik olarak sayfaya sığacak şekilde küçültülür ve kırmızı uyarı gösterilir. Export engellenmez. |
| Boşluk optimizasyonu (yeniden sıralama) | **Faz 2** | Güzel ama şart değil. |
| Parlaklık/kontrast | **Faz 2** | Soluk taramalar için ileride. |
| Erişilebilirlik, klavye desteği | **Asgari** | Temel kısayollar (Del, Ctrl+V, Enter). Tam a11y tek kullanıcı için öncelik değil. |
| Dosya boyutu limitleri (50 MB / 200 sayfa…) | **Gevşek** | Sabit limit koymak yerine tembel sayfa render yeterli. Çok büyük dosyada sadece uyarı. |
| Şifreli/bozuk PDF hatası | **Alındı (tek mesaj)** | "Bu PDF açılamadı" mesajı yeterli. |
| AI/OCR, soru bankası, online sınav, optik, üyelik, bulut | **Kapsam dışı** | Fikir dokümanıyla aynı. |

**Fikir dokümanında eksik bulduğum ve eklediğim noktalar:**
1. **Türkçe karakter sorunu (kritik):** PDF üretiminde standart PDF fontları `ğ, ş, ı, İ` karakterlerini desteklemez. Antet ve cevap anahtarı bozuk çıkar. Bir TTF font (ör. Noto Sans veya Inter) PDF'e gömülmelidir.
2. **Depolama tipi:** Görseller `localStorage` kotasını (~5 MB) birkaç soruda doldurur. IndexedDB şart.
3. **Yedekleme:** DB olmadığı için tek veri kaybı riski tarayıcı temizliği. Dışa/içe aktarma MVP'ye alındı (fikir dokümanında P1 idi).
4. **Kırpma kalitesi tekniği:** Sadece seçilen bölge yüksek ölçekte render edilir. Böylece 300 DPI'da bütün sayfayı belleğe almak gerekmez.
5. **Cevap girişi hızı:** Soru eklerken veya listede klavyeden `A–E` tuşuyla cevap girmek. 20 soruluk sınavda en çok zaman alan adım bu olacak.

---

## 3. Referanslardan alınanlar

- **OnlineTestMaker** (onlinetestmaker.net/tr/app): Görsel temelli soru toplama yaklaşımı. PDF'den dikdörtgen kırpma, beyaz kenar temizleme, kitapçık ve cevap anahtarı akışı.
- **Doraty** (doraty.com.tr): Baskı odaklı A4 editör hissi. Sütun ve boşluk ayarları, antet, kitapçık.

Bunlardan yalnızca **iş akışı fikri** alınır. Kod, logo, grafik ve görsel tasarım kopyalanmaz. AI, online sınav ve optik okuyucu gibi özellikleri yoktur.

---

## 4. Ana kullanım senaryosu (tek akış)

1. Ana sayfada **"Yeni Sınav"** tıklanır. Sınav adı girilir.
2. Editörde **"PDF'den Soru Al"** tıklanır, PDF seçilir.
3. Sayfada fareyle dikdörtgen çizilir. **Enter** (veya "Ekle") ile soru eklenir. Modal açık kalır. Sıradaki soru seçilir. Sayfalar arasında gezinilir.
4. Alternatif: Ekran görüntüsü alıp editörde **Ctrl+V** ile yapıştırmak veya görselleri sürükleyip bırakmak.
5. Modal kapatılır. Sol listede sorular görünür. Sıralama sürükle-bırak ile düzenlenir. Her sorunun cevabı tıklanarak veya klavyeyle girilir.
6. Sağ panelden antet (okul, ders, sınıf, tarih, süre) ve düzen (tek/çift sütun, boşluklar) ayarlanır. Ortadaki A4 önizleme anında güncellenir.
7. **"İndir"** → A, B kitapçıkları seçilir → `matematik-A.pdf`, `matematik-B.pdf`, `matematik-cevap-anahtari.pdf` (veya tek ZIP) iner.

**Başarı ölçütü:** 10 soruluk bir PDF'den iki sütunlu A/B kitapçığı + cevap anahtarı ~5 dakikada üretilir. Baskıda sorular net okunur. B kitapçığındaki cevaplar doğru eşleşir.

---

## 5. Kapsam

### 5.1 MVP (Faz 1) — "kullanılabilir" olması için gerekenler

| ID | Özellik |
|---|---|
| M1 | Ana sayfa: sınav listesi (ad, tarih, soru sayısı), yeni / aç / yeniden adlandır / kopyala / sil |
| M2 | PDF'den soru alma modalı: sayfa gezinme, zoom, dikdörtgen seçim, yüksek çözünürlükte kırpma, art arda ekleme |
| M3 | Görsel ekleme: dosya seç, sürükle-bırak, Ctrl+V ile panodan yapıştır (PNG/JPEG/WebP) |
| M4 | Soru düzenleme: auto-trim (açık/kapalı), 90° döndür, yeniden kırp, orijinale dön |
| M5 | Soru listesi: sürükle-bırak sıralama, sil, çoğalt, cevap (A–E / boş) |
| M6 | Soru ayarları: ölçek (%), tam genişlik, çözüm boşluğu (mm), "öncesinde yeni sütun/sayfa", "önceki soruya bağlı" |
| M7 | Sınav ayarları: antet alanları + logo, tek/çift sütun, kenar boşluğu, sütun arası, soru arası, numara stili |
| M8 | Mizanpaj motoru + canlı A4 önizleme (çok sayfa, dikey kaydırma) |
| M9 | Kitapçık: A + seçilebilir B/C/D, seeded karıştırma, "yeniden karıştır" |
| M10 | Çıktı: kitapçık PDF'leri + tek cevap anahtarı PDF'i (A↔B eşleşme tablosuyla), tek tek veya ZIP |
| M11 | Otomatik kayıt (IndexedDB) + proje dışa/içe aktarma (`.selo.json`) |

### 5.2 Faz 2 — ihtiyaç olursa

- Gerçek gruplama: ortak paragraf/açıklama bloğu (numarasız) + bağlı sorular
- Metin bloğu (bölüm başlığı, yönerge yazısı)
- Bölüm bazlı karıştırma (sabit bloklar arası bölgeler)
- Parlaklık/kontrast, gri tonlama (fotokopi dostu)
- Boşluk optimizasyonu (sırayı değiştirerek sayfa tasarrufu)
- Soru puanları ve puan tablosu
- Kaynak PDF'i projede saklayıp sonradan yeniden kırpma
- Diğer Selo Hoca modülleri

### 5.3 Kapsam dışı

AI/OCR, otomatik soru tespiti, denklem editörü, görsel içindeki şıkları karıştırma, soru bankası, online sınav, optik okuyucu, öğrenci/sınıf yönetimi, üyelik, bulut senkron, Word çıktısı, mobil editör.

---

## 6. Ekranlar

### 6.1 Ana sayfa `/`

```
┌──────────────────────────────────────────────────────┐
│  Selo Hoca                                           │
│  "Sen dersini anlat hocam, gerisini Selo halleder."  │
├──────────────────────────────────────────────────────┤
│  [ Sınav Atölyesi ]  (tek modül kartı)               │
│                                                      │
│  [+ Yeni Sınav]   [İçe Aktar (.selo.json)]           │
│                                                      │
│  Son sınavlar                                        │
│  • 8-A Matematik 1. Yazılı · 20 soru · 12.12  [⋯]    │
│  • Fen Deneme 3            · 40 soru · 10.12  [⋯]    │
└──────────────────────────────────────────────────────┘
```

Başka modüller için sahte buton gösterilmez.

### 6.2 Editör `/sinav/:id`

```
┌─────────────────────────────────────────────────────────────────┐
│ ← | Sınav adı (düzenlenebilir) | Kaydedildi ✓ | Zoom | [İndir] │
├──────────────┬───────────────────────────────┬──────────────────┤
│ SORULAR      │                               │ AYARLAR          │
│ [PDF'den Al] │      A4 önizleme sayfaları    │ (seçili soru     │
│ [Görsel Ekle]│      (dikey, gerçek oran)     │  varsa: soru     │
│              │                               │  ayarları,       │
│ 1 ▢ thumb  A │   ┌──────────┐                │  yoksa: sınav    │
│ 2 ▢ thumb  C │   │ antet    │                │  ayarları)       │
│ 3 ▢ thumb  — │   │ 1.  │ 4. │                │                  │
│ ...          │   │ 2.  │ 5. │                │ Önizleme:        │
│              │   │ 3.  │    │                │ (•) A ( ) B      │
│              │   └──────────┘                │                  │
└──────────────┴───────────────────────────────┴──────────────────┘
```

- Sol (~280 px): soru listesi. Küçük resim, numara ve cevap rozeti. Sürükle-bırak ile sıralanır.
- Orta: A4 sayfaları. Soruya tıklayınca soldaki öğe ve sağ panel seçilir.
- Sağ (~300 px): seçili soru varsa soru ayarları, yoksa sınav ayarları (antet + düzen).
- Önizlemede A/B geçişi: B kitapçığının nasıl göründüğünü kontrol etmek için.
- Klavye: `Del` sil, `A–E` cevap ata, `0`/`Backspace` cevabı temizle, `↑/↓` seçim, `Ctrl+V` yapıştır.

### 6.3 PDF'den soru alma modalı (tam ekran)

```
┌──────────┬──────────────────────────────────────┬──────────────┐
│ Sayfa 1  │                                      │ Önizleme     │
│ Sayfa 2  │   PDF sayfası (zoom/kaydır)          │ [kırpılmış]  │
│ Sayfa 3◀ │   fareyle dikdörtgen çiz             │ ☑ Kenarları  │
│ ...      │   ┌─────────┐                        │   temizle    │
│          │   │ seçim   │                        │ [Ekle ⏎]     │
│          │   └─────────┘                        │ Eklenen: 7   │
└──────────┴──────────────────────────────────────┴──────────────┘
```

- Sol: sayfa küçük resimleri (tembel üretilir).
- Seçim çizilir, köşelerden düzeltilebilir. `Esc` seçimi iptal eder. `Enter` ekler.
- Ekledikten sonra seçim temizlenir, modal açık kalır. Bu sayfada daha önce eklenmiş bölgeler soluk çerçeveyle gösterilir. Böylece aynı soru iki kez alınmaz.
- Açılamayan PDF için tek bir anlaşılır hata mesajı gösterilir.

### 6.4 İndirme dialogu

- Kitapçıklar: A (her zaman) ☐B ☐C ☐D
- ☑ Cevap anahtarı
- Dosya adı öneki (sınav adından türetilir, ör. `8a-matematik`)
- [Yeniden karıştır] → yeni seed üretir. Önizleme güncellenir.
- Cevabı boş soru varsa uyarı: "3 sorunun cevabı girilmemiş. Yine de indir?"
- [Ayrı ayrı indir] / [ZIP indir]

---

## 7. Veri modeli

Tamamı TypeScript tipleri. IndexedDB'de iki "store" var: `exams` (JSON) ve `blobs` (görseller).

```ts
type Exam = {
  id: string;              // uuid
  name: string;
  createdAt: number;
  updatedAt: number;
  header: Header;
  layout: LayoutSettings;
  questions: Question[];   // dizi sırası = A kitapçığı sırası
  booklets: { seed: number; codes: ('A'|'B'|'C'|'D')[] };
};

type Question = {
  id: string;              // uuid, kalıcı; numara buradan değil sıradan türetilir
  originalBlobId: string;  // kırpılan ilk PNG (değişmez)
  imageBlobId: string;     // trim/döndürme uygulanmış, kullanılan PNG
  widthPx: number;
  heightPx: number;
  dpi: number;             // kaynak çözünürlüğü, baskı boyutu hesabı için
  trim: boolean;
  rotation: 0 | 90 | 180 | 270;
  answer: 'A'|'B'|'C'|'D'|'E'|null;
  scale: number;           // 1 = doğal boyut (sütuna sığdırma sonrası)
  fullWidth: boolean;
  solutionSpaceMm: number;
  breakBefore: 'none' | 'column' | 'page';
  linkedToPrev: boolean;   // önceki soruyla birlikte hareket eder (basit gruplama)
  source?: { fileName: string; page: number; rect: [number,number,number,number] }; // normalize 0–1
};

type Header = {
  school: string; title: string; subject: string; grade: string;
  date: string; duration: string;
  showNameFields: boolean;   // Ad Soyad / No / Sınıf satırı
  logoBlobId?: string;
};

type LayoutSettings = {
  columns: 1 | 2;
  marginMm: number;         // varsayılan 12
  columnGapMm: number;      // varsayılan 8
  questionGapMm: number;    // varsayılan 4
  columnDivider: boolean;   // sütun arası çizgi
  numberStyle: '1.' | '1)' | 'Soru 1';
  numberFontPt: number;
};
```

**Koordinat notu:** `source.rect` PDF sayfasının görünür alanına göre normalize edilmiş `[x, y, w, h]` değerleridir (0–1, sol üst köşe orijin, sayfa rotasyonu uygulanmış hâl). Sadece bilgi amaçlıdır. MVP'de yeniden kırpma için kaynak PDF saklanmaz.

---

## 8. Mizanpaj motoru

**Prensip:** Tek bir saf fonksiyon var: `computeLayout(exam, order) → LayoutPlan`. Hem HTML önizleme hem PDF üretici bu planı çizer. Sayfalama başka hiçbir yerde tekrar yapılmaz.

```ts
type PlacedItem = {
  questionId: string;
  displayNumber: number;
  pageIndex: number;
  xMm: number; yMm: number;
  widthMm: number; heightMm: number;   // görsel kutusu
  overflow?: boolean;                  // sığmadığı için küçültüldü
};
type LayoutPlan = { pages: { items: PlacedItem[] }[]; headerHeightMm: number };
```

**Algoritma (sırayı koruyan basit akış):**

1. Sayfa 210×297 mm. İçerik alanı = sayfa − kenar boşlukları − alt bilgi (≈8 mm). İlk sayfada ayrıca antet yüksekliği düşülür. Devam sayfalarında ince bir üst bilgi olur: sınav adı + kitapçık kodu.
2. Sütun genişliği = (içerik genişliği − sütun arası) / sütun sayısı.
3. Her soru için:
   - Görselin doğal genişliği `widthPx / dpi * 25.4` mm olarak hesaplanır. Sütun genişliğini (tam genişlikse içerik genişliğini) aşarsa sütuna sığdırılır. Ardından `scale` uygulanır. Yükseklik en-boy oranından hesaplanır.
   - Kutu yüksekliği = görsel + çözüm boşluğu. Numara, görselin sol üstünde ayrı bir sütunda (≈7 mm) durur.
   - `breakBefore` varsa sonraki sütuna/sayfaya geçilir. Mevcut sütun zaten boşsa hiçbir şey yapılmaz. Böylece boş sayfa üretilmez.
   - Mevcut sütunda yer yoksa sonraki sütuna, o da yoksa yeni sayfaya geçilir.
   - **Tam genişlik soru:** İki sütunun mevcut en alt noktası alınır. Soru, onun altına tam genişlikte yerleşir. Sonrasında iki sütun bu y'den devam eder. Yer yoksa yeni sayfaya geçer.
   - Boş bir sütuna/sayfaya bile sığmıyorsa soru sığacak kadar küçültülür, `overflow: true` işaretlenir ve listede kırmızı uyarı gösterilir. Sessizce kırpılmaz.
4. Okuma sırası: sol sütun yukarıdan aşağı → sağ sütun → sonraki sayfa.
5. Alt bilgi: `Sayfa 2 / 4 · A Kitapçığı`.

**Antet:** Sabit bir HTML/PDF şablonudur. Yüksekliği seçili alanlara göre sabit hesaplanır, ölçüm gerekmez. Örnek: logo + 3 satır metin + ad-soyad satırı ≈ 32 mm.

---

## 9. Kitapçık ve cevap anahtarı

1. Sorular **bloklara** ayrılır. `linkedToPrev = true` olan soru önceki soruyla aynı blokta kalır.
2. A = orijinal sıra.
3. B/C/D: `seed + harfKodu` ile türetilmiş deterministik PRNG (ör. mulberry32) üzerinden **Fisher–Yates** ile blok sırası karıştırılır. Blok içi sıra korunur.
4. Sonuç A ile aynı çıkarsa (çok az soru varsa olabilir) en fazla 10 deneme yapılır, sonra uyarı gösterilir. Sonsuz döngü olmaz.
5. `breakBefore` bayrakları soruyla birlikte gider. (Faz 2'de bölge sınırı olabilir. MVP'de bu tutarlı ve yeterli.)
6. Cevaplar `questionId` üzerinden taşınır. Her kitapçık için numara → cevap listesi yeniden üretilir. Boş cevap `—` olarak gösterilir.
7. Görsel içindeki şıklar karıştırılmaz. "Önceki soruya göre…" türü bağımlılıklar `linkedToPrev` ile işaretlenir.

**Cevap anahtarı PDF'i (tek dosya):**
- Her kitapçık için kompakt tablo: `1-A 2-C 3-B …` (5'li sütunlar halinde)
- Eşleşme tablosu: `A no | B no | C no | D no | Cevap`
- Öğretmenin hangi kitapçığa baktığı her sayfada belirgin olur.

**Dosya adları:** `{önek}-A.pdf`, `{önek}-B.pdf`, `{önek}-cevap-anahtari.pdf`, `{önek}-kitapciklar.zip`. Önek, sınav adından Türkçe karakterleri sadeleştirerek üretilir (`8-A Matematik` → `8a-matematik`).

---

## 10. Görsel işleme detayları

**PDF'den kırpma (kalite için kritik):**
- Ekranda sayfa, görüntüleme ölçeğinde render edilir.
- Kullanıcının seçimi ekran koordinatından PDF sayfa koordinatına çevrilir. Bu çevirmede zoom, `devicePixelRatio` ve sayfa rotasyonu (`viewport.convertToPdfPoint`) hesaba katılır.
- Kırpım için **yalnızca seçilen bölge**, PDF.js'te `scale = 300/72` ve uygun `transform`/offset verilerek ayrı bir canvas'a render edilir. Ekran görüntüsü kullanılmaz.
- Sonuç PNG olarak `blobs` store'una yazılır. `dpi = 300` kaydedilir.
- Taranmış (görsel tabanlı) PDF'lerde gerçek çözünürlük düşük olabilir. 300 DPI render ayrıntı yaratmaz, sadece büyütür. MVP'de uyarı yoktur, bilinçli olarak kabul edilir.

**Yüklenen görseller:** Baskı boyutu için varsayılan `dpi = 150` varsayılır. Ekran görüntüleri böylece makul boyutta çıkar. Ölçek ile ayarlanabilir.

**Auto-trim:**
- Görsel gri tona çevrilir. Piksel değeri < 235 (ayarlanabilir eşik) olan satır/sütunların sınırı bulunur.
- Her yöne ~8 px pay bırakılır.
- Tamamen beyaz görselde işlem yapılmaz.
- Varsayılan açıktır. Soru bazında kapatılabilir.

**Döndürme:** Canvas ile 90° adımlarla döndürülür, sonra trim yeniden uygulanır. Hepsi `originalBlobId`'den yeniden üretilir. "Orijinale dön" her şeyi sıfırlar.

---

## 11. PDF üretimi

- **pdf-lib** ile vektör sayfa oluşturulur. Her soru PNG'si `LayoutPlan` koordinatlarına (mm → pt: `× 72/25.4`) yerleştirilir.
- Metinler (antet, numara, alt bilgi, cevap anahtarı) gömülü TTF ile yazılır: **Noto Sans** (Regular + Bold, `@pdf-lib/fontkit`). Türkçe karakterler bu sayede doğru çıkar.
- Aynı PNG her kitapçıkta tekrar gömülmez. Her PDF'te bir kez embed edilir, referansla kullanılır.
- Çok sayıda kitapçık için **JSZip** ile ZIP yapılır.
- Çıktı tarayıcıda üretilir ve `a` etiketiyle indirilir. Sunucu gerekmez.

---

## 12. Teknik yığın

| Katman | Seçim | Neden |
|---|---|---|
| Build | **Vite + React + TypeScript** | En hızlı kurulum, statik çıktı |
| Stil | **Tailwind CSS** | Hızlı, ayrı CSS dosyası yönetimi yok |
| Durum | **Zustand** | Basit global store, boilerplate yok |
| Depolama | **idb-keyval** (IndexedDB) | Görsel blob'ları için yeterli kota, minimal API |
| PDF okuma | **pdfjs-dist** | Standart |
| PDF yazma | **pdf-lib** + **@pdf-lib/fontkit** | Saf JS, font gömme |
| Sürükle-bırak | **@dnd-kit/sortable** | Liste sıralama |
| ZIP | **JSZip** | Standart |
| Router | **react-router** (2 rota) veya hash tabanlı basit geçiş | Basitlik |

Test: Mizanpaj ve karıştırma saf fonksiyonlar olduğu için **Vitest** ile birim testi yazılır. Bunlar en kritik iki parça. UI testleri yazılmaz.

### Klasör yapısı (öneri)

```
selohoca_apps/
├─ docs/sinav-atolyesi-analiz.md
├─ public/fonts/NotoSans-{Regular,Bold}.ttf
├─ src/
│  ├─ main.tsx, App.tsx              # rotalar
│  ├─ pages/Home.tsx
│  ├─ modules/sinav-atolyesi/
│  │  ├─ EditorPage.tsx
│  │  ├─ components/                 # QuestionList, A4Preview, SettingsPanel, PdfImportModal, ExportDialog
│  │  ├─ core/
│  │  │  ├─ layout.ts                # computeLayout (saf)
│  │  │  ├─ booklet.ts               # blok, seeded shuffle, cevap eşleştirme (saf)
│  │  │  ├─ image.ts                 # trim, rotate, crop
│  │  │  ├─ pdfImport.ts             # pdf.js yardımcıları
│  │  │  └─ pdfExport.ts             # pdf-lib çıktı + cevap anahtarı
│  │  ├─ store.ts                    # zustand
│  │  └─ types.ts
│  └─ lib/db.ts                      # idb-keyval sarmalayıcı, export/import
└─ package.json
```

`modules/` yapısı ileride yeni Selo Hoca modülleri eklemeyi kolaylaştırır. Bu, ayrı bir soyutlama gerektirmeyen tek mimari öngörüdür.

---

## 13. Riskler ve dikkat edilecekler

| Risk | Önlem |
|---|---|
| Türkçe karakterler PDF'te bozuk çıkar | TTF font gömme (Bölüm 11) — ilk PDF denemesinde kontrol edilir |
| Önizleme ile PDF farklı görünür | Tek `LayoutPlan`, birim hep mm. Önizleme CSS'te `mm` birimi ile mutlak konum kullanır. |
| Kırpım bulanık çıkar | Ekran canvas'ı değil, 300 DPI yeniden render |
| Büyük PDF'te tarayıcı yavaşlar | Sayfalar ve thumbnail'ler tembel render edilir. Aynı anda tek yüksek çözünürlüklü sayfa tutulur. |
| Tarayıcı verisi silinir | `.selo.json` dışa aktarma. Ana sayfada "son yedek: X gün önce" küçük hatırlatması (opsiyonel). |
| `.selo.json` çok büyür | Görseller base64 gömülür. 100 soru × ~300 KB ≈ 30–40 MB. Kabul edilebilir. |
| Seçim koordinatları kayar (zoom/DPR) | PDF.js `viewport.convertToPdfPoint` kullanılır. Elle hesap yapılmaz. |

---

## 14. Geliştirme adımları ve kabul kriterleri

Her adım tek başına çalışır durumda bitirilir.

| Adım | İçerik | Kabul kriteri |
|---|---|---|
| **1. İskelet** | Vite+React+TS+Tailwind, ana sayfa, editör rotası, IndexedDB'de sınav CRUD, otomatik kayıt | Sınav oluştur → sayfayı yenile → sınav duruyor |
| **2. Görsel ekleme** | Dosya/sürükle/Ctrl+V, soru listesi, sıralama, silme, cevap atama, auto-trim, döndürme | 5 ekran görüntüsü yapıştırılır, sıralanır, cevaplar girilir |
| **3. Mizanpaj + önizleme** | `computeLayout` + birim testleri, A4 önizleme, antet, tek/çift sütun, boşluklar, tam genişlik, sayfa/sütun sonu | 20 soru iki sütunda birden çok sayfaya doğru akar, hiçbir soru bölünmez |
| **4. PDF çıktı (A)** | pdf-lib, font gömme, A kitapçığı | Basılan PDF önizlemeyle aynı, Türkçe karakterler doğru, sorular net |
| **5. PDF'den soru alma** | PDF.js modal, seçim, 300 DPI kırpım | Örnek PDF'den 10 soru art arda alınır, baskıda net |
| **6. Kitapçık + cevap anahtarı** | Seeded shuffle + testleri, B/C/D, cevap anahtarı PDF, ZIP | B kitapçığındaki her sorunun anahtardaki cevabı doğru. Aynı seed hep aynı sırayı üretir. |
| **7. Yedek + cilalama** | Dışa/içe aktarma, kısayollar, boş cevap uyarısı, hata mesajları | Proje dışa aktarılır, silinir, içe aktarılır, birebir geri gelir |

**Not:** Adım 2'nin (görsel yapıştırma) PDF modalından önce gelmesi bilinçlidir. Mizanpaj ve PDF çıktısı en erken bu şekilde test edilebilir. PDF modalı en karmaşık UI parçasıdır ve sağlam bir temelin üstüne gelir.

---

## 15. Açık sorular (geliştirmeyi engellemez, varsayılanlar yazıldı)

1. **Şık sayısı:** A–E mi, A–D mi? → Varsayılan A–E. Sınav ayarından "4 şık" seçilebilir.
2. **Antet düzeni:** Belirli bir okul formatı var mı? → Varsayılan: üstte ortalı okul adı + sınav adı, altında ders/sınıf/tarih/süre satırı, sağda Ad-Soyad/No/Puan kutusu.
3. **Kitapçık kodu nerede görünsün?** → Varsayılan: antetin sağ üstünde büyük harf (`A`) ve her sayfanın alt bilgisinde.
4. **Klasik (açık uçlu) sınav da olacak mı?** → Çözüm boşluğu ayarı bunu zaten karşılar. Cevap boş bırakılır, anahtar üretilmez.
5. **Yayın:** Sadece yerelde mi (`npm run dev`), yoksa her cihazdan erişim için statik hostingde mi? → Varsayılan: yerel. Hosting sonradan tek komutla yapılabilir. Veriler yine cihaz bazlı kalır.
