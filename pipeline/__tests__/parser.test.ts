import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyCategory,
  extractDateFromCaption,
  extractEntryPolicy,
  extractTimesFromCaption,
  isMainstreamPost,
  parseSocialPostToEvent,
  parseSocialPostToEvents,
} from '../../src/lib/captionParser.ts';
import type { SourcePost, Venue } from '../../src/types/domain.ts';

const MOCK_VENUE: Venue = {
  id: 'arkaoda',
  name: 'Arkaoda',
  neighborhood: 'Kadıköy',
  side: 'anadolu',
  address: 'Kadife Sok. No:18, Kadıköy',
  instagramHandle: 'arkaoda',
  capacity: 120,
  foundedYear: 1999,
  vibe: 'Kadife Sokak yeraltı',
  tags: ['indie', 'post-punk'],
  doorStyle: 'Kapıda nakit',
  coords: { x: 645, y: 320 },
  geo: { lat: 40.9885, lng: 29.0268 },
  active: true,
};

test('extractDateFromCaption parses Turkish named month and year', () => {
  const res = extractDateFromCaption(
    '14 Aralık Pazartesi gecesi üst katta post-punk!',
    '2026-12-12T12:00:00.000Z'
  );
  assert.equal(res.date, '2026-12-14');
});

test('extractDateFromCaption parses relative Turkish dates (bu gece / yarın)', () => {
  const tonight = extractDateFromCaption(
    'Bu gece saat 21:30 sahnedeyiz!',
    '2026-12-12T12:00:00.000Z'
  );
  assert.equal(tonight.date, '2026-12-12');

  const tomorrow = extractDateFromCaption(
    'Yarın akşam açık mikrofon başlıyor',
    '2026-12-12T12:00:00.000Z'
  );
  assert.equal(tomorrow.date, '2026-12-13');
});

test('extractTimesFromCaption captures door, stage, and range times', () => {
  const res = extractTimesFromCaption(
    'Kapı açılış: 20:30 / Sahne: 21:45 — After 23:00 - 04:00'
  );
  assert.equal(res.doorsTime, '20:30');
  assert.equal(res.startTime, '21:45');
  assert.equal(res.endTime, '04:00');
});

test('extractEntryPolicy distinguishes free, suspended ticket, donation, dm-list, and door-cash', () => {
  assert.equal(extractEntryPolicy('Giriş ücretsiz, herkes beklenir!').entryPolicy, 'free');
  assert.equal(
    extractEntryPolicy('Mekan gişesi 300 TL — öğrenciler için askıda bilet var').entryPolicy,
    'suspended-ticket'
  );
  assert.equal(
    extractEntryPolicy('Bağış usulü dayanışma gecesi').entryPolicy,
    'donation'
  );
  assert.equal(
    extractEntryPolicy("DM'den isim yazdır, kapıda 220 TL").entryPolicy,
    'dm-list'
  );
  const door = extractEntryPolicy('Sadece kapıda nakit 250 TL');
  assert.equal(door.entryPolicy, 'door-cash');
  assert.equal(door.priceAmount, 250);
  assert.equal(door.priceLabel, 'KAPIDA 250₺');
});

test('classifyCategory identifies independent theater vs electronic vs jazz', () => {
  assert.equal(
    classifyCategory('Tek perde bağımsız tiyatro prömiyeri! Yönetmen ve oyuncular sahnede.').category,
    'bagimsiz-tiyatro'
  );
  assert.equal(
    classifyCategory('Darkwave & acid techno gece kabinde b2b DJ set!').category,
    'elektronik-dj'
  );
  assert.equal(
    classifyCategory('Free jazz quartet ve özgür doğaçlama jam session!').category,
    'caz-dogaclama'
  );
});

test('isMainstreamPost blocks mainstream arena/VIP spam', () => {
  assert.equal(
    isMainstreamPost('Volkswagen Arena büyük gala! Biletix VIP loca 5000 TL').blocked,
    true
  );
  assert.equal(
    isMainstreamPost('Kadife Sokak bodrum katta post-punk gecesi, kapıda 200 TL').blocked,
    false
  );
});

