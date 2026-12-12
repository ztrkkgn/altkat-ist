# ALTKAT // İST — İstanbul Yeraltı Etkinlik Radarı

> **Biletix'te yok. VIP loca yok. Kapıda nakit ve askıda bilet.**
> Kadıköy, Moda, Beyoğlu, Tomtom, Asmalımescit ve Galata'daki küçük bar konserleri, bağımsız oda tiyatroları, DIY punk geceleri, doğaçlama caz kulüpleri ve fanzin buluşmaları için **Instagram akışlarından otomatik beslenen** alternatif İstanbul etkinlik takvimi.
>
> **Canlı Site:** https://ztrkkgn.github.io/altkat-ist/ · **X (Twitter):** [@AltKatIst](https://x.com/AltKatIst)

---

## Neden ALTKAT?

İstanbul'un gerçek bağımsız kültür hayatı büyük bilet portallarında değil; kapasitesi 70–190 kişilik mekanların **hafta başı Instagram'a attığı afişlerde** dönüyor. **ALTKAT**, ana akım arena ve kurumsal sponsor gürültüsünü otomatik filtreleyerek yalnızca bağımsız/yeraltı mekanları tek bir radarda toplar.

### Öne Çıkan Özellikler

- **Risograph / Xerox Zine Tasarım Dili**: Yüksek kontrastlı `Gece Baskısı` (karbon siyah + vermilion kırmızı + acid lime) ve `Kağıt Baskı` (gazete/fanzin kağıdı) tema geçişi, kırpma işaretli prosedürel **Risograph Afiş Duvarı** ve korsan radyo canlı akış şeridi.
- **Çok Katmanlı Instagram & Sosyal Medya Tarama Motoru (`pipeline/`)**:
  - `ApifyInstagramAdapter` (`APIFY_TOKEN`) — Küçük mekanların herkese açık Instagram profillerinden gönderi + afiş görseli çekimi.
  - `MetaGraphAdapter` (`IG_ACCESS_TOKEN` + `IG_BUSINESS_ACCOUNT_ID`) — Resmi Meta Instagram Graph Business Discovery API entegrasyonu.
  - `RssHubAdapter` (`RSSHUB_BASE_URL`) — Kendi sunucundaki RSSHub/JSON akışları.
  - `FixtureReplayAdapter` — Sıfır API anahtarıyla yerelde tüm Türkçe ayrıştırıcı, ana akım filtresi ve JSON üretimini test etme.
- **Türkçe + İngilizce Yeraltı Caption NLP Ayrıştırıcısı (`src/lib/captionParser.ts`)**:
  - Türkçe tarih ifadeleri (`14 Aralık`, `14.12`, `Bu gece`, `Yarın`, `Cumartesi`), kapı/sahne saatleri (`Kapı: 20:30 / Sahne: 21:30`, `23:00 - 05:00`), kapı politikası (`Ücretsiz`, `Kapıda 250₺`, `Askıda bilet`, `Bağış usulü`, `DM isim listesi`), line-up ve disiplin tespiti.
  - **Ana Akım Filtresi**: Volkswagen Arena, Küçükçiftlik Park, VIP loca, Passo kombine gibi ana akım gürültüsünü otomatik eler.
- **Multimodal Gemini Afiş OCR (`pipeline/vision.ts`)**: *"Detaylar afişte / program görselde"* diyen Instagram gönderilerini algılar; `GEMINI_API_KEY` tanımlıysa görseli multimodal yapay zekayla okuyup takvime işler.
- **İnteraktif Boğaz Topografisi & Mekan Haritası**: Avrupa (Beyoğlu / Tomtom / Asmalımescit / Galata) ve Anadolu (Kadıköy / Moda / Hasanpaşa) yakalarındaki 15 bağımsız mekan, bu gece etkinliği olanlarda canlı radar sinyali.
- **Tarayıcı İçi Canlı IG Tarayıcı Laboratuvarı**: Herhangi bir Türkçe Instagram gönderi metnini yapıştırıp gerçek zamanlı ayrıştırabilir ve tek tıkla canlı takvime basabilirsin.
- **Gece Rotam & `.ics` Takvim Aktarımı**: Etkinlikleri gece rotana ekle, yaka geçiş uyarısını gör ve tek tıkla Apple/Google Calendar (`.ics`) dosyası indir.
- **6 Saatte Bir Otomatik GitHub Actions Güncellemesi**: `.github/workflows/sync-instagram.yml` cron akışı takvimi otomatik yenileyip repoya commitler; `.github/workflows/deploy.yml` siteyi GitHub Pages'e yayınlar.

---

## İzlenen Örnek İstanbul Mekanları (`data/venues.json`)

