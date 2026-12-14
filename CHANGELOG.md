# Sürüm Notları

Selo Hoca'daki değişiklikler burada listelenir. Sürüm numaraları [anlamsal sürümleme](https://semver.org/lang/tr/) kurallarına uyar:

| Değişiklik türü | Örnek | Anlamı |
|---|---|---|
| **Yama** | `0.2.1` | Hata düzeltmesi |
| **Ara sürüm** | `0.3.0` | Yeni özellik |
| **Ana sürüm** | `1.0.0` | Büyük, geriye uyumsuz değişiklik |

## v0.3.0 — 14 Aralık 2026

### Yeni

- **Anonim kullanım istatistikleri (PostHog, AB sunucuları).** Hangi özelliklerin kullanıldığını görüp uygulamayı geliştirmek için toplanır. Örnek olaylar: "soru eklendi", "kitapçık indirildi", "PDF açıldı".
  - **Gönderilenler:** Yalnızca olay adları, sayılar ve sayfa geçişleri.
  - **Asla gönderilmeyenler:** Sınav adları, sorular, PDF'ler ve görseller.
  - **Kapalı olanlar:** Oturum kaydı ve otomatik tıklama takibi.
  - Tarayıcıdaki "Do Not Track" ayarına uyulur.
- Uygulama hataları otomatik raporlanır; sorunlar daha hızlı düzeltilebilir.

## v0.2.0 — 13 Aralık 2026

### Yeni

- **Arka planı temizle:** Taranmış kağıdın grisi, renkli kutu zeminleri ve lekeler beyaza çekilir, soluk yazı koyulaşır.
- **Akıllı çerçeve:** Soruyu geniş seçebilirsin. Fareyi bırakınca seçim sorunun tam sınırlarına oturur. PDF'ten alırken ve Kırp penceresinde çalışır.
- **Eski soru numarasını sil:** Kaynaktaki "2." gibi numara otomatik silinir, kağıtta yalnızca yeni numara görünür. "5 kg elma…" gibi sayıyla başlayan sorulara dokunulmaz.
- Temizlik seçenekleri tarayıcıda hatırlanır. Görsel yükleme ve yapıştırmaya da uygulanır. Soru bazında açılıp kapatılabilir.
- Yeni logo ve uygulama ikonları: Selo Hoca maskotu.
- Sayfa altında sürüm bilgisi ve bu sürüm notları.

### Düzeltmeler

- Pencerelerin alt kısmındaki boşluk eksikliği giderildi.
- Fare hızlı bırakıldığında seçimin eksik alınması düzeltildi.

## v0.1.0 — 13 Aralık 2026

İlk sürüm: **Sınav Atölyesi**.

- PDF'ten soru kırpma (300 DPI), görsel yükleme, Ctrl+V ile yapıştırma, sürükle-bırak.
- Kenar temizleme, döndürme, kırpma, orijinale dönme.
- A4 sınav kağıdı:
  - tek/çift sütun, antet, logo, öğrenci bilgi satırı;
  - tam genişlik soru, çözüm boşluğu, yeni sütun/sayfa geçişi.
- A/B/C/D kitapçıkları, cevap anahtarı ve eşleştirme tablosu. PDF ya da ZIP olarak indirme.
- Klavyeyle hızlı cevap girişi, geri al/yinele, otomatik kayıt, yedekleme (.selo.json).
- Telefon ve tablet uyumlu arayüz.
- Kullanım kılavuzu.