test('parseSocialPostToEvent extracts full structured event and flags poster OCR when needed', () => {
  const post: SourcePost = {
    id: 'test-1',
    venueId: 'arkaoda',
    platform: 'instagram',
    handle: 'arkaoda',
    postUrl: 'https://www.instagram.com/arkaoda/',
    shortcode: 'TST01',
    postedAt: '2026-12-12T10:00:00.000Z',
    caption: `⚡ KÖR NOKTA + NİSAN'IN KEDİLERİ
12 Aralık Cumartesi — Post-punk & shoegaze canlı performans!
Kapı: 21:00 / Sahne: 22:00
Kapıda 250 TL. Detaylar afişte!`,
  };

  const result = parseSocialPostToEvent(post, MOCK_VENUE);
  assert.ok(result.event);
  assert.equal(result.event.date, '2026-12-12');
  assert.equal(result.event.doorsTime, '21:00');
  assert.equal(result.event.startTime, '22:00');
  assert.equal(result.event.priceAmount, 250);
  assert.equal(result.event.needsPosterOcr, true);
  assert.ok(result.event.undergroundScore >= 85);
  assert.ok(result.event.confidence >= 80);
});

test('parseSocialPostToEvent avoids Turkish substring false positives in lineup and prefers OCR headline', () => {
  const post: SourcePost = {
    id: 'test-2',
    venueId: 'arkaoda',
    platform: 'instagram',
    handle: 'arkaoda',
    postUrl: 'https://www.instagram.com/arkaoda/',
    shortcode: 'TST02',
    postedAt: '2026-12-12T10:00:00.000Z',
    caption: `Bu hafta sonu programımız afişte 👆 detaylar afişte!
Moda Sahnesi ve sahneye çıkan müzisyenlere ücretsiz.`,
    ocrExtractedText: `HAVUZDA SHOEGAZE GECESİ
18 Aralık Cuma — Kapı: 21:00 / Sahne: 22:00
Line-up: Sisli Deniz + Yabancı Sinyal
Kapıda 250 TL`,
  };

  const result = parseSocialPostToEvent(post, MOCK_VENUE);
  assert.ok(result.event);
  assert.equal(result.event.title, 'HAVUZDA SHOEGAZE GECESİ');
  assert.equal(result.event.extractionMethod, 'hybrid');
  assert.ok(!result.event.lineup.some((item) => item === 'si' || item.includes('müzisyenlere')));
});

test('parseSocialPostToEvent skips casual non-event lifestyle posts from live Instagram feeds', () => {
  const casualPost: SourcePost = {
    id: 'test-casual',
    venueId: 'arkaoda',
    platform: 'instagram',
    handle: 'arkaoda',
    postUrl: 'https://www.instagram.com/arkaoda/',
    shortcode: 'CAT01',
    postedAt: new Date().toISOString(),
    caption: 'Bahçede günaydın ☀️ Kahvemiz taze, kedimiz uykuda. #kadikoy #bahce',
  };

  const result = parseSocialPostToEvent(casualPost, MOCK_VENUE);
  assert.equal(result.event, null);
  assert.ok(result.rejectedReason?.includes('Etkinlik sinyali yok'));
});

test('parseSocialPostToEvent parses English ordinal dates and avoids confusing DD.MM dates with clock times', () => {
  const nohPost: SourcePost = {
    id: 'test-noh',
    venueId: 'arkaoda',
    platform: 'instagram',
    handle: 'nohextended',
    postUrl: 'https://www.instagram.com/p/DhAYzHRIUZR/',
    shortcode: 'DhAYzHRIUZR',
    postedAt: '2026-12-16T10:28:27.000Z',
    caption: '— NOH EXTENDED — HIFI — GLVRE — 18TH DECEMBER — 01.00 - 04.00 —',
  };
  const res1 = parseSocialPostToEvent(nohPost, MOCK_VENUE);
  assert.ok(res1.event);
  assert.equal(res1.event.date, '2026-12-18');
  assert.equal(res1.event.startTime, '01:00');

  const duniaPost: SourcePost = {
    id: 'test-dunia',
    venueId: 'arkaoda',
    platform: 'instagram',
    handle: 'duniakadikoy',
    postUrl: 'https://www.instagram.com/p/Dg7p9ioiss6/',
    shortcode: 'Dg7p9ioiss6',
    postedAt: '2026-12-15T19:59:03.000Z',
    caption: 'This week lineup:\n16.12 / Wednesday\nBASS LANDED - @bass_landed',
  };
  const res2 = parseSocialPostToEvent(duniaPost, MOCK_VENUE);
  assert.ok(res2.event);
  assert.equal(res2.event.date, '2026-12-16');
  assert.equal(res2.event.startTime, '');
});