| Yakası | Semt | Mekan | Instagram |
| :--- | :--- | :--- | :--- |
| Anadolu | Kadıköy | Arkaoda | `@arkaoda` |
| Anadolu | Kadıköy | Karga & kargART | `@kargakadikoy` |
| Anadolu | Kadıköy | Bina / Bant Mag. Havuz | `@bina_kadikoy` |
| Anadolu | Kadıköy | Dunia Kadıköy | `@duniakadikoy` |
| Anadolu | Kadıköy | The Wall Kadıköy | `@thewallkadikoy` |
| Anadolu | Moda | Kadıköy Boa Sahne | `@kadikoyboasahne` |
| Anadolu | Moda | Moda Sahnesi (Stüdyo) | `@modasahnesi` |
| Anadolu | Hasanpaşa | Kadıköy Emek Sahnesi | `@kadikoyemek` |
| Avrupa | Beyoğlu | Bova Sahne | `@bovasahne` |
| Avrupa | Beyoğlu | Şahika | `@sahikaist` |
| Avrupa | Asmalımescit | Asmalı Sahne | `@asmalisahne` |
| Avrupa | Beyoğlu | Mekan Artı | `@mekanarti` |
| Avrupa | Tomtom | NOH Extended | `@nohextended` |
| Avrupa | Tomtom | Kumbaracı50 | `@kumbaraci50` |
| Avrupa | Galata | Postane İstanbul | `@postaneistanbul` |

---

## Kurulum ve Çalıştırma

```bash
# Bağımlılıkları kur
npm install

# Instagram tarama & Türkçe NLP motorunu çalıştır (public/data/*.json üretir)
npm run sync

# Birim testlerini çalıştır
npm test

# Geliştirme sunucusunu başlat
npm run dev

# Üretim derlemesi
npm run build
```

### Canlı Instagram Tarama İçin Ortam Değişkenleri

`.env.example` dosyasını `.env` olarak kopyala veya GitHub Repository Settings → Secrets altına ekle:

- `APIFY_TOKEN` *(Önerilen)* — Apify `apify/instagram-scraper` aktörüyle tüm mekanların son Instagram gönderilerini otomatik çeker.
- `IG_ACCESS_TOKEN` + `IG_BUSINESS_ACCOUNT_ID` — Resmi Meta Instagram Graph API Business Discovery akışı.
- `RSSHUB_BASE_URL` — Kendi sunucundaki RSSHub JSON beslemeleri.
- `GEMINI_API_KEY` *(Opsiyonel)* — Afiş görsellerindeki haftalık programları okuyan Gemini multimodal OCR katmanı.

Hiçbir anahtar tanımlanmazsa `npm run sync` deterministik `fixture-replay` modunda çalışır.

---

## Proje Yapısı

```text
altkat-ist/
├── data/
│   ├── venues.json                 # İzlenen küçük İstanbul mekanları & IG hesapları
│   └── community-events.json       # Topluluk DIY etkinlik bildirimleri
├── pipeline/
│   ├── sources.ts                  # Apify, Meta Graph, RSSHub & Fixture adaptörleri
│   ├── vision.ts                   # Gemini multimodal afiş OCR çıkarıcısı
│   ├── sync.ts                     # CLI orkestratörü, tekilleştirme & rapor üretimi
│   └── __tests__/parser.test.ts    # Türkçe NLP ayrıştırıcı testleri
├── public/data/                    # Otomatik üretilen canlı JSON beslemeleri
├── src/
│   ├── lib/captionParser.ts        # CLI & tarayıcı tarafından ortak kullanılan NLP motoru
│   ├── lib/dateUtils.ts            # TRT zaman formatlama & .ics takvim üreticisi
│   ├── components/RisoPoster.tsx   # Prosedürel Risograph / Xerox SVG afiş motoru
│   ├── components/IstanbulRadarMap.tsx # Boğaz topografisi & mekan radarı
│   ├── components/ScraperLab.tsx   # IG tarayıcı monitörü & canlı NLP sandbox
│   ├── components/EventDetailDrawer.tsx # Afiş + ham IG kaynak izi çekmecesi
│   ├── components/SubmitGigModal.tsx    # DIY topluluk etkinlik bildirimi
│   └── components/NightRouteDrawer.tsx  # Gece Rotam & .ics dışa aktarma
└── .github/workflows/
    ├── sync-instagram.yml          # 6 saatte bir otomatik IG tarama cron işi
    └── deploy.yml                  # GitHub Pages otomatik yayını
```

---

## Yeni Mekan Önermek / Katkı

Mahallendeki ufak bar, DIY sahne veya bağımsız tiyatro topluluğunu eklemek için `data/venues.json` dosyasına mekanın adını, mahallesini, kapasitesini ve Instagram kullanıcı adını ekleyip Pull Request açman yeterli.
