import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanTitleForTweet,
  composeDigestThread,
  computeXWeightedLength,
  selectStandoutEvents,
  X_MAX_WEIGHTED_CHARS,
} from '../../src/lib/tweetDigest.ts';
import {
  buildEventXShareUrl,
  buildNightRouteXShareUrl,
  buildSubmitGigXShareUrl,
} from '../../src/lib/risographExport.ts';
import {
  buildOAuth1Header,
  decryptRefreshToken,
  encryptRefreshToken,
} from '../xClient.ts';
import { extractJsonLdEventsFromHtml } from '../publicWebAdapter.ts';
import type { UndergroundEvent, Venue } from '../../src/types/domain.ts';

const MOCK_VENUES: Venue[] = [
  {
    id: 'arkaoda',
    name: 'Arkaoda',
    neighborhood: 'Kadıköy',
    side: 'anadolu',
    address: 'Kadife Sok. No:18',
    instagramHandle: 'arkaoda',
    capacity: 120,
    foundedYear: 1999,
    vibe: 'Kadife Sokak',
    tags: ['post-punk'],
    doorStyle: 'Kapıda nakit',
    coords: { x: 645, y: 320 },
    geo: { lat: 40.98, lng: 29.02 },
    active: true,
  },
  {
    id: 'kumbaraci50',
    name: 'Kumbaracı50',
    neighborhood: 'Tomtom',
    side: 'avrupa',
    address: 'Kumbaracı Yokuşu No:50',
    instagramHandle: 'kumbaraci50',
    capacity: 90,
    foundedYear: 2009,
    vibe: 'Bağımsız tiyatro',
    tags: ['tiyatro'],
    doorStyle: 'Askıda bilet',
    coords: { x: 255, y: 345 },
    geo: { lat: 41.02, lng: 28.97 },
    active: true,
  },
  {
    id: 'bova-sahne',
    name: 'Bova Sahne',
    neighborhood: 'Beyoğlu',
    side: 'avrupa',
    address: 'Mis Sok. No:17',
    instagramHandle: 'bovasahne',
    capacity: 85,
    foundedYear: 2017,
    vibe: 'Caz & doğaçlama',
    tags: ['caz'],
    doorStyle: 'Kapıda',
    coords: { x: 285, y: 165 },
    geo: { lat: 41.03, lng: 28.98 },
    active: true,
  },
  {
    id: 'karga-kadikoy',
    name: 'Karga',
    neighborhood: 'Kadıköy',
    side: 'anadolu',
    address: 'Kadife Sok. No:16',
    instagramHandle: 'kargakadikoy',
    capacity: 140,
    foundedYear: 1996,
    vibe: 'Gotik konak',
    tags: ['fanzin'],
    doorStyle: 'Ücretsiz',
    coords: { x: 715, y: 290 },
    geo: { lat: 40.98, lng: 29.02 },
    active: true,
  },
];

function makeEvent(
  id: string,
  venueId: string,
  date: string,
  category: UndergroundEvent['category'],
  title: string
): UndergroundEvent {
  return {
    id,
    venueId,
    title,
    lineup: ['Act A', 'Act B'],
    category,
    tags: ['yeraltı'],
    date,
    startTime: '21:30',
    entryPolicy: 'door-cash',
    priceLabel: 'KAPIDA 250₺',
    priceAmount: 250,
    description: 'Test underground event',
    undergroundScore: 94,
    confidence: 96,
    extractionMethod: 'caption-nlp',
    needsPosterOcr: false,
    posterTheme: 'vermilion',
    posterPattern: 'halftone',
    source: {
      platform: 'instagram',
      handle: venueId,
      postUrl: `https://www.instagram.com/${venueId}/`,
      shortcode: 'ABC',
      postedAt: '2026-12-12T10:00:00Z',
      rawCaption: title,
      extractedSignals: [],
    },
  };
}

