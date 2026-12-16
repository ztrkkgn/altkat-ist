# ALTKAT // İST — İstanbul Yeraltı Etkinlik Radarı

> **Ana akım bilet tekellerinde yok. VIP loca yok. Kapıda nakit ve askıda bilet.**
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
- **6 Saatte Bir Otomatik Konser/Etkinlik Tarama**: `.github/workflows/sync-instagram.yml` cron akışı takvimi otomatik yenileyip repoya commitler; `.github/workflows/deploy.yml` siteyi GitHub Pages'e yayınlar.
- **Periyodik X (@AltKatIst) Haftalık & Bu Gece Tweet Botu**: `.github/workflows/weekly-tweet-digest.yml` her **Pazartesi & Perşembe 17:00 TRT** haftanın en dikkat çekici yeraltı seçkisini thread olarak, her **Cuma & Cumartesi 16:30 TRT** ise *"Bu Gece Altkat'ta Ne Var?"* özetini X API v2 Free Tier üzerinden otomatik paylaşır (`data/tweet-history.json` ile tekrar korumalı).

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
| Avrupa | Beyoğlu | Şahika | `@sahika.ist` |
| Avrupa | Beyoğlu | Temple Istanbul | `@templeistanbul` |
| Avrupa | Cihangir | Minimüzikhol | `@minimuzikhol` |
| Avrupa | Cihangir | Tavern | `@tavern____` |
| Avrupa | Cihangir | Kaktüs Cihangir | `@kaktuscihangir` |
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

# X (@AltKatIst) haftalık tweet özetini önizle (göndermeden)
npm run tweet:dry

# X (@AltKatIst) haftalık / bu gece paylaşımını çalıştır (X_API_* anahtarlarıyla)
npm run tweet:weekly
npm run tweet:tonight

# Geliştirme sunucusunu başlat
npm run dev

# Üretim derlemesi
npm run build
```

### Canlı Instagram Tarama & Otomatik X Botu İçin GitHub Secrets

GitHub Deposu → **Settings → Secrets and variables → Actions → New repository secret** altından aşağıdaki anahtarları eklemen yeterli:

**1. Güncel Konser / Etkinlik Tarama (6 saatte bir otomatik):**
- `APIFY_TOKEN` *(Önerilen)* — Apify `apify/instagram-scraper` aktörüyle tüm mekanların son Instagram gönderilerini otomatik çeker (ücretsiz aylık kredi ile çalışır).
- `IG_ACCESS_TOKEN` + `IG_BUSINESS_ACCOUNT_ID` *(Alternatif)* — Resmi Meta Instagram Graph API Business Discovery akışı.
- `RSSHUB_BASE_URL` *(Alternatif)* — Kendi sunucundaki RSSHub JSON beslemeleri.
- `GEMINI_API_KEY` *(Opsiyonel)* — *"Detaylar afişte"* diyen görselleri okuyan Gemini multimodal OCR katmanı.

**2. Otomatik X (@AltKatIst) Tweet Botu (Pzt/Per 17:00 & Cum/Cmt 16:30 TRT):**
[developer.x.com](https://developer.x.com) üzerinden ücretsiz **Free Tier** uygulaması oluşturup **User authentication settings → Read and write** açtıktan sonra şu 4 anahtarı ekle:
- `X_API_KEY` *(Consumer Key)*
- `X_API_SECRET` *(Consumer Secret)*
- `X_ACCESS_TOKEN` *(`@AltKatIst` Access Token)*
- `X_ACCESS_TOKEN_SECRET` *(`@AltKatIst` Access Token Secret)*

> **Not:** X anahtarları eklenene kadar bot hata vermez; yalnızca `--dry-run` modunda hazırlanan tweet thread'ini loglara ve `public/data/next-tweet-preview.json` dosyasına yazar. Site üzerindeki `04 / IG & X BOT LAB` sekmesinden tek tıkla kopyalayıp X'te paylaşabilirsin.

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
