import type { SourcePost, Venue } from '../src/types/domain.ts';
import { PublicVenueWebAdapter } from './publicWebAdapter.ts';

export type AdapterName = 'auto' | 'apify' | 'meta' | 'rsshub' | 'web' | 'fixture';

export interface SourceFetchResult {
  adapterUsed: string;
  postsByVenue: Map<string, SourcePost[]>;
  notesByVenue: Map<string, string>;
}

export interface SocialSourceAdapter {
  readonly name: string;
  isConfigured(): boolean;
  fetchAll(venues: Venue[], now: Date): Promise<SourceFetchResult>;
}

function addDays(base: Date, days: number): Date {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

const TR_MONTH_NAMES = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

const TR_DAY_NAMES = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
];

function formatTrDay(base: Date, offsetDays: number): string {
  const target = addDays(base, offsetDays);
  return `${target.getDate()} ${TR_MONTH_NAMES[target.getMonth()]} ${TR_DAY_NAMES[target.getDay()]}`;
}

function hoursAgoIso(base: Date, hoursAgo: number): string {
  return new Date(base.getTime() - hoursAgo * 3600 * 1000).toISOString();
}

/**
 * 1. Apify Instagram Scraper Adapter (Production Recommended)
 * Requires: APIFY_TOKEN in environment / GitHub Actions Secrets
 */
export class ApifyInstagramAdapter implements SocialSourceAdapter {
  readonly name = 'apify-instagram';

  isConfigured(): boolean {
    return Boolean(process.env.APIFY_TOKEN);
  }

  async fetchAll(venues: Venue[], _now: Date): Promise<SourceFetchResult> {
    const token = process.env.APIFY_TOKEN;
    if (!token) {
      throw new Error('APIFY_TOKEN environment variable is required for apify adapter.');
    }

    const postsByVenue = new Map<string, SourcePost[]>();
    const notesByVenue = new Map<string, string>();
    const handleToVenue = new Map<string, Venue>();

    const directUrls: string[] = [];
    for (const v of venues) {
      postsByVenue.set(v.id, []);
      handleToVenue.set(v.instagramHandle.toLowerCase(), v);
      directUrls.push(`https://www.instagram.com/${v.instagramHandle}/`);
    }

    const endpoint = `https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(
      token
    )}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        directUrls,
        resultsType: 'posts',
        // 4 posts skips up to 3 pinned IG posts; running every 2 days = 19 × 4 × 15 = 1,140/mo (~$3.08 < $5 free Apify credit)
        resultsLimit: 4,
        addParentData: false,
      }),
    });

    if (!res.ok) {
      throw new Error(`Apify API error: HTTP ${res.status} ${await res.text()}`);
    }

    const items = (await res.json()) as Array<{
      id?: string;
      shortCode?: string;
      url?: string;
      caption?: string;
      timestamp?: string;
      ownerUsername?: string;
      displayUrl?: string;
      likesCount?: number;
      type?: string;
    }>;

    for (const item of items) {
      const owner = (item.ownerUsername ?? '').toLowerCase();
      const venue = handleToVenue.get(owner);
      if (!venue || !item.caption) continue;

      const shortcode = item.shortCode || item.id || 'post';
      postsByVenue.get(venue.id)?.push({
        id: item.id || `${venue.id}-${shortcode}`,
        venueId: venue.id,
        platform: 'instagram',
        handle: venue.instagramHandle,
        postUrl: item.url || `https://www.instagram.com/p/${shortcode}/`,
        shortcode,
        postedAt: item.timestamp || new Date().toISOString(),
        caption: item.caption,
        imageUrl: item.displayUrl,
        likesCount: item.likesCount,
        isCarousel: item.type === 'Sidecar',
      });
    }

    for (const v of venues) {
      const count = postsByVenue.get(v.id)?.length ?? 0;
      notesByVenue.set(v.id, `Apify IG Scraper: ${count} gönderi çekildi`);
    }

    return { adapterUsed: this.name, postsByVenue, notesByVenue };
  }
}