test('computeXWeightedLength counts URLs as 23 chars and follows X v3 BMP/emoji weights', () => {
  const txt = 'Takvim: https://ztrkkgn.github.io/altkat-ist/very/long/path/example';
  assert.equal(computeXWeightedLength(txt), 8 + 23);

  // BMP symbols/emojis outside X v3 single-weight ranges count as 2
  assert.equal(computeXWeightedLength('⚡'), 2);
  assert.equal(computeXWeightedLength('⚡️'), 2);
  assert.equal(computeXWeightedLength('▪'), 2);
  assert.equal(computeXWeightedLength('…'), 2);
  assert.equal(computeXWeightedLength('₺'), 2);
  assert.equal(computeXWeightedLength('🌚'), 2);
  assert.equal(computeXWeightedLength('🇹🇷'), 2);
  assert.equal(computeXWeightedLength('👨‍👩‍👧‍👦'), 2);

  // Turkish Latin letters & middle dot stay weight 1 (including NFD -> NFC)
  assert.equal(computeXWeightedLength('çğışöüÇĞİŞÖÜ·'), 13);
  assert.equal(computeXWeightedLength('I\u0307'), 1);

  // Exact tweet that triggered X API HTTP 403 on run #50362395290 (measured 279 before, 285 in X)
  const failedRunTweet = [
    `⚡ BU GECE ALTKAT'TA NE VAR? (Ana akım dışı, kapıda nakit)`,
    ``,
    `▪ 20:00 · Bu Akşam 2 Süper Konser Birden… @ Bova Sahne (800₺)`,
    `▪ 20:00 · 20:00 🌚 Ne dinledik: 2026 @ Bina / Bant Mag. Havuz (ÜCRETSİZ)`,
    `▪ 22:00 · Cuma @ Karga & kargART`,
    ``,
    `Tam takvim ve mekan haritası profildeki bağlantıda.`,
  ].join('\n');
  assert.equal(computeXWeightedLength(failedRunTweet), 285);
});

test('composeDigestThread reproduces and prevents the 2026-12-18 tonight >280 overflow', () => {
  const venues: Venue[] = [
    ...MOCK_VENUES,
    {
      id: 'bina-havuz',
      name: 'Bina / Bant Mag. Havuz',
      neighborhood: 'Kadıköy',
      side: 'anadolu',
      address: 'Kadife Sok. No:26',
      instagramHandle: 'bina_moda',
      capacity: 100,
      foundedYear: 2016,
      vibe: 'Kadife Sokak',
      tags: ['dj'],
      doorStyle: 'Ücretsiz',
      coords: { x: 650, y: 315 },
      geo: { lat: 40.98, lng: 29.02 },
      active: true,
    },
    {
      id: 'karga-art',
      name: 'Karga & kargART',
      neighborhood: 'Kadıköy',
      side: 'anadolu',
      address: 'Kadife Sok. No:16',
      instagramHandle: 'kargakadikoy',
      capacity: 140,
      foundedYear: 1996,
      vibe: 'Gotik konak',
      tags: ['dj'],
      doorStyle: 'Kapıda',
      coords: { x: 715, y: 290 },
      geo: { lat: 40.98, lng: 29.02 },
      active: true,
    },
  ];
  const events: UndergroundEvent[] = [
    {
      ...makeEvent('run7-1', 'bova-sahne', '2026-12-18', 'canli-muzik', 'Bu Akşam 2 Süper Konser Birden Bova Sahne Özel'),
      startTime: '20:00',
      priceLabel: 'KAPIDA 800₺',
    },
    {
      ...makeEvent('run7-2', 'bina-havuz', '2026-12-18', 'elektronik-dj', '20:00 🌚 Ne dinledik: 2026'),
      startTime: '20:00',
      priceLabel: 'ÜCRETSİZ',
      entryPolicy: 'free',
    },
    {
      ...makeEvent('run7-3', 'karga-art', '2026-12-18', 'elektronik-dj', 'Cuma'),
      startTime: '22:00',
      priceLabel: 'GİRİŞ',
    },
  ];

  assert.equal(cleanTitleForTweet('20:00 🌚 Ne dinledik: 2026', 'Bina / Bant Mag. Havuz', 34), '🌚 Ne dinledik: 2026');

  const ranked = selectStandoutEvents(events, venues, {
    mode: 'tonight',
    todayIso: '2026-12-18',
    maxEvents: 4,
  });
  const digest = composeDigestThread(ranked, { mode: 'tonight', asThread: false });
  assert.equal(digest.tweets.length, 1);
  assert.ok(
    digest.tweets[0].weightedLength <= X_MAX_WEIGHTED_CHARS,
    `Expected <= 280 weighted chars, got ${digest.tweets[0].weightedLength}`
  );
  assert.equal(digest.tweets[0].weightedLength, computeXWeightedLength(digest.tweets[0].text));
  assert.equal(digest.tweets[0].eventIds.length, 3, 'All 3 events should still fit cleanly');
});