test('parseSocialPostToEvent rejects posts without explicit real date and parses 20 00 / 9PM TILL 3AM / 18.cuma', () => {
  const undatedPost: SourcePost = {
    id: 'test-nodate',
    venueId: 'arkaoda',
    platform: 'instagram',
    handle: 'arkaoda',
    postUrl: 'https://www.instagram.com/p/NODATE/',
    shortcode: 'NODATE',
    postedAt: '2026-12-16T10:00:00.000Z',
    caption: 'Harika bir konser gecesiydi, gelen herkese teşekkürler! Kapıda 200 TL.',
  };
  const noDateRes = parseSocialPostToEvent(undatedPost, MOCK_VENUE);
  assert.equal(noDateRes.event, null);
  assert.ok(noDateRes.rejectedReason?.includes('Açık tarih'));

  const spacedTime = extractTimesFromCaption('ÇİÇU\n17 Aralık 20 00\nAsmalı Sahne');
  assert.equal(spacedTime.startTime, '20:00');

  const ampmTime = extractTimesFromCaption('29/12 @ŞAHİKA\n9PM TILL 3AM');
  assert.equal(ampmTime.startTime, '21:00');
  assert.equal(ampmTime.endTime, '03:00');

  const dotWeekday = extractDateFromCaption('18.cuma #arkaoda -> SIMULATION', '2026-12-14T10:00:00.000Z');
  assert.equal(dotWeekday.date, '2026-12-18');
});

test('parseSocialPostToEvents splits multi-day structured weekly lineups accurately', () => {
  const weeklyPost: SourcePost = {
    id: 'test-weekly-split',
    venueId: 'dunia-kadikoy',
    platform: 'instagram',
    handle: 'duniakadikoy',
    postUrl: 'https://www.instagram.com/p/Dg7p9ioiss6/',
    shortcode: 'Dg7p9ioiss6',
    postedAt: '2026-12-14T10:00:00.000Z',
    caption: `This week's lineup:
16.12 / Wednesday
BASS LANDED - @bass_landed

17.12 / Thursday
HANSVAR - @hansvar__`,
  };
  const split = parseSocialPostToEvents(weeklyPost, MOCK_VENUE);
  assert.equal(split.events.length, 2);
  assert.equal(split.events[0].date, '2026-12-16');
  assert.equal(split.events[0].title, 'BASS LANDED');
  assert.equal(split.events[1].date, '2026-12-17');
  assert.equal(split.events[1].title, 'HANSVAR');
});

test('extractEntryPolicy handles conditional free entry (before midnight / 00:00 öncesi) without claiming unconditionally free', () => {
  const en = extractEntryPolicy(
    'Doors open at 23:00. Free entry before midnight. Tickets available at the door only.'
  );
  assert.equal(en.entryPolicy, 'door-cash');
  assert.equal(en.priceLabel, '00:00 ÖNCESİ ÜCRETSİZ');
  assert.equal(en.priceAmount, null);

  const tr = extractEntryPolicy("23:30'a kadar giriş ücretsiz, sonrası kapıda 250 TL");
  assert.equal(tr.entryPolicy, 'door-cash');
  assert.equal(tr.priceLabel, '23:30 ÖNCESİ ÜCRETSİZ');
  assert.equal(tr.priceAmount, 250);
});