/**
 * 2. Official Meta Instagram Graph API Business Discovery Adapter
 * Requires: IG_ACCESS_TOKEN and IG_BUSINESS_ACCOUNT_ID
 */
export class MetaGraphAdapter implements SocialSourceAdapter {
  readonly name = 'meta-graph-api';

  isConfigured(): boolean {
    return Boolean(process.env.IG_ACCESS_TOKEN && process.env.IG_BUSINESS_ACCOUNT_ID);
  }

  async fetchAll(venues: Venue[], _now: Date): Promise<SourceFetchResult> {
    const token = process.env.IG_ACCESS_TOKEN!;
    const igAccountId = process.env.IG_BUSINESS_ACCOUNT_ID!;
    const postsByVenue = new Map<string, SourcePost[]>();
    const notesByVenue = new Map<string, string>();

    for (const venue of venues) {
      const posts: SourcePost[] = [];
      try {
        const fields = `business_discovery.username(${venue.instagramHandle}){media.limit(6){id,caption,timestamp,permalink,media_url,media_type}}`;
        const url = `https://graph.facebook.com/v22.0/${encodeURIComponent(
          igAccountId
        )}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(token)}`;

        const res = await fetch(url);
        if (!res.ok) {
          notesByVenue.set(venue.id, `Graph API HTTP ${res.status} (Creator/Business hesabı gerekli)`);
          postsByVenue.set(venue.id, []);
          continue;
        }

        const data = (await res.json()) as {
          business_discovery?: {
            media?: {
              data?: Array<{
                id: string;
                caption?: string;
                timestamp?: string;
                permalink?: string;
                media_url?: string;
                media_type?: string;
              }>;
            };
          };
        };

        const mediaItems = data.business_discovery?.media?.data ?? [];
        for (const m of mediaItems) {
          if (!m.caption) continue;
          const shortcode = m.permalink?.split('/p/')[1]?.replace(/\/.*/, '') || m.id.slice(-8);
          posts.push({
            id: m.id,
            venueId: venue.id,
            platform: 'instagram',
            handle: venue.instagramHandle,
            postUrl: m.permalink || `https://www.instagram.com/${venue.instagramHandle}/`,
            shortcode,
            postedAt: m.timestamp || new Date().toISOString(),
            caption: m.caption,
            imageUrl: m.media_url,
            isCarousel: m.media_type === 'CAROUSEL_ALBUM',
          });
        }
        notesByVenue.set(venue.id, `Meta Graph API: ${posts.length} medya tarandı`);
      } catch (err) {
        notesByVenue.set(
          venue.id,
          `Graph API hatası: ${err instanceof Error ? err.message : 'bilinmeyen'}`
        );
      }
      postsByVenue.set(venue.id, posts);
    }

    return { adapterUsed: this.name, postsByVenue, notesByVenue };
  }
}

/**
 * 3. Self-hosted RSSHub / JSON Feed Adapter
 * Requires: RSSHUB_BASE_URL (e.g. https://rsshub.yourdomain.com)
 */
export class RssHubAdapter implements SocialSourceAdapter {
  readonly name = 'rsshub-json';

  isConfigured(): boolean {
    return Boolean(process.env.RSSHUB_BASE_URL);
  }