test('selectStandoutEvents balances sides, disciplines, and avoids already tweeted events', () => {
  const events = [
    makeEvent('e1', 'arkaoda', '2026-12-12', 'canli-muzik', 'Post-Punk Gecesi'),
    makeEvent('e2', 'kumbaraci50', '2026-12-13', 'bagimsiz-tiyatro', 'Camdaki Pas'),
    makeEvent('e3', 'bova-sahne', '2026-12-14', 'caz-dogaclama', 'Özgür Caz Quartet'),
    makeEvent('e4', 'karga-kadikoy', '2026-12-15', 'fanzin-gosterim', 'Fanzin Takas'),
  ];

  const picked = selectStandoutEvents(events, MOCK_VENUES, {
    mode: 'weekly',
    todayIso: '2026-12-12',
    alreadyTweetedIds: ['e1'],
    maxEvents: 3,
  });

  assert.equal(picked.length, 3);
  assert.ok(!picked.some((p) => p.event.id === 'e1'), 'Already-tweeted event should be deprioritized');
  const sides = new Set(picked.map((p) => p.venue.side));
  assert.equal(sides.size, 2, 'Should include both Anadolu and Avrupa picks');
});

test('composeDigestThread keeps every tweet strictly within 280 X weighted chars', () => {
  const events = [
    makeEvent('e1', 'arkaoda', '2026-12-12', 'canli-muzik', 'YEREL FREKANS: KÖR NOKTA + NİSANIN KEDİLERİ CANLI KONSER'),
    makeEvent('e2', 'kumbaraci50', '2026-12-13', 'bagimsiz-tiyatro', 'CAMDAKİ PAS TEK PERDE BAĞIMSIZ TİYATRO PRÖMİYERİ'),
    makeEvent('e3', 'bova-sahne', '2026-12-14', 'caz-dogaclama', 'MİS SOKAK ÖZGÜR DOĞAÇLAMA QUARTET VE GECE JAM'),
    makeEvent('e4', 'karga-kadikoy', '2026-12-15', 'fanzin-gosterim', 'KARGART PAZAR AKUSTİK & BAĞIMSIZ FANZİN TAKAS MASASI'),
  ];

  const ranked = selectStandoutEvents(events, MOCK_VENUES, {
    mode: 'weekly',
    todayIso: '2026-12-12',
    maxEvents: 4,
  });

  const thread = composeDigestThread(ranked, { mode: 'weekly', asThread: true });
  assert.ok(thread.tweets.length >= 2);
  for (const tw of thread.tweets) {
    assert.ok(
      tw.weightedLength <= X_MAX_WEIGHTED_CHARS,
      `Tweet ${tw.index} exceeded 280 chars: ${tw.weightedLength}`
    );
    assert.ok(
      !/https?:\/\//i.test(tw.text) && !/\.[a-z]{2,4}\b/i.test(tw.text.replace(/\.\.\./g, '')),
      `Tweet ${tw.index} must stay completely URL/domain-free to avoid X Link Tax: ${tw.text}`
    );
    assert.ok(
      !/biletix/i.test(tw.text),
      `Tweet ${tw.index} must not mention Biletix: ${tw.text}`
    );
  }

  const tonight = composeDigestThread(ranked, { mode: 'tonight', asThread: false });
  for (const tw of tonight.tweets) {
    assert.ok(tw.weightedLength <= X_MAX_WEIGHTED_CHARS);
    assert.ok(!/https?:\/\//i.test(tw.text), 'Tonight digest stays URL-free to avoid X Link Tax');
    assert.ok(!/\b[a-z0-9-]+\.(?:xyz|com|io|org|net)\b/i.test(tw.text));
    assert.ok(!/biletix/i.test(tw.text));
  }
});

test('buildOAuth1Header produces valid deterministic OAuth 1.0a signature header', () => {
  const header = buildOAuth1Header(
    'POST',
    'https://api.x.com/2/tweets',
    {
      apiKey: 'test-key',
      apiSecret: 'test-secret',
      accessToken: 'test-token',
      accessTokenSecret: 'test-token-secret',
    },
    { nonce: 'fixednonce123', timestamp: '1700000000' }
  );

  assert.ok(header.startsWith('OAuth '));
  assert.ok(header.includes('oauth_consumer_key="test-key"'));
  assert.ok(header.includes('oauth_signature_method="HMAC-SHA1"'));
  assert.ok(header.includes('oauth_signature="'));
});

test('encryptRefreshToken and decryptRefreshToken roundtrip cleanly with AES-256-GCM', () => {
  const keyHex = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const payload = encryptRefreshToken('secret-refresh-token-value', keyHex, 'AltKatIst');
  assert.equal(payload.alg, 'aes-256-gcm');
  assert.equal(payload.username, 'AltKatIst');
  assert.notEqual(payload.ciphertext, 'secret-refresh-token-value');
  assert.equal(decryptRefreshToken(payload, keyHex), 'secret-refresh-token-value');
});

test('extractJsonLdEventsFromHtml extracts Schema.org Event objects', () => {
  const html = `<html><head><script type="application/ld+json">
  {"@context":"https://schema.org","@type":"MusicEvent","name":"Kadıköy Noise Gecesi","startDate":"2026-12-20T21:30:00+03:00","offers":{"price":200,"priceCurrency":"TRY"}}
  </script></head><body></body></html>`;

  const events = extractJsonLdEventsFromHtml(html);
  assert.equal(events.length, 1);
  assert.equal(events[0].name, 'Kadıköy Noise Gecesi');
});

test('cleanTitleForTweet and composeDigestThread strip unverified IG @handles and optionally tag verified venue X handles', () => {
  assert.equal(
    cleanTitleForTweet('BASS LANDED - @bass_landed', 'Dunia Kadıköy', 34),
    'BASS LANDED'
  );
  assert.equal(
    cleanTitleForTweet('bugün #arkaoda —> Yasemin Arın (Konser) & Serpico', 'Arkaoda', 34),
    'Yasemin Arın (Konser) & Serpico'
  );
  assert.equal(
    cleanTitleForTweet('Reboot takes the booth for the first time at MiniMuzikhol.', 'MiniMuzikhol', 34),
    'Reboot takes the booth for the…'
  );

  const venuesWithX: Venue[] = MOCK_VENUES.map((v) =>
    v.id === 'arkaoda' ? { ...v, xHandle: 'arkaoda' } : v
  );
  const ev = makeEvent('e-ig', 'arkaoda', '2026-12-16', 'canli-muzik', 'BASS LANDED - @random_ig_user');
  const ranked = selectStandoutEvents([ev], venuesWithX, {
    mode: 'tonight',
    todayIso: '2026-12-16',
    maxEvents: 2,
  });

  const botDigest = composeDigestThread(ranked, { mode: 'tonight', asThread: false });
  assert.ok(!botDigest.tweets[0].text.includes('@random_ig_user'));
  assert.ok(botDigest.tweets[0].text.includes('@ Arkaoda'));

  const taggedDigest = composeDigestThread(ranked, {
    mode: 'tonight',
    asThread: false,
    tagVenueXHandles: true,
  });
  assert.ok(!taggedDigest.tweets[0].text.includes('@random_ig_user'));
  assert.ok(taggedDigest.tweets[0].text.includes('@arkaoda'));
});

test('X share intent builders generate valid <=280-char tweets with @AltKatIst and Bosphorus route warning', () => {
  const venueMap = new Map<string, Venue>(
    MOCK_VENUES.map((v) => [
      v.id,
      v.id === 'arkaoda' ? { ...v, xHandle: 'arkaoda' } : v.id === 'kumbaraci50' ? { ...v, xHandle: 'Kumbaraci50' } : v,
    ])
  );
  const ev1 = makeEvent('e1', 'arkaoda', '2026-12-18', 'canli-muzik', 'BASS LANDED - @ig_leak');
  const ev2 = makeEvent('e2', 'kumbaraci50', '2026-12-18', 'bagimsiz-tiyatro', 'Mutfak Söyleşileri');

  const eventUrl = new URL(buildEventXShareUrl(ev1, venueMap.get('arkaoda')));
  const eventText = eventUrl.searchParams.get('text') ?? '';
  assert.ok(eventText.includes('@AltKatIst'));
  assert.ok(eventText.includes('@arkaoda'));
  assert.ok(!eventText.includes('@ig_leak'));
  assert.ok(computeXWeightedLength(eventText) <= X_MAX_WEIGHTED_CHARS);

  const routeUrl = new URL(buildNightRouteXShareUrl([ev1, ev2], venueMap));
  const routeText = routeUrl.searchParams.get('text') ?? '';
  assert.ok(routeText.includes('@AltKatIst'));
  assert.ok(routeText.includes('son vapura dikkat'));
  assert.ok(computeXWeightedLength(routeText) <= X_MAX_WEIGHTED_CHARS);

  const submitUrl = new URL(buildSubmitGigXShareUrl(ev1, venueMap.get('arkaoda')));
  const submitText = submitUrl.searchParams.get('text') ?? '';
  assert.ok(submitText.startsWith('@AltKatIst'));
  assert.ok(computeXWeightedLength(submitText) <= X_MAX_WEIGHTED_CHARS);
});
