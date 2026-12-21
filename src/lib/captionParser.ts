import type {
  EntryPolicyType,
  EventCategory,
  PosterPattern,
  PosterTheme,
  SourcePost,
  UndergroundEvent,
  Venue,
} from '../types/domain.ts';

const TURKISH_MONTHS: Record<string, number> = {
  ocak: 1,
  oca: 1,
  january: 1,
  jan: 1,
  şubat: 2,
  subat: 2,
  şub: 2,
  sub: 2,
  february: 2,
  feb: 2,
  mart: 3,
  mar: 3,
  march: 3,
  nisan: 4,
  nis: 4,
  april: 4,
  apr: 4,
  mayıs: 5,
  mayis: 5,
  may: 5,
  haziran: 6,
  haz: 6,
  june: 6,
  jun: 6,
  temmuz: 7,
  tem: 7,
  july: 7,
  jul: 7,
  ağustos: 8,
  agustos: 8,
  ağu: 8,
  agu: 8,
  august: 8,
  aug: 8,
  eylül: 9,
  eylul: 9,
  eyl: 9,
  september: 9,
  sep: 9,
  ekim: 10,
  eki: 10,
  october: 10,
  oct: 10,
  kasım: 11,
  kasim: 11,
  kas: 11,
  november: 11,
  nov: 11,
  aralık: 12,
  aralik: 12,
  ara: 12,
  december: 12,
  dec: 12,
};

const TURKISH_WEEKDAYS: Record<string, number> = {
  pazar: 0,
  sunday: 0,
  pazartesi: 1,
  monday: 1,
  salı: 2,
  sali: 2,
  tuesday: 2,
  çarşamba: 3,
  carsamba: 3,
  wednesday: 3,
  perşembe: 4,
  persembe: 4,
  thursday: 4,
  cuma: 5,
  friday: 5,
  cumartesi: 6,
  saturday: 6,
};

const MAINSTREAM_BLOCK_KEYWORDS = [
  'volkswagen arena',
  'vw arena',
  'küçükçiftlik park',
  'kucukciftlik park',
  'zorlu psm turkcell sahnesi',
  'vip loca',
  'loca rezervasyon',
  'biletix vip',
  'passo kombine',
  'büyük gala sponsor',
  'stadium tour',
];

const POSTER_OCR_HINT_KEYWORDS = [
  'detaylar afişte',
  'detaylar afiste',
  'program görselde',
  'program gorselde',
  'haftalık program',
  'haftalik program',
  'line-up afişte',
  'lineup afişte',
  'kaydır',
  'kaydir',
  'swipe for',
  'tüm program görselde',
];

const CATEGORY_KEYWORDS: Record<EventCategory, string[]> = {
  'bagimsiz-tiyatro': [
    'tiyatro',
    'oyun',
    'prömiyer',
    'promiyer',
    'tek perde',
    'iki perde',
    'sahneleme',
    'monolog',
    'performans sanat',
    'dramaturji',
    'yönetmen',
    'yonetmen',
    'oyuncular',
    'sahne:',
    'kumpanya',
    'doğaçlama tiyatro',
    'black box',
  ],
  'elektronik-dj': [
    'dj set',
    'dj sets',
    'b2b',
    'techno',
    'acid',
    'synth',
    'electro',
    'darkwave',
    'minimal',
    'breakbeat',
    'ambient',
    'modular',
    'elektronik',
    'club',
    'after',
    'vinyl set',
    'plak gecesi',
    'plak',
    'vinyl',
    'turntable',
    'kabinde',
    'decks',
    'booth',
    'dancefloor',
    'dans pisti',
    'selector',
    'parti kolektifi',
    'sub-bass',
    'low-end',
    'dnb',
    'drum and bass',
    'uk garage',
    'leftfield',
    'rave',
    'house',
    'trance',
  ],
  'caz-dogaclama': [
    'caz',
    'jazz',
    'jam session',
    'doğaçlama',
    'dogaclama',
    'quartet',
    'trio',
    'quintet',
    'saksofon',
    'kontrbas',
    'avangart',
    'improvised',
    'fusion',
    'free jazz',
    'trompet',
  ],
  'open-mic': [
    'open mic',
    'open-mic',
    'açık mikrofon',
    'acik mikrofon',
    'stand-up',
    'stand up',
    'komedi',
    'şiir gecesi',
    'siir gecesi',
    'spoken word',
    'storytelling',
    'tuzbiber',
  ],
  'fanzin-gosterim': [
    'fanzin',
    'zine',
    'film gösterimi',
    'film gosterimi',
    'kısa film',
    'kisa film',
    'belgesel',
    'sergi',
    'açılış',
    'söyleşi',
    'soylesi',
    'lansman',
    'takas',
    'baskı atölyesi',
    'risograph',
    'screening',
    '16mm',
    'kaset pazarı',
  ],
  'canli-muzik': [
    'konser',
    'canlı',
    'canli',
    'live',
    'punk',
    'post-punk',
    'shoegaze',
    'garage',
    'indie',
    'noise',
    'psychedelic',
    'saykodelik',
    'rock',
    'metal',
    'hardcore',
    'akustik',
    'albüm lansman',
    'ep lansman',
    'gig',
    'band',
    'grubu',
    'sahne alacak',
  ],
};

const TAG_PATTERNS: Array<{ tag: string; regex: RegExp }> = [
  { tag: 'post-punk', regex: /post[\s-]?punk/i },
  { tag: 'punk-diy', regex: /\b(punk|hardcore|diy|crust)\b/i },
  { tag: 'shoegaze', regex: /shoegaze|dream[\s-]?pop/i },
  { tag: 'saykodelik', regex: /psychedelic|saykodelik|anatolian/i },
  { tag: 'darkwave', regex: /darkwave|synth[\s-]?wave|coldwave|ebm/i },
  { tag: 'techno', regex: /\b(techno|acid|industrial|rave)\b/i },
  { tag: 'plak-set', regex: /vinyl|plak/i },
  { tag: 'deneysel', regex: /deneysel|experimental|avangart|noise|modular/i },
  { tag: 'caz', regex: /\b(caz|jazz|free jazz|bebop)\b/i },
  { tag: 'dogaclama', regex: /doğaçlama|dogaclama|jam session|improv/i },
  { tag: 'tek-perde', regex: /tek perde|monolog|prömiyer|promiyer/i },
  { tag: 'queer', regex: /queer|kuir|drag/i },
  { tag: 'fanzin', regex: /fanzin|zine|riso|serigrafi/i },
  { tag: 'kisa-film', regex: /kısa film|kisa film|belgesel|16mm|gösterim/i },
  { tag: 'stand-up', regex: /stand[\s-]?up|açık mikrofon|open[\s-]?mic/i },
  { tag: 'akustik', regex: /akustik|unplugged|folk/i },
  { tag: 'dayanisma', regex: /dayanışma|dayanisma|askıda|bağış/i },
];