  async fetchAll(venues: Venue[], _now: Date): Promise<SourceFetchResult> {
    const baseUrl = (process.env.RSSHUB_BASE_URL || '').replace(/\/$/, '');
    const postsByVenue = new Map<string, SourcePost[]>();
    const notesByVenue = new Map<string, string>();

    for (const venue of venues) {
      const posts: SourcePost[] = [];
      const feedUrl =
        venue.rssUrl || `${baseUrl}/instagram/user/${venue.instagramHandle}?format=json`;
      try {
        const res = await fetch(feedUrl, {
          headers: { Accept: 'application/feed+json, application/json' },
        });
        if (!res.ok) {
          notesByVenue.set(venue.id, `RSSHub HTTP ${res.status}`);
          postsByVenue.set(venue.id, []);
          continue;
        }

        const feed = (await res.json()) as {
          items?: Array<{
            id?: string;
            url?: string;
            title?: string;
            content_text?: string;
            content_html?: string;
            date_published?: string;
            image?: string;
          }>;
        };

        for (const item of (feed.items ?? []).slice(0, 6)) {
          const text =
            item.content_text ||
            (item.content_html ? item.content_html.replace(/<[^>]+>/g, '\n') : '') ||
            item.title ||
            '';
          if (!text.trim()) continue;
          const shortcode = item.url?.split('/p/')[1]?.replace(/\/.*/, '') || item.id?.slice(-8) || 'rss';
          posts.push({
            id: item.id || `${venue.id}-${shortcode}`,
            venueId: venue.id,
            platform: 'rss',
            handle: venue.instagramHandle,
            postUrl: item.url || `https://www.instagram.com/${venue.instagramHandle}/`,
            shortcode,
            postedAt: item.date_published || new Date().toISOString(),
            caption: text.trim(),
            imageUrl: item.image,
          });
        }
        notesByVenue.set(venue.id, `RSSHub JSON: ${posts.length} öğe çekildi`);
      } catch (err) {
        notesByVenue.set(
          venue.id,
          `RSSHub erişim hatası: ${err instanceof Error ? err.message : 'bilinmeyen'}`
        );
      }
      postsByVenue.set(venue.id, posts);
    }

    return { adapterUsed: this.name, postsByVenue, notesByVenue };
  }
}

/**
 * 4. Offline / Deterministic Istanbul Underground Fixture Replay Adapter
 * Replays realistic Turkish & English Instagram posts anchored dynamically to
 * the current date so `npm run sync` works out-of-the-box with zero API keys
 * while exercising the real caption NLP parser, deduplicator & mainstream filter.
 */
export class FixtureReplayAdapter implements SocialSourceAdapter {
  readonly name = 'fixture-replay';

  isConfigured(): boolean {
    return true;
  }