test('classifyCategory and editorial title cleanup handle real Istanbul club, theater, and takeover posts cleanly', () => {
  const nohVenue: Venue = {
    ...MOCK_VENUE,
    id: 'noh-extended',
    name: 'NOH Extended',
    instagramHandle: 'nohextended',
    tags: ['elektronik', 'modular'],
  };
  const nohRes = parseSocialPostToEvent(
    {
      id: 'test-noh-clean',
      venueId: 'noh-extended',
      platform: 'instagram',
      handle: 'nohextended',
      postUrl: 'https://www.instagram.com/p/DhAYzHRIUZR/',
      shortcode: 'DhAYzHRIUZR',
      postedAt: '2026-12-16T10:28:27.000Z',
      caption:
        '— NOH EXTENDED — HIFI — GLVRE — 18TH DECEMBER — 01.00 - 04.00 —\nDriven by a fascination with unconventional sounds, her sets weave together dark sonic layers.',
    },
    nohVenue
  );
  assert.ok(nohRes.event);
  assert.equal(nohRes.event.title, 'HIFI — GLVRE');
  assert.equal(nohRes.event.lineup.length, 0);

  const sahikaVenue: Venue = {
    ...MOCK_VENUE,
    id: 'sahika',
    name: 'Şahika',
    instagramHandle: 'sahika.ist',
    tags: ['queer', 'darkwave', 'techno', 'elektronik', 'post-punk'],
  };
  const sahikaRes = parseSocialPostToEvent(
    {
      id: 'test-sahika-dj',
      venueId: 'sahika',
      platform: 'instagram',
      handle: 'sahika.ist',
      postUrl: 'https://www.instagram.com/p/DhAfjFbgz4a/',
      shortcode: 'DhAfjFbgz4a',
      postedAt: '2026-12-16T11:30:15.000Z',
      caption:
        '•WELCOME TO FREAKSHOW\nBASS&TECHNO&GARAGE&DNB&MORE\nDJ FARK ETMEZ @ygtozlu\n29/12 @ŞAHİKA\n9PM TILL 3AM',
    },
    sahikaVenue
  );
  assert.ok(sahikaRes.event);
  assert.equal(sahikaRes.event.category, 'elektronik-dj');
  assert.equal(sahikaRes.event.title, 'WELCOME TO FREAKSHOW');

  const arkaodaRes = parseSocialPostToEvent(
    {
      id: 'test-arkaoda-prefix',
      venueId: 'arkaoda',
      platform: 'instagram',
      handle: 'arkaoda',
      postUrl: 'https://www.instagram.com/p/DhAUutjCI-N/',
      shortcode: 'DhAUutjCI-N',
      postedAt: '2026-12-16T09:51:50.000Z',
      caption: 'bugün #arkaoda —> Yasemin Arın (Konser) & Serpico\n16 Aralık’ta arkaoda konserinde.\nartwork: @jtamul',
    },
    MOCK_VENUE
  );
  assert.ok(arkaodaRes.event);
  assert.equal(arkaodaRes.event.title, 'Yasemin Arın (Konser) & Serpico');
  assert.ok(!arkaodaRes.event.lineup.includes('@jtamul'));

  const tavernRes = parseSocialPostToEvent(
    {
      id: 'test-tavern-email',
      venueId: 'tavern-cihangir',
      platform: 'instagram',
      handle: 'tavern____',
      postUrl: 'https://www.instagram.com/p/Dg7w-hOtgZg/',
      shortcode: 'Dg7w-hOtgZg',
      postedAt: '2026-12-14T15:26:22.000Z',
      caption:
        'Most cocktail bars announce themselves with the sound of ice hitting metal. Bird does the exact opposite. Keeping the stick quiet so the turntable can lead the room.\n\nOn Tuesday, December 22, we’re handing the Tavern bar over to Bird from Copenhagen.\nEmail info@tavern.fyi',
    },
    { ...MOCK_VENUE, id: 'tavern-cihangir', name: 'Tavern', instagramHandle: 'tavern____' }
  );
  assert.ok(tavernRes.event);
  assert.equal(tavernRes.event.title, 'Bird from Copenhagen Takeover');
  assert.ok(!tavernRes.event.lineup.includes('@tavern.fyi'));
});