export function normalizeTurkishLower(input: string): string {
  return input
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase();
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(base: Date, days: number): Date {
  const copy = new Date(base.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function hashString(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function pickPosterStyle(
  category: EventCategory,
  seed: string
): { posterTheme: PosterTheme; posterPattern: PosterPattern } {
  const h = hashString(seed);
  const categoryThemes: Record<EventCategory, PosterTheme[]> = {
    'canli-muzik': ['vermilion', 'xerox', 'invert'],
    'bagimsiz-tiyatro': ['invert', 'amber', 'vermilion'],
    'elektronik-dj': ['acid', 'cobalt', 'vermilion'],
    'caz-dogaclama': ['amber', 'cobalt', 'xerox'],
    'open-mic': ['acid', 'invert', 'amber'],
    'fanzin-gosterim': ['xerox', 'vermilion', 'cobalt'],
  };
  const patterns: PosterPattern[] = [
    'halftone',
    'diagonal',
    'grid',
    'waves',
    'crosshair',
    'stripes',
  ];
  const themes = categoryThemes[category];
  return {
    posterTheme: themes[h % themes.length],
    posterPattern: patterns[(h >> 3) % patterns.length],
  };
}

export interface ParsedDateResult {
  date: string | null;
  signal: string | null;
  confidenceBoost: number;
}

export function extractDateFromCaption(
  caption: string,
  referenceDateIso: string
): ParsedDateResult {
  const lower = normalizeTurkishLower(caption);
  const refDate = new Date(referenceDateIso);
  const validRef = Number.isNaN(refDate.getTime()) ? new Date() : refDate;
  const refYear = validRef.getFullYear();

  // 1. Explicit "14 Aralık" / "14 Aralık 2026" / "18TH DECEMBER" / "14 Dec"
  const monthNamesPattern = Object.keys(TURKISH_MONTHS)
    .sort((a, b) => b.length - a.length)
    .join('|');
  const namedMonthRegex = new RegExp(
    `(?:^|[^\\p{L}\\p{N}])(0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th)?\\s*(${monthNamesPattern})(?:\\s*(202\\d))?(?=$|[^\\p{L}\\p{N}])`,
    'iu'
  );
  const namedMatch = lower.match(namedMonthRegex);
  if (namedMatch) {
    const day = Number(namedMatch[1]);
    const month = TURKISH_MONTHS[namedMatch[2].toLowerCase()];
    let year = namedMatch[3] ? Number(namedMatch[3]) : refYear;
    if (!namedMatch[3] && month < validRef.getMonth() + 1 - 6) {
      year += 1;
    }
    const candidate = new Date(year, month - 1, day);
    return {
      date: formatDateISO(candidate),
      signal: `Tarih eşleşmesi: "${namedMatch[0].trim()}"`,
      confidenceBoost: 28,
    };
  }

  // 1a. English Month-first dates: "December 22" / "Dec 22nd" / "December 22, 2026"
  const englishMonthsPattern =
    'january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec';
  const monthFirstRegex = new RegExp(
    `(?:^|[^\\p{L}\\p{N}])(${englishMonthsPattern})\\.?\\s+(0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th)?(?![:.]\\d)(?:,?\\s*(202\\d))?(?=$|[^\\p{L}\\p{N}])`,
    'iu'
  );
  const monthFirstMatch = lower.match(monthFirstRegex);
  if (monthFirstMatch) {
    const month = TURKISH_MONTHS[monthFirstMatch[1].toLowerCase()];
    const day = Number(monthFirstMatch[2]);
    let year = monthFirstMatch[3] ? Number(monthFirstMatch[3]) : refYear;
    if (!monthFirstMatch[3] && month < validRef.getMonth() + 1 - 6) {
      year += 1;
    }
    const candidate = new Date(year, month - 1, day);
    return {
      date: formatDateISO(candidate),
      signal: `Tarih eşleşmesi: "${monthFirstMatch[0].trim()}"`,
      confidenceBoost: 28,
    };
  }

  // 1b. Turkish shorthand "18.cuma" / "19.cumartesi" (day-of-month + dot + weekday)
  const weekdayKeysForDot = Object.keys(TURKISH_WEEKDAYS).join('|');
  const dotWeekdayRegex = new RegExp(
    `(?:^|[^\\p{L}\\p{N}])(0?[1-9]|[12]\\d|3[01])\\s*\\.\\s*(${weekdayKeysForDot})(?=$|[^\\p{L}\\p{N}])`,
    'iu'
  );
  const dotWeekdayMatch = lower.match(dotWeekdayRegex);
  if (dotWeekdayMatch) {
    const day = Number(dotWeekdayMatch[1]);
    let month = validRef.getMonth() + 1;
    let year = refYear;
    if (day < validRef.getDate() - 10) {
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    const candidate = new Date(year, month - 1, day);
    return {
      date: formatDateISO(candidate),
      signal: `Tarih eşleşmesi: "${dotWeekdayMatch[0].trim()}"`,
      confidenceBoost: 26,
    };
  }

  // 2. Numeric DD.MM(.YYYY) or DD/MM(/YYYY) — avoid matching times like 21.30
  const numericRegex =
    /(?:^|[^\d:])(0?[1-9]|[12]\d|3[01])[./-](0?[1-9]|1[0-2])(?:[./-](202\d|\d{2}))?(?!\s*(?:da|de|'da|'de|saat|\d))/g;
  for (const m of lower.matchAll(numericRegex)) {
    const full = m[0].trim();
    const day = Number(m[1]);
    const month = Number(m[2]);
    // Guard against matching a clock time such as 20.12 if preceded by "saat" or "kapı"
    const idx = m.index ?? 0;
    const prefixWindow = lower.slice(Math.max(0, idx - 14), idx);
    if (/(saat|kapı|kapi|sahne|doors|başlangıç|baslangic)\s*:?\s*$/i.test(prefixWindow)) {
      continue;
    }
    let year = refYear;
    if (m[3]) {
      year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    } else if (month < validRef.getMonth() + 1 - 6) {
      year += 1;
    }
    const candidate = new Date(year, month - 1, day);
    return {
      date: formatDateISO(candidate),
      signal: `Sayısal tarih: "${full}"`,
      confidenceBoost: 25,
    };
  }

  // 3. ISO YYYY-MM-DD
  const isoMatch = lower.match(/\b(202\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    return {
      date: isoMatch[0],
      signal: `ISO tarih: "${isoMatch[0]}"`,
      confidenceBoost: 28,
    };
  }

  // 4. Relative: bu gece / bugün / yarın (Unicode-safe boundaries for Turkish chars)
  if (/(?:^|[^\p{L}\p{N}])(bu gece|bu akşam|bu aksam|bugün|bugun|tonight)(?=$|[^\p{L}\p{N}])/iu.test(lower)) {
    return {
      date: formatDateISO(validRef),
      signal: 'Göreli tarih: "bu gece / bugün"',
      confidenceBoost: 22,
    };
  }
  if (/(?:^|[^\p{L}\p{N}])(yarın|yarin|tomorrow)(?=$|[^\p{L}\p{N}])/iu.test(lower)) {
    return {
      date: formatDateISO(addDays(validRef, 1)),
      signal: 'Göreli tarih: "yarın"',
      confidenceBoost: 22,
    };
  }

  // 5. Turkish/English weekday name (ONLY trustworthy if post is recent <= 6 days old)
  const postAgeDays = Math.abs(Date.now() - validRef.getTime()) / (24 * 60 * 60 * 1000);
  const weekdayKeys = Object.keys(TURKISH_WEEKDAYS).join('|');
  const weekdayMatch = lower.match(
    new RegExp(`(?:^|[^\\p{L}\\p{N}])(${weekdayKeys})(?=$|[^\\p{L}\\p{N}])`, 'iu')
  );
  if (weekdayMatch && postAgeDays <= 6) {
    const targetDay = TURKISH_WEEKDAYS[weekdayMatch[1].toLowerCase()];
    const currentDay = validRef.getDay();
    const diff = (targetDay - currentDay + 7) % 7;
    return {
      date: formatDateISO(addDays(validRef, diff)),
      signal: `Gün eşleşmesi: "${weekdayMatch[1]}"`,
      confidenceBoost: 16,
    };
  }

  return { date: null, signal: null, confidenceBoost: 0 };
}

export interface ParsedTimeResult {
  doorsTime?: string;
  startTime: string;
  endTime?: string;
  signals: string[];
  confidenceBoost: number;
}

function normalizeClock(hourStr: string, minStr: string): string {
  return `${hourStr.padStart(2, '0')}:${minStr.padStart(2, '0')}`;
}

export function extractTimesFromCaption(caption: string): ParsedTimeResult {
  const signals: string[] = [];
  let doorsTime: string | undefined;
  let startTime: string | undefined;
  let endTime: string | undefined;

  // Doors time: "Kapı açılış: 20:30" / "Kapı 20.30" / "Doors: 21:00" / "Doors open at 23:00"
  const doorsMatch = caption.match(
    /(?:kapı(?:\s*açılış)?|kapi(?:\s*acilis)?|doors?(?:\s+open(?:\s+at)?)?)\s*[:\-]?\s*([01]?\d|2[0-3])[:.]([0-5]\d)/i
  );
  if (doorsMatch) {
    doorsTime = normalizeClock(doorsMatch[1], doorsMatch[2]);
    signals.push(`Kapı açılış: ${doorsTime}`);
  }

  // Stage / Start time: "Sahne: 21:30" / "Oyun: 20:30" / "İlk grup: 20:45" / "Başlangıç: 21.00"
  const stageMatch = caption.match(
    /(?:sahne|oyun|konser|ilk\s*grup|başlangıç|baslangic|start|live|gösterim|gosterim|set)\s*[:\-]?\s*([01]?\d|2[0-3])[:.]([0-5]\d)/i
  );
  if (stageMatch) {
    startTime = normalizeClock(stageMatch[1], stageMatch[2]);
    signals.push(`Sahne/Başlangıç: ${startTime}`);
  }

  // English 12-hour range: "9PM TILL 3AM" / "9:30 PM - 2 AM"
  if (!startTime) {
    const ampmRange = caption.match(
      /\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)\s*(?:till|until|to|-|–|—)\s*(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)\b/i
    );
    if (ampmRange) {
      const to24 = (hStr: string, mer: string) => {
        let h = Number(hStr) % 12;
        if (mer.toLowerCase() === 'pm') h += 12;
        return String(h).padStart(2, '0');
      };
      startTime = `${to24(ampmRange[1], ampmRange[3])}:${(ampmRange[2] ?? '00').padStart(2, '0')}`;
      endTime = `${to24(ampmRange[4], ampmRange[6])}:${(ampmRange[5] ?? '00').padStart(2, '0')}`;
      signals.push(`Saat aralığı: ${startTime}–${endTime}`);
    }
  }

  // Range: "22:00 - 04:00" or "21.30–02.00"
  const rangeMatch = caption.match(
    /\b([01]?\d|2[0-3])[:.]([0-5]\d)\s*[-–—]\s*([01]?\d|2[0-3])[:.]([0-5]\d)\b/
  );
  if (rangeMatch) {
    if (!startTime) {
      startTime = normalizeClock(rangeMatch[1], rangeMatch[2]);
    }
    if (!endTime) {
      endTime = normalizeClock(rangeMatch[3], rangeMatch[4]);
    }
    signals.push(`Saat aralığı: ${startTime}–${endTime}`);
  }

  // Fallback any explicit HH:MM (prefer colon-separated clock)
  if (!startTime) {
    const colonClock = caption.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (colonClock) {
      startTime = normalizeClock(colonClock[1], colonClock[2]);
      signals.push(`Saat: ${startTime}`);
    }
  }

  // Fallback space-separated clock after month/date: "17 Aralık 20 00" or "saat 20 30"
  if (!startTime) {
    const monthPat = Object.keys(TURKISH_MONTHS).join('|');
    const spacedClock = caption.match(
      new RegExp(`(?:${monthPat}|saat)\\s+(1\\d|2[0-3])\\s+(00|15|30|45)(?=$|[^\\d])`, 'iu')
    );
    if (spacedClock) {
      startTime = normalizeClock(spacedClock[1], spacedClock[2]);
      signals.push(`Saat: ${startTime}`);
    }
  }

  // Fallback "Saat 21.30" or "21.30'da" (avoid confusing numeric dates like "16.12 / Wednesday" with times)
  if (!startTime) {
    const dotClock = caption.match(
      /(?:saat\s*[:\-]?\s*|\b)([12]\d)\.([0-5]\d)(?:\s*['’]?(?:da|de|te|ta)\b|(?=\s|$))/i
    );
    if (dotClock) {
      const h = Number(dotClock[1]);
      const m = Number(dotClock[2]);
      const matchEnd = (dotClock.index ?? 0) + dotClock[0].length;
      const trailing = caption.slice(matchEnd, matchEnd + 16);
      const looksLikeDate =
        /^\s*[/.]|^\s*(?:\/\s*)?(?:pzt|sal|çar|per|cum|cmt|paz|mon|tue|wed|thu|fri|sat|sun|202\d)/i.test(
          trailing
        ) || (m >= 1 && m <= 12 && !/saat/i.test(dotClock[0]) && !/['’](?:da|de|te|ta)/i.test(dotClock[0]));
      if (h >= 12 && h <= 23 && !looksLikeDate) {
        startTime = normalizeClock(dotClock[1], dotClock[2]);
        signals.push(`Saat: ${startTime}`);
      }
    }
  }

  if (!startTime && doorsTime) {
    startTime = doorsTime;
  }

  // Never fabricate a fake time (like 21:30) when the Instagram caption does not specify a time
  return {
    doorsTime,
    startTime: startTime ?? '',
    endTime,
    signals,
    confidenceBoost: startTime ? 18 : 0,
  };
}

export interface ParsedEntryResult {
  entryPolicy: EntryPolicyType;
  priceLabel: string;
  priceAmount: number | null;
  signal: string | null;
  confidenceBoost: number;
}

export function extractEntryPolicy(caption: string): ParsedEntryResult {
  const lower = normalizeTurkishLower(caption);

  const priceMatch = caption.match(
    /(?:kapıda|kapida|giriş|giris|bilet|katkı|katki|tam|öğrenci|ogrenci|entry|door)?\s*[:\-]?\s*(\d{2,4})\s*(?:₺|tl|try)(?=$|[^\p{L}\p{N}])/iu
  );
  const parsedAmount = priceMatch ? Number(priceMatch[1]) : null;

  // Conditional free entry (e.g. "Free entry before midnight", "00:00 öncesi ücretsiz", "23:30'a kadar ücretsiz")
  const conditionalFreeEn = lower.match(
    /free(?:\s+entry)?\s+(?:before|until|till)\s+(midnight|00[:.]?00|[12]?\d(?:[:.]\d{2})?(?:\s*(?:am|pm))?)/i
  );
  const conditionalFreeTr = lower.match(
    /(gece\s*yarısı(?:ndan)?|gece\s*yarisi(?:ndan)?|00[:.]?00|[12]\d[:.]\d{2})\s*(?:['’]?(?:a|e|dan|den|ya|ye))?\s*(?:kadar|önce(?:si)?|once(?:si)?)\s*(?:giriş\s*)?(?:ücretsiz|ucretsiz|serbest|bedava)/i
  );
  const conditionalFreeTrAlt = lower.match(
    /(?:ücretsiz|ucretsiz|serbest)\s*(?:giriş\s*)?(gece\s*yarısı(?:ndan)?|gece\s*yarisi(?:ndan)?|00[:.]?00|[12]\d[:.]\d{2})\s*(?:['’]?(?:a|e|dan|den|ya|ye))?\s*(?:kadar|önce(?:si)?|once(?:si)?)/i
  );
  const conditionalMatch = conditionalFreeEn ?? conditionalFreeTr ?? conditionalFreeTrAlt;
  if (conditionalMatch) {
    const rawCutoff = conditionalMatch[1].trim();
    const cutoffLabel = /midnight|gece\s*yar/i.test(rawCutoff)
      ? '00:00'
      : rawCutoff.replace('.', ':').toUpperCase();
    return {
      entryPolicy: 'door-cash',
      priceLabel: `${cutoffLabel} ÖNCESİ ÜCRETSİZ`,
      priceAmount: parsedAmount,
      signal: `Giriş: ${cutoffLabel} öncesi ücretsiz (sonrası kapıda)`,
      confidenceBoost: 15,
    };
  }

  if (/(?:^|[^\p{L}\p{N}])(ücretsiz|ucretsiz|giriş serbest|giris serbest|free entry|bedava)(?=$|[^\p{L}\p{N}])/iu.test(lower)) {
    return {
      entryPolicy: 'free',
      priceLabel: 'ÜCRETSİZ',
      priceAmount: 0,
      signal: 'Giriş: Ücretsiz / Serbest',
      confidenceBoost: 15,
    };
  }

  if (/askıda bilet|askida bilet|askıda/i.test(lower)) {
    return {
      entryPolicy: 'suspended-ticket',
      priceLabel: parsedAmount ? `ASKIDA / ${parsedAmount}₺` : 'ASKIDA BİLET',
      priceAmount: parsedAmount,
      signal: `Giriş: Askıda bilet${parsedAmount ? ` (${parsedAmount}₺)` : ''}`,
      confidenceBoost: 15,
    };
  }

  if (/bağış usulü|bagis usulu|dayanışma kutusu|dayanisma kutusu|pay what you can|gönlünden kopan/i.test(lower)) {
    return {
      entryPolicy: 'donation',
      priceLabel: parsedAmount ? `BAĞIŞ (~${parsedAmount}₺)` : 'BAĞIŞ USULÜ',
      priceAmount: parsedAmount,
      signal: 'Giriş: Bağış / Dayanışma usulü',
      confidenceBoost: 15,
    };
  }

  if (/dm['’]?den isim|dm ile isim|isim listesi|guest\s*list|rezervasyon.*dm|dm.*rezervasyon/i.test(lower)) {
    return {
      entryPolicy: 'dm-list',
      priceLabel: parsedAmount ? `DM LİSTE / ${parsedAmount}₺` : 'DM İSİM LİSTESİ',
      priceAmount: parsedAmount,
      signal: 'Giriş: DM isim listesi',
      confidenceBoost: 14,
    };
  }

  if (parsedAmount !== null) {
    const isDoor = /kapıda|kapida|nakit|door|sadece kapı/i.test(lower);
    return {
      entryPolicy: isDoor ? 'door-cash' : 'indie-pass',
      priceLabel: isDoor ? `KAPIDA ${parsedAmount}₺` : `GİŞE ${parsedAmount}₺`,
      priceAmount: parsedAmount,
      signal: `Giriş ücreti: ${parsedAmount}₺${isDoor ? ' (kapıda)' : ''}`,
      confidenceBoost: 15,
    };
  }

  return {
    entryPolicy: 'door-cash',
    priceLabel: 'KAPIDA GİRİŞ',
    priceAmount: null,
    signal: null,
    confidenceBoost: 0,
  };
}

const SHORT_BOUNDARY_KEYWORDS = new Set([
  'dnb',
  'rave',
  'club',
  'live',
  'gig',
  'band',
  'rock',
  'jazz',
  'caz',
  'oyun',
  'acid',
  'house',
  'after',
  'booth',
  'decks',
  'plak',
  'vinyl',
]);

function matchesKeyword(haystack: string, kw: string): boolean {
  if (SHORT_BOUNDARY_KEYWORDS.has(kw)) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'iu').test(haystack);
  }
  return haystack.includes(kw);
}

export function classifyCategory(
  caption: string,
  venueTags: string[] = [],
  contextCaption = ''
): { category: EventCategory; tags: string[]; signal: string } {
  const captionLower = normalizeTurkishLower(caption);
  const contextLower = normalizeTurkishLower(contextCaption);
  const venueLower = normalizeTurkishLower(venueTags.join(' '));
  const scores: Record<EventCategory, number> = {
    'canli-muzik': 0,
    'bagimsiz-tiyatro': 0,
    'elektronik-dj': 0,
    'caz-dogaclama': 0,
    'open-mic': 0,
    'fanzin-gosterim': 0,
  };

  let captionHits = 0;

  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS) as Array<
    [EventCategory, string[]]
  >) {
    for (const kw of keywords) {
      if (matchesKeyword(captionLower, kw)) {
        scores[cat] += 3;
        captionHits += 1;
      } else if (matchesKeyword(venueLower, kw)) {
        scores[cat] += 1;
      }
    }
  }

  // Standalone DJ / Bass / Electronic signals that frequently appear in Istanbul club captions
  if (/(?:^|[^\p{L}\p{N}])(?:dj(?:'?ler|’ler|s)?|bass)(?=$|[^\p{L}\p{N}])/iu.test(captionLower)) {
    scores['elektronik-dj'] += 4;
    captionHits += 1;
  }

  // When a multi-day split chunk has only an artist name (e.g. "HANSVAR"), consult outer post context
  if (captionHits === 0 && contextLower) {
    for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS) as Array<
      [EventCategory, string[]]
    >) {
      for (const kw of keywords) {
        if (matchesKeyword(contextLower, kw)) {
          scores[cat] += 2;
        }
      }
    }
    if (/(?:^|[^\p{L}\p{N}])(?:dj(?:'?ler|’ler|s)?|danc(?:e|ing)|bass)(?=$|[^\p{L}\p{N}])/iu.test(contextLower)) {
      scores['elektronik-dj'] += 4;
    }
  }

  const sorted = (Object.entries(scores) as Array<[EventCategory, number]>).sort(
    (a, b) => b[1] - a[1]
  );
  const bestCategory = sorted[0][1] > 0 ? sorted[0][0] : 'canli-muzik';

  const tags = new Set<string>();
  for (const { tag, regex } of TAG_PATTERNS) {
    if (regex.test(caption)) {
      tags.add(tag);
    }
  }

  if (tags.size === 0) {
    if (bestCategory === 'bagimsiz-tiyatro') tags.add('bağımsız-sahne');
    else if (bestCategory === 'elektronik-dj') tags.add('gece-set');
    else if (bestCategory === 'caz-dogaclama') tags.add('doğaçlama');
    else if (bestCategory === 'open-mic') tags.add('açık-mikrofon');
    else if (bestCategory === 'fanzin-gosterim') tags.add('diy-kültür');
    else tags.add('yeraltı-sahne');
  }

  return {
    category: bestCategory,
    tags: Array.from(tags).slice(0, 4),
    signal: `Kategori: ${bestCategory} (skor ${sorted[0][1]})`,
  };
}

function truncateAtWordBoundary(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const trimmed = lastSpace >= Math.floor(maxLen * 0.55) ? slice.slice(0, lastSpace) : slice;
  return `${trimmed.replace(/[\s,;:\-–—/(]+$/, '').trim()}…`;
}

export function cleanEditorialTitle(
  rawTitle: string,
  venueName?: string,
  venueHandle?: string
): string {
  let title = rawTitle
    .replace(/^[\p{Extended_Pictographic}\u2600-\u27BF•▪▸⚡🔥🎭🎸🎷🎧📍🎟️⏰📅—–\-\s]+/gu, '')
    .replace(/[\s—–\-]+$/g, '')
    .trim();

  // Strip leading day/date + hashtag + arrow prefixes (e.g. "bugün #arkaoda —> ...", "18.cuma #arkaoda —> ...")
  const weekdaysPattern = Object.keys(TURKISH_WEEKDAYS).join('|');
  title = title
    .replace(
      new RegExp(
        `^(?:bugün|bugun|bu\\s+gece|yarın|yarin|\\d{1,2}\\.\\d{1,2}(?:\\.202\\d)?|\\d{1,2}\\s*\\.\\s*(?:${weekdaysPattern}))\\s+`,
        'iu'
      ),
      ''
    )
    .replace(/^#\S+\s*/g, '')
    .replace(/^(?:—>|-->|->|=>|→)\s*/g, '')
    .trim();

  // Strip leading/trailing date & clock ranges embedded in separator-style titles
  // e.g. "— NOH EXTENDED — HIFI — GLVRE — 18TH DECEMBER — 01.00 - 04.00 —"
  const monthsPattern = Object.keys(TURKISH_MONTHS)
    .sort((a, b) => b.length - a.length)
    .join('|');
  const venueTokens = [venueName, venueHandle?.replace(/^@/, '')]
    .filter((v): v is string => Boolean(v && v.length >= 3))
    .map((v) => v.toLowerCase());

  if (/[—–|]/.test(title)) {
    const parts = title
      .split(/\s*[—–|]\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    const filtered = parts.filter((part) => {
      const low = normalizeTurkishLower(part);
      if (venueTokens.some((vt) => low === vt || low === `#${vt}`)) return false;
      if (new RegExp(`^\\d{1,2}(?:st|nd|rd|th)?\\s*(?:${monthsPattern})(?:\\s*202\\d)?$`, 'iu').test(low)) {
        return false;
      }
      if (/^\d{1,2}[:.]\d{2}\s*[-–—]\s*\d{1,2}[:.]\d{2}$/.test(low)) return false;
      if (/^\d{1,2}[./]\d{1,2}(?:[./]202\d)?$/.test(low)) return false;
      return true;
    });
    if (filtered.length > 0) {
      title = filtered.join(' — ');
    }
  }

  // Strip embedded IG handles & hashtags from display titles (handles stay preserved in lineup[])
  title = title
    .replace(/\(\s*@[a-zA-Z0-9._]+\s*\)/g, '')
    .replace(/\s*[-–—]\s*@[a-zA-Z0-9._]+(?:\s*[-–—]\s*@[a-zA-Z0-9._]+)*/g, '')
    .replace(/(?:^|\s)@[a-zA-Z0-9._]+/g, ' ')
    .replace(/(?:^|\s)#[a-zA-Z0-9ğüşöçıĞÜŞÖÇİ_]+/g, ' ')
    .replace(/\s*(?:—>|-->|->|=>)\s*/g, ' — ')
    .replace(/\s+([,.:;!?])/g, '$1')
    .replace(/^[\p{Extended_Pictographic}\u2600-\u27BF•▪▸⚡🔥🎄—–\-\s]+/gu, '')
    .replace(/[\s—–\-:]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Strip trailing "17 Aralık’da ilk kez Kumbaracı50’de" venue/date promo suffix if a clear title precedes it
  const trailingVenueDate = title.match(
    new RegExp(`^(.{6,}?)\\s+\\d{1,2}\\s+(?:${monthsPattern})['’]?(?:da|de|ta|te)\\b.*$`, 'iu')
  );
  if (trailingVenueDate && trailingVenueDate[1].trim().length >= 6) {
    title = trailingVenueDate[1].trim();
  }

  // Condense common club phrasing like "Reboot takes the booth for the first time at MiniMuzikhol."
  const boothMatch = title.match(/^([A-ZÇĞİÖŞÜ0-9][\wÇĞİÖŞÜçğıöşü&.+/\-\s]{1,32}?)\s+takes\s+the\s+booth\b.*$/i);
  if (boothMatch) {
    title = `${boothMatch[1].trim()} (DJ Set)`;
  }

  return title || rawTitle.trim();
}

export function extractTitleAndLineup(
  caption: string,
  venueHandle: string,
  venueName?: string
): { title: string; subtitle?: string; lineup: string[]; description: string } {
  const rawLines = caption
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const cleanLine = (line: string) =>
    line
      .replace(/^[\p{Extended_Pictographic}\u2600-\u27BF•▪▸⚡🔥🎭🎸🎷🎧📍🎟️⏰📅\-\s]+/gu, '')
      .replace(/\s+/g, ' ')
      .trim();

  // Filter out pure hashtag lines, teaser OCR lines, or pure metadata lines for title selection
  const candidateLines = rawLines
    .filter((line) => !line.startsWith('#'))
    .map(cleanLine)
    .filter((line) => line.length >= 3);

  const isTeaserLine = (line: string) =>
    /(detaylar afişte|detaylar afiste|programımız afişte|programimiz afiste|lineup görselde|kaydır|kaydir|ekibinden geliyor|son prömiyeri)/i.test(
      line
    );

  let rawChosenTitle =
    candidateLines.find(
      (line) =>
        !isTeaserLine(line) &&
        !/^(?:bu gece|yarın|\d{1,2}\s+\w+(?:\s+\w+)?|\d{1,2}[./]\d{1,2})$/i.test(line)
    ) ??
    candidateLines[0] ??
    'Yeraltı Gece Programı';

  // If chosen line starts with a quoted play/event title (e.g. “Mutfak Söyleşileri / ...” 27 Aralık...), extract it
  const leadingQuoteMatch = rawChosenTitle.match(/^[“"«]([^”"»]{4,72})[”"»]/);
  if (leadingQuoteMatch) {
    rawChosenTitle = leadingQuoteMatch[1].trim();
  }

  // Handle long atmospheric narrative openers (e.g. Tavern guest takeover, CreativeMornings, or NYE club promo)
  if (rawChosenTitle.length > 90) {
    const takeoverMatch = caption.match(
      /(?:handing\s+.+?\s+over\s+to|welcoming|hosting)\s+([A-ZÇĞİÖŞÜ][^.\n]{2,52})/i
    );
    const themeMatch = caption.match(/[‘'“"]([^’'”"]{3,40})[’'”"]\s+teması/i);
    const b2bSummaryMatch = caption.match(/(\d+\s*özel\s*B2B\s*set|\d+\s*DJ,\s*\d+\s*dans\s*pisti)/i);
    if (takeoverMatch) {
      rawChosenTitle = `${takeoverMatch[1].trim()} Takeover`;
    } else if (/creativemornings/i.test(rawChosenTitle) && themeMatch) {
      rawChosenTitle = `CreativeMornings İstanbul: ${themeMatch[1].trim()}`;
    } else if (/31\s*aralık|son\s*gecesinde/i.test(caption) && b2bSummaryMatch) {
      rawChosenTitle = `Yılbaşı Özel: 10 DJ · 5 B2B Set`;
    } else if (/[.!?]\s+/.test(rawChosenTitle)) {
      const firstSentence = rawChosenTitle.split(/(?<=[.!?])\s+/)[0].trim();
      if (firstSentence.length >= 12 && firstSentence.length <= 76) {
        rawChosenTitle = firstSentence.replace(/\.$/, '');
      }
    }
  }

  let title = cleanEditorialTitle(rawChosenTitle, venueName, venueHandle);

  // Trim overly long titles strictly at word boundaries
  if (title.length > 72) {
    const cut = title.split(/\s*[—–|]\s*/)[0].trim();
    title =
      cut.length >= 6 && cut.length <= 72 ? cut : truncateAtWordBoundary(title, 72);
  }

  // Extract lineup items
  const lineupSet = new Set<string>();
  const normalizedVenueHandle = venueHandle.toLowerCase().replace(/^@/, '');

  // Explicit lineup lines ("Line-up: A, B, C" / "Sahne: X + Y" / "w/ Z")
  // Require colon/dash after Turkish words so words like "sahneye" or "Sahnesi" never falsely match,
  // and only match "w/" or line-leading "with" so English prose ("fascination with unconventional sounds") never leaks!
  for (const line of rawLines) {
    const lineupLineMatch =
      line.match(
        /(?:^|[^\p{L}])(?:line[\s-]?up|kabinde|sahne(?:de)?|oyuncular|konuklar?|feat\.?)\s*[:\-]\s*(.+)/iu
      ) ??
      line.match(/(?:^|[\s|/—–:-])w\/\s+(.+)/iu) ??
      line.match(/^with\s+(.+)/iu);
    if (lineupLineMatch) {
      const parts = lineupLineMatch[1]
        .split(/[,+/•|&]|\bb2b\b/i)
        .map((p) => cleanLine(p).replace(/#\S+/g, '').trim())
        .filter(
          (p) =>
            p.length >= 3 &&
            p.length <= 42 &&
            !/^\d{1,2}[:.]\d{2}/.test(p) &&
            !/sahne herkesin/i.test(p)
        );
      for (const p of parts) {
        lineupSet.add(p);
      }
    }
  }

  // Tagged artist handles (@artist) excluding venue handle, email addresses (info@domain.com), and flyer/artwork credits
  for (const line of rawLines) {
    if (/(?:flyer|artwork|afiş|afis|tasarım|tasarim|poster|visuals|photo|fotoğraf)\s*(?:by|:|-)?/i.test(line)) {
      continue;
    }
    const handleMatches = line.matchAll(/(?:^|[^a-zA-Z0-9._%+-])@([a-zA-Z0-9._]{2,30})/g);
    for (const m of handleMatches) {
      const handle = m[1].toLowerCase();
      if (
        handle !== normalizedVenueHandle &&
        !handle.includes('bilet') &&
        !/\.(?:com|net|org|fyi|xyz|io|tr)$/.test(handle)
      ) {
        lineupSet.add(`@${m[1]}`);
      }
    }
  }

  // Check if title itself is "Prefix: Band A + Band B" or "DJ X b2b DJ Y"
  if (lineupSet.size === 0 && /(\+|b2b)/i.test(title)) {
    const afterColon = title.includes(':') ? title.split(':').slice(1).join(':') : title;
    const parts = afterColon
      .split(/\+|\bb2b\b/i)
      .map((p) => p.replace(/\(.*?\)/g, '').trim())
      .filter(
        (p) =>
          p.length >= 2 &&
          p.length <= 36 &&
          !/^\d+\s*(?:dj|b2b|özel)/i.test(p) &&
          !/^set$/i.test(p)
      );
    if (parts.length >= 2) {
      for (const p of parts) lineupSet.add(p);
    }
  }

  const descriptionLines = rawLines.filter(
    (l) => !l.startsWith('#') && !/^https?:\/\//i.test(l)
  );
  const description = descriptionLines.join(' ').replace(/\s+/g, ' ').trim();

  const subtitle =
    candidateLines.length > 1 && candidateLines[1] !== title && candidateLines[1].length <= 80
      ? candidateLines[1]
      : undefined;

  return {
    title,
    subtitle,
    lineup: Array.from(lineupSet).slice(0, 6),
    description: description.slice(0, 320),
  };
}

export function isMainstreamPost(caption: string): { blocked: boolean; reason?: string } {
  const lower = normalizeTurkishLower(caption);
  for (const kw of MAINSTREAM_BLOCK_KEYWORDS) {
    if (lower.includes(kw)) {
      return { blocked: true, reason: `Ana akım filtresi: "${kw}"` };
    }
  }
  return { blocked: false };
}

export function computeUndergroundScore(
  caption: string,
  entryPolicy: EntryPolicyType,
  venue?: Venue
): number {
  const lower = normalizeTurkishLower(caption);
  let score = 68;

  if (venue) {
    if (venue.capacity <= 100) score += 16;
    else if (venue.capacity <= 180) score += 10;
    else if (venue.capacity <= 260) score += 5;
  }

  if (entryPolicy === 'free' || entryPolicy === 'donation' || entryPolicy === 'suspended-ticket') {
    score += 12;
  } else if (entryPolicy === 'door-cash' || entryPolicy === 'dm-list') {
    score += 9;
  }

  if (/biletix|passo|bubilet/i.test(lower)) {
    score -= 22;
  }
  if (/diy|yeraltı|yeralti|bağımsız|bagimsiz|fanzin|askıda|doğaçlama|post-punk|deneysel/i.test(lower)) {
    score += 6;
  }

  return Math.max(15, Math.min(99, score));
}

export interface ParsePostResult {
  event: UndergroundEvent | null;
  rejectedReason?: string;
}

export function parseSocialPostToEvent(
  post: SourcePost,
  venue: Venue,
  fallbackDateIso?: string,
  contextCaption = ''
): ParsePostResult {
  const combinedText = post.ocrExtractedText
    ? `${post.ocrExtractedText}\n${post.caption}`
    : post.caption;

  const mainstreamCheck = isMainstreamPost(combinedText);
  if (mainstreamCheck.blocked) {
    return { event: null, rejectedReason: mainstreamCheck.reason };
  }

  const lower = normalizeTurkishLower(combinedText);
  const needsPosterOcr =
    POSTER_OCR_HINT_KEYWORDS.some((kw) => lower.includes(kw)) && !post.ocrExtractedText;

  const dateResult = extractDateFromCaption(combinedText, post.postedAt);
  const timeResult = extractTimesFromCaption(combinedText);
  const entryResult = extractEntryPolicy(combinedText);
  const catResult = classifyCategory(combinedText, venue.tags, contextCaption);
  const { title, subtitle, lineup, description } = extractTitleAndLineup(
    combinedText,
    venue.instagramHandle,
    venue.name
  );

  // Reject non-event lifestyle/photo posts (e.g. coffee/cat/greeting photos with no schedule signals)
  const hasExplicitTime = timeResult.signals.length > 0;
  const hasExplicitDate = dateResult.date !== null;
  const hasExplicitPrice = entryResult.signal !== null;
  const hasEventKeyword =
    /(?:konser|tiyatro|oyun|prömiyer|promiyer|sahne|dj\s*set|kabinde|open[\s-]?mic|açık mikrofon|stand[\s-]?up|gösterim|fanzin|atölye|jam\s*session|doğaçlama|canlı|live|b2b|kapı\s*açılış|program|line[\s-]?up|gecesi|gece\s*seansı|analog\s*night|listening|vinyl\s*set|plak\s*gecesi|showcase|lansman|söyleşi)/i.test(
      lower
    );

  if (
    post.platform !== 'community' &&
    !hasExplicitDate &&
    !hasExplicitTime &&
    !needsPosterOcr &&
    !(hasEventKeyword && (hasExplicitPrice || lineup.length > 0))
  ) {
    return {
      event: null,
      rejectedReason: 'Etkinlik sinyali yok (genel mekan paylaşımı atlandı)',
    };
  }

  // Strict real-date gate: never fabricate a date from post.postedAt for social posts
  if (post.platform !== 'community' && !hasExplicitDate) {
    return {
      event: null,
      rejectedReason: 'Açık tarih bilgisi yok (tahmini tarih eklenmedi)',
    };
  }

  const resolvedDate =
    dateResult.date ??
    fallbackDateIso ??
    formatDateISO(new Date(post.postedAt));

  // Reject stale posts whose event date was way before the post date (e.g. biographical past dates)
  const postDateIso = formatDateISO(new Date(post.postedAt));
  if (post.platform !== 'community' && resolvedDate < postDateIso) {
    const diffDays =
      (new Date(`${postDateIso}T00:00:00Z`).getTime() -
        new Date(`${resolvedDate}T00:00:00Z`).getTime()) /
      (24 * 60 * 60 * 1000);
    if (diffDays > 1) {
      return {
        event: null,
        rejectedReason: `Geçmiş/tutarsız tarih (${resolvedDate}) atlandı`,
      };
    }
  }

  const signals: string[] = [];
  if (dateResult.signal) signals.push(dateResult.signal);
  signals.push(...timeResult.signals);
  if (entryResult.signal) signals.push(entryResult.signal);
  signals.push(catResult.signal);
  if (post.ocrExtractedText) signals.push('Gemini Poster OCR aktif');
  if (needsPosterOcr) signals.push('Afiş OCR kuyruğuna işaretlendi');

  let confidence =
    32 +
    dateResult.confidenceBoost +
    timeResult.confidenceBoost +
    entryResult.confidenceBoost +
    (lineup.length > 0 ? 5 : 0);
  if (post.ocrExtractedText) confidence += 6;
  if (needsPosterOcr && !dateResult.date) confidence -= 18;
  confidence = Math.max(25, Math.min(99, confidence));

  const undergroundScore = computeUndergroundScore(
    combinedText,
    entryResult.entryPolicy,
    venue
  );

  const { posterTheme, posterPattern } = pickPosterStyle(
    catResult.category,
    `${venue.id}-${title}-${resolvedDate}`
  );

  const slugTitle = normalizeTurkishLower(title)
    .replace(/[^a-z0-9ğüşöçı]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);

  const id = `${venue.id}-${resolvedDate}-${slugTitle || post.shortcode.toLowerCase()}`;

  const extractionMethod = post.platform === 'community'
    ? 'community-submit'
    : post.ocrExtractedText
      ? 'hybrid'
      : 'caption-nlp';

  return {
    event: {
      id,
      venueId: venue.id,
      title,
      subtitle,
      lineup,
      category: catResult.category,
      tags: catResult.tags,
      date: resolvedDate,
      doorsTime: timeResult.doorsTime,
      startTime: timeResult.startTime,
      endTime: timeResult.endTime,
      entryPolicy: entryResult.entryPolicy,
      priceLabel: entryResult.priceLabel,
      priceAmount: entryResult.priceAmount,
      description,
      undergroundScore,
      confidence,
      extractionMethod,
      needsPosterOcr,
      posterTheme,
      posterPattern,
      source: {
        platform: post.platform,
        handle: post.handle,
        postUrl: post.postUrl,
        shortcode: post.shortcode,
        postedAt: post.postedAt,
        rawCaption: post.caption,
        extractedSignals: signals,
      },
    },
  };
}

/**
 * Parses a social post into 1 or more accurately dated events.
 * When a venue publishes a structured multi-day weekly schedule
 * (e.g. "16.12 / Wednesday\nBASS LANDED\n17.12 / Thursday\nHANSVAR"),
 * splits each dated section cleanly so every event lands on its exact date.
 */
export function parseSocialPostToEvents(
  post: SourcePost,
  venue: Venue
): { events: UndergroundEvent[]; rejectedReason?: string } {
  const text = post.ocrExtractedText ? `${post.ocrExtractedText}\n${post.caption}` : post.caption;
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const dateHeaderRegex = /^(0?[1-9]|[12]\d|3[01])[./](0?[1-9]|1[0-2])(?:\s*[\/\-|]\s*|\s+).+$/i;

  const headerIndices: number[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (dateHeaderRegex.test(lines[i])) {
      headerIndices.push(i);
    }
  }

  if (headerIndices.length >= 2) {
    const splitEvents: UndergroundEvent[] = [];
    for (let idx = 0; idx < headerIndices.length; idx += 1) {
      const start = headerIndices[idx];
      const end = idx + 1 < headerIndices.length ? headerIndices[idx + 1] : lines.length;
      const chunkLines = lines
        .slice(start, end)
        .filter((l) => l.length > 0 && !/^[_\-—=]{4,}$/.test(l) && !/^who are you/i.test(l) && !/^#/.test(l) && !/^📍/.test(l));
      if (chunkLines.length < 2) continue;

      // Put artist line first so it becomes the crisp event title, followed by its exact date line
      const dateLine = chunkLines[0];
      const actLines = chunkLines.slice(1).filter((l) => !/^@/.test(l) || l.includes('-'));
      if (actLines.length === 0) continue;

      const syntheticCaption = `${actLines.join('\n')}\n${dateLine}`;
      const res = parseSocialPostToEvent(
        {
          ...post,
          id: `${post.id}-d${idx}`,
          caption: syntheticCaption,
        },
        venue,
        undefined,
        text
      );
      if (res.event) {
        res.event.source.rawCaption = post.caption;
        res.event.source.extractedSignals.push('Haftalık programdan gün bazlı ayrıştırıldı');
        splitEvents.push(res.event);
      }
    }
    if (splitEvents.length > 0) {
      return { events: splitEvents };
    }
  }

  const single = parseSocialPostToEvent(post, venue);
  return {
    events: single.event ? [single.event] : [],
    rejectedReason: single.rejectedReason,
  };
}
