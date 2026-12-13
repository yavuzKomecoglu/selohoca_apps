# Selo Hoca

> *Sen dersini anlat hocam, gerisini Selo halleder.*

Öğretmenler için dijital araçlar. İlk modül: **Sınav Atölyesi**. PDF ve görsellerden soruları kırpar, A4 sınav kağıdına dizer, A/B/C/D kitapçıklarını ve cevap anahtarını baskıya hazır PDF olarak üretir.

- Sunucu, üyelik ve veritabanı yoktur. Her şey tarayıcıda çalışır, veriler tarayıcıda (IndexedDB) saklanır.
- Mobil uyumludur: telefonda ve tablette alt sekmelerle çalışır.

## Başlangıç

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # birim testleri
npm run build     # production build (dist/)
```

## Sürüm

Güncel sürüm `package.json` dosyasındadır ve uygulamada her sayfanın altında görünür. Yeni sürüm çıkarma adımları geliştirici dokümanının *Sürümleme* bölümündedir.

## Yayınlama

Vercel'e hazırdır (`vercel.json`):

```bash
vercel --prod
```

## Dokümanlar

| Doküman | İçerik |
|---|---|
| [Kullanım kılavuzu](docs/kilavuz/sinav-atolyesi-kullanim-kilavuzu.md) | Öğretmenler için adım adım kullanım (uygulamada `/kilavuz`) |
| [Geliştirici dokümanı](docs/gelistirici/sinav-atolyesi-gelistirici.md) | Mimari, veri modeli, mizanpaj motoru, yeni modül ekleme, test, dağıtım |
| [Analiz dokümanı](docs/sinav-atolyesi-analiz.md) | Ürün kapsamı ve kararların gerekçeleri |
| [Sürüm notları](CHANGELOG.md) | Sürümler ve değişiklikler (uygulamada `/surum-notlari`) |

## Lisanslar

Noto Sans yazı tipi SIL Open Font License 1.1 ile dağıtılır (`public/fonts`).