  async fetchAll(venues: Venue[], now: Date): Promise<SourceFetchResult> {
    const postsByVenue = new Map<string, SourcePost[]>();
    const notesByVenue = new Map<string, string>();
    for (const v of venues) {
      postsByVenue.set(v.id, []);
    }

    const push = (
      venueId: string,
      shortcode: string,
      hoursAgo: number,
      caption: string,
      extra?: Partial<SourcePost>
    ) => {
      const venue = venues.find((v) => v.id === venueId);
      if (!venue) return;
      postsByVenue.get(venueId)?.push({
        id: `ig-${venueId}-${shortcode}`,
        venueId,
        platform: 'instagram',
        handle: venue.instagramHandle,
        postUrl: `https://www.instagram.com/${venue.instagramHandle}/`,
        shortcode,
        postedAt: hoursAgoIso(now, hoursAgo),
        caption,
        ...extra,
      });
    };

    // --- TONIGHT (Day +0) ---
    push(
      'arkaoda',
      'C9ARK01',
      2.5,
      `⚡ YEREL FREKANS: KÖR NOKTA + NİSAN'IN KEDİLERİ (CANLI)
${formatTrDay(now, 0)} — Bu gece üst katta Kadıköy post-punk ve shoegaze buluşması.
Kapı açılış: 21:00 / Sahne: 22:00
After DJ set: @selin_wax (vinyl set) 00:30 - 03:30
Kapıda 250 TL (nakit/kart, ön satış yok).
#arkaoda #kadifesokak #postpunk #shoegaze #kadikoyyeralti`
    );

    push(
      'sahika',
      'C9SHK02',
      3.1,
      `🩸 NEVİZADE COLDWAVE & ACID NIGHT
${formatTrDay(now, 0)} gecesi üst kat karanlıkta.
Line-up: @vortex_ist b2b @kara_synth, @nora_acid
23:00 - 05:00
Darkwave, EBM ve analog acid techno. Güvenli alan politikası geçerlidir.
Kapıda nakit 300 TL — kuir dostu yeraltı gece.
#sahika #beyoglu #darkwave #acidtechno #queeristanbul`
    );

    push(
      'bova-sahne',
      'C9BOV03',
      4.0,
      `🎷 MİS SOKAK ÖZGÜR DOĞAÇLAMA QUARTET
${formatTrDay(now, 0)} bu gece Bova'da akustik ve elektrik sınırında free jazz & avangart doğaçlama.
Sahne: Kerem Can (saksofon), Defne Işık (kontrbas), Mert Akın (davul), Ozan K. (modüler synth)
Kapı: 20:30 / Konser: 21:30
Kapıda 280 TL — 85 kişi kapasite, erken gelin.
#bovasahne #istanbulcaz #dogaclama #missokak`
    );

    push(
      'kumbaraci50',
      'C9KMB04',
      5.2,
      `🎭 CAMDAKİ PAS (Tek Perde / Bağımsız Tiyatro)
${formatTrDay(now, 0)} — Kumbaracı Yokuşu'nda yeni sezonun en sert oda tiyatrosu.
Yönetmen: Ece Yalçın / Oyuncular: @deniz_karaca, @alp_koyuncu
Kapı açılış: 20:00 / Oyun: 20:30
Mekan gişesi 320 TL — öğrenciler için Askıda Bilet mevcut!
#kumbaraci50 #bagimsiztiyatro #beyoglu #tekperde`
    );

    push(
      'the-wall-kadikoy',
      'C9TWL05',
      1.8,
      `🔥 DIY PUNK & HARDCORE GECESİ: PASLI ÇİVİ + BETON KAFES + KÖK
${formatTrDay(now, 0)} bu gece terli, yüksek desibelli Kadıköy punk dayanışması!
Kapı: 20:00 / İlk grup: 20:45
Sadece kapıda 200 TL (tüm gelir grupların turne masrafına).
#diy #punkistanbul #hardcore #kadikoy #thewall`
    );

    push(
      'dunia-kadikoy',
      'C9DUN06',
      6.0,
      `🎙️ ALT KAT AÇIK MİKROFON: GECE YARISI STAND-UP
${formatTrDay(now, 0)} — Yeni şakalar, sıfır sansür, alçak tavan.
Konuklar: @buraq_mic, @melis_k + sahne herkesin!
Saat 21:00 - 23:30
Kapıda 180 TL (1 yerli içecek dahil değil, tamamen bağımsız komedi).
#openmic #standup #kadikoy #duniakadikoy`
    );

    // --- TOMORROW (Day +1) ---
    push(
      'karga-kadikoy',
      'C9KRG07',
      7.4,
      `🕯️ KARGART PAZAR AKUSTİK & FANZİN TAKAS MASASI
${formatTrDay(now, 1)} — Konak üst katta şömine karşısında lo-fi folk, deneysel kaset satışı ve 12 bağımsız fanzin kolektifi.
Sahne: @aylin_tapes + @bozkir_lo_fi
Saat 18:30 - 23:00
Giriş ücretsiz / fanzin takasına kendi baskını getir!
#karga #kargart #fanzin #akustik #kadifesokak`
    );

    push(
      'bina-havuz',
      'C9BIN08',
      8.1,
      `🎞️ 16MM YEREL BELGESEL & KISA FİLM SEÇKİSİ + SÖYLEŞİ
${formatTrDay(now, 1)} Bant Mag. Havuz katında 90'lar Beyoğlu yeraltı arşiv görüntüleri ve yönetmenlerle soru-cevap.
Kapı: 19:30 / Gösterim: 20:00
Bağış usulü (dayanışma kutusu — bağımsız arşiv projesine destek).
#binakadikoy #bantmag #kisafilm #16mm #belgesel`
    );

    push(
      'noh-extended',
      'C9NOH09',
      5.5,
      `🎛️ MODULAR SYNTH SUNDAY: ANALOG PATCH LAB
${formatTrDay(now, 1)} Tomtom'da dört yerel elektronik prodüktör tamamen bilgisayarsız canlı modüler setlerle kabinde.
Line-up: @taha_modular, @sude_osc, @kuzey_tape, @nohradio crew
20:00 - 01:30
DM'den isim yazdır (kapıda 220 TL, kontenjan 100 kişi).
#nohextended #modularsynth #elektronik #tomtom`
    );

    push(
      'asmalisahne',
      'C9ASM10',
      9.0,
      `🎭 KİMSESİZLERİN HARİTASI (Monolog / Bağımsız Tiyatro)
${formatTrDay(now, 1)} Asmalımescit'in 70 kişilik odasında nefes nefese tek kişilik çağdaş oyun.
Oyuncular: @berfin_sahne
Kapı: 19:30 / Oyun: 20:00
Kapıda 260 TL — ana akım bilet sitesi yok, yer için erken gelin.
#asmalisahne #monolog #bagimsiztiyatro`
    );

    // --- DAY +2 (Monday / Early Week) ---
    push(
      'postane-istanbul',
      'C9PST11',
      11.2,
      `🖨️ RİSOGRAPH BASKI & ZİNE ATÖLYESİ + TERAS DİNLETİSİ
${formatTrDay(now, 2)} Galata'da kendi yeraltı afişini bas, akşam terasta akustik çello & saz doğaçlamasını dinle.
Konuklar: @riso_ist, @irem_cello
Saat 19:00 - 22:30
Giriş ücretsiz (atölye kağıt katkısı bağış usulü).
#postaneistanbul #risograph #fanzin #galata`
    );

    push(
      'bova-sahne',
      'C9BOV12',
      12.0,
      `🎺 PAZARTESİ AÇIK CAZ JAM SESSION
${formatTrDay(now, 2)} — Enstrümanını kap gel! Açılış seti Bova House Trio, ardından gece yarısına kadar özgür jam.
Kapı: 21:00 / Sahne: 21:45 - 01:00
Kapıda 150 TL (sahneye çıkan müzisyenlere ücretsiz).
#bovasahne #jamsession #caz #beyoglu`
    );

    // --- DAY +3 ---
    push(
      'kadikoy-boa',
      'C9BOA13',
      14.5,
      `🎭 SON VAPUR KAÇTI (Yeni Metin / Bağımsız Tiyatro Prömiyer)
${formatTrDay(now, 3)} Bahariye'de iki yabancı, bir iskele bankı ve sabaha kadar susmayan şehir.
Oyuncular: @cemre_t, @yigit_d
Kapı: 20:00 / Oyun: 20:30
Gişe 290 TL — askıda bilet dayanışması açık.
#kadikoyboasahne #bagimsiztiyatro #promiyer`
    );

    push(
      'arkaoda',
      'C9ARK14',
      15.2,
      `💿 SALI PLAK KULÜBÜ: ANADOLU SAYKODELİK & DUB
${formatTrDay(now, 3)} — Sadece 45'lik ve 33'lük plaklarla tüm gece analog tınılar.
Kabinde: @plak_avcisi + @dub_marmara
21:30 - 02:00
Giriş ücretsiz!
#arkaoda #vinyl #saykodelik #plakgecesi`
    );

    // --- DAY +4 ---
    push(
      'mekan-arti',
      'C9MKN15',
      17.0,
      `🎭 ARALIKTA KALANLAR (Kuir Performans & Deneysel Tiyatro)
${formatTrDay(now, 4)} Cihangir hattında fiziksel tiyatro ve canlı gürültü müziği bir arada.
Line-up: @mekan_ekip, @ses_bozumu
Kapı: 20:00 / Başlangıç: 20:30
DM ile isim listesi — Askıda bilet / 240 TL.
#mekanarti #queertiyatro #deneysel #beyoglu`
    );

    push(
      'moda-sahnesi',
      'C9MOD16',
      18.3,
      `🎸 STÜDYO GECE KONSERİ: SAYKODELİK BALKAN & NOISE FOLK
${formatTrDay(now, 4)} Stüdyo sahnesinde 160 kişilik ayakta yakın mesafe canlı performans.
Sahne: @kara_lale_band + @toz_ve_tel
Kapı açılış: 20:30 / Konser: 21:30
Mekan gişesi 300 TL (öğrenci askıda bilet var).
#modasahnesi #saykodelik #canlimuzik #moda`
    );

    // --- DAY +5 ---
    push(
      'kadikoy-emek',
      'C9EMK17',
      20.0,
      `🎭 BETONUN ALTINDAKİ BAHÇE (Konuk Topluluk / Tek Perde)
${formatTrDay(now, 5)} Hasanpaşa Emek Sahnesi'nde kent hafızası üzerine bağımsız tiyatro oyunu.
Oyuncular: @tiyatrohemhal konuk ekip
Saat 20:30
Askıda bilet / Gişe 270 TL.
#kadikoyemek #bagimsiztiyatro #hasanpasa`
    );

    push(
      'dunia-kadikoy',
      'C9DUN18',
      21.5,
      `🎤 İNGİLİZCE & TÜRKÇE SPOKEN WORD + ŞİİR GECESİ
${formatTrDay(now, 5)} — Kadife Sokak alt katta mikrofona çık, metnini oku, yerel yazarlarla tanış.
Konuk: @sokak_siir_kolektifi
20:30 - 23:30
Kapıda 150 TL.
#openmic #siirgecesi #spokenword #kadikoy`
    );

    // --- DAY +6 (Poster-only Instagram example with OCR extracted text!) ---
    push(
      'bina-havuz',
      'C9BIN19',
      9.4,
      `Bu hafta sonu programımız afişte 👆 detaylar afişte, kaydır! 🔥
#binakadikoy #kadikoy #buhafta`,
      {
        isCarousel: true,
        ocrExtractedText: `HAVUZDA SHOEGAZE & DREAM-POP GECESİ
${formatTrDay(now, 6)} — Kapı: 21:00 / Sahne: 22:00
Line-up: Sisli Deniz + Yabancı Sinyal + @kaset_dj
Kapıda 250 TL`,
      }
    );

    // --- DAY +6 (Poster-only WITHOUT OCR yet -> tests needsPosterOcr badge!) ---
    push(
      'noh-extended',
      'C9NOH20',
      6.8,
      `NOH SUB-FLOOR: LEFTFIELD TECHNO & BREAKBEAT
Detaylar afişte, lineup görselde 🎛️
${formatTrDay(now, 6)} — 23:00 - 05:00
Kapıda 280 TL — Tomtom alt kat gece programı.
#nohextended #tomtom #techno`,
      { isCarousel: true }
    );

    // --- DAY +7 ---
    push(
      'karga-kadikoy',
      'C9KRG21',
      23.0,
      `🎸 KARGA BODRUM: GARAGE ROCK & POST-PUNK VİTRİNİ
${formatTrDay(now, 7)} — İki genç Kadıköy grubu ilk EP lansmanlarıyla sahnede.
Sahne: @pasaj_kids + @kirmizi_kablo
Kapı: 21:00 / Konser: 21:45
Kapıda 220 TL.
#kargakadikoy #garagerock #postpunk #lansman`
    );

    push(
      'sahika',
      'C9SHK22',
      24.0,
      `⚡ SYNTHWAVE & INDUSTRIAL SUB-FLOOR
${formatTrDay(now, 7)} — Beyoğlu'nda sert ritimler ve karanlık vokal synth gecesi.
Kabinde: @demir_bpm + @gece_volt
23:30 - 05:00
Kapıda 300 TL.
#sahika #industrial #synthwave #beyoglu`
    );

    // --- NEW CIHANGIR & BEYOGLU ELECTRONIC / LISTENING BAR VENUES ---
    push(
      'minimuzikhol',
      'C9MNM23',
      2.0,
      `🎛️ CİHANGİR PALAS GECE SEANSI: MINIMAL & DUB TECHNO
${formatTrDay(now, 0)} — Apartman katında 150 kişilik karanlık dans pisti.
Kabinde: @kerim_minimal b2b @esra_dub, @mert_vinyl
23:00 - 05:00
Kapıda 320 TL — erken gelen içeri girer.
#minimuzikhol #cihangir #minimal #techno`
    );

    push(
      'temple-istanbul',
      'C9TMP24',
      3.5,
      `🔊 MIS SOKAK BODRUM: RAW TECHNO & HARD GROOVE SHOWCASE
${formatTrDay(now, 1)} — Sıfır flaş, yüksek desibel, yeraltı bodrum katı.
Line-up: @kaos_raw, @tuna_140, @nina_sub
23:30 - 05:30
Kapıda nakit 300 TL.
#templeistanbul #missokak #rawtechno #rave`
    );

    push(
      'tavern-cihangir',
      'C9TVR25',
      4.8,
      `💿 HI-FI LISTENING ROOM: ANADOLU GROOVE & JAPANESE JAZZ VINYL SET
${formatTrDay(now, 2)} — Cihangir'de tam analog plak dinleme gecesi.
Kabinde: @analog_secki + @plak_dostu
20:30 - 01:00
Giriş ücretsiz (sınırlı kapasite).
#tavern #cihangir #listeningbar #vinylset`
    );

    push(
      'kaktus-cihangir',
      'C9KKT26',
      5.1,
      `🎷 ANALOG NIGHT: PLAKTA SOUL, FUNK & COSMIC JAZZ
${formatTrDay(now, 3)} — Kaktüs Cihangir'in klasikleşen analog plak akşamı.
Kabinde: @cihangir_45lik
20:00 - 23:45
Giriş ücretsiz!
#kaktuscihangir #analognight #plakgecesi #cihangir`
    );

    // --- MAINSTREAM SPAM TEST POSTS (must be automatically filtered out by pipeline!) ---
    push(
      'the-wall-kadikoy',
      'C9SPAM1',
      10.0,
      `Sponsorlu duyuru: Volkswagen Arena büyük gala sponsor gecesi! Biletix VIP loca rezervasyon açıldı, 4500 TL. #vwarena`
    );
    push(
      'bina-havuz',
      'C9SPAM2',
      13.0,
      `Küçükçiftlik Park stadium tour Passo kombine biletleri satışta! VIP loca fırsatını kaçırma.`
    );

    for (const v of venues) {
      const count = postsByVenue.get(v.id)?.length ?? 0;
      notesByVenue.set(
        v.id,
        count > 0
          ? `Canlı akış simülasyonu: ${count} IG gönderisi NLP ile tarandı`
          : 'Yeni etkinlik paylaşımı yok'
      );
    }

    return { adapterUsed: this.name, postsByVenue, notesByVenue };
  }
}

export function resolveAdapter(requested: AdapterName): SocialSourceAdapter {
  const apify = new ApifyInstagramAdapter();
  const meta = new MetaGraphAdapter();
  const rsshub = new RssHubAdapter();
  const web = new PublicVenueWebAdapter();
  const fixture = new FixtureReplayAdapter();

  if (requested === 'apify') return apify;
  if (requested === 'meta') return meta;
  if (requested === 'rsshub') return rsshub;
  if (requested === 'web') return web;
  if (requested === 'fixture') return fixture;

  // 'auto': prefer configured live connector, gracefully fall back to fixture replay
  if (apify.isConfigured()) return apify;
  if (meta.isConfigured()) return meta;
  if (rsshub.isConfigured()) return rsshub;
  if (web.isConfigured()) return web;
  return fixture;
}
