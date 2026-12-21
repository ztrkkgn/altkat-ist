import type {
  EventCategory,
  UndergroundEvent,
  Venue,
} from '../types/domain.ts';
import { diffDaysIso, formatShortPosterDate } from './dateUtils.ts';

export type DigestMode = 'weekly' | 'tonight' | 'editorial';

export interface TweetHistoryEntry {
  tweetId: string;
  postedAt: string;
  mode: DigestMode;
  eventIds: string[];
  textPreview: string;
}

export interface TweetHistoryStore {
  lastUpdatedAt: string | null;
  postedEventIds: string[];
  history: TweetHistoryEntry[];
}

export interface ComposedTweet {
  index: number;
  role: 'lead' | 'anadolu' | 'avrupa' | 'single';
  text: string;
  weightedLength: number;
  eventIds: string[];
}

export interface DigestPreview {
  generatedAt: string;
  mode: DigestMode;
  siteUrl: string;
  selectedEvents: Array<{
    eventId: string;
    title: string;
    venueName: string;
    neighborhood: string;
    side: 'anadolu' | 'avrupa';
    date: string;
    startTime: string;
    priceLabel: string;
    score: number;
  }>;
  tweets: ComposedTweet[];
}

const URL_REGEX = /https?:\/\/\S+/gi;
const X_URL_WEIGHT = 23;
export const X_MAX_WEIGHTED_CHARS = 280;

const GRAPHEME_SEGMENTER = new Intl.Segmenter('en', { granularity: 'grapheme' });
const EMOJI_GRAPHEME_REGEX = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u;

/**
 * X (twitter-text v3) single-weight Unicode code point ranges.
 * Every code point outside these ranges (including BMP symbols/emojis such as
 * ⚡ U+26A1, ▪ U+25AA, … U+2026, ₺ U+20BA, and CJK) counts as weight 2.
 */
function isXSingleWeightCodePoint(cp: number): boolean {
  return (
    (cp >= 0x0000 && cp <= 0x10ff) ||
    (cp >= 0x2000 && cp <= 0x200d) ||
    (cp >= 0x2010 && cp <= 0x201f) ||
    (cp >= 0x2032 && cp <= 0x2037)
  );
}

/**
 * Computes X (Twitter) v3 weighted character count:
 * - Every http(s) URL counts as 23 characters via t.co shortening
 * - Text is normalized with NFC before counting
 * - Every emoji / ZWJ emoji grapheme counts as 2 characters
 * - Code points outside X v3 single-weight ranges count as 2 characters
 */
export function computeXWeightedLength(text: string): number {
  let len = 0;
  let lastIndex = 0;

  for (const match of text.matchAll(URL_REGEX)) {
    const start = match.index ?? 0;
    const before = text.slice(lastIndex, start);
    len += countNonUrlWeight(before);
    len += X_URL_WEIGHT;
    lastIndex = start + match[0].length;
  }

  len += countNonUrlWeight(text.slice(lastIndex));
  return len;
}

function countNonUrlWeight(segment: string): number {
  const normalized = segment.normalize('NFC');
  let count = 0;

  for (const { segment: grapheme } of GRAPHEME_SEGMENTER.segment(normalized)) {
    if (EMOJI_GRAPHEME_REGEX.test(grapheme)) {
      count += 2;
      continue;
    }
    for (const ch of grapheme) {
      const cp = ch.codePointAt(0) ?? 0;
      count += isXSingleWeightCodePoint(cp) ? 1 : 2;
    }
  }

  return count;
}

function truncateTitle(title: string, maxLen: number): string {
  const clean = title.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const trimmed = lastSpace >= Math.floor(maxLen * 0.55) ? slice.slice(0, lastSpace) : slice;
  return `${trimmed.replace(/[\s,;:\-–—/(]+$/, '').trim()}…`;
}

/**
 * Strips IG handles, hashtags, redundant venue names, dates, and messy separators
 * so automated X posts read like crisp curated listings and never tag random X accounts.
 */
export function cleanTitleForTweet(
  rawTitle: string,
  venueName: string,
  maxLen: number
): string {
  let clean = rawTitle
    .replace(/\(\s*@[a-zA-Z0-9._]+\s*\)/g, '')
    .replace(/\s*[-–—]\s*@[a-zA-Z0-9._]+(?:\s*[-–—]\s*@[a-zA-Z0-9._]+)*/g, '')
    .replace(/(?:^|\s)@[a-zA-Z0-9._]+/g, ' ')
    .replace(/(?:^|\s)#[a-zA-Z0-9ğüşöçıĞÜŞÖÇİ_]+/g, ' ')
    .replace(/^(?:bugün|bugun|bu\s+gece|yarın|yarin|\d{1,2}\.\d{1,2}(?:\.202\d)?|\d{1,2}\.(?:pzt|sal|çar|per|cum|cmt|paz|pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar))\s+/iu, '')
    .replace(/^\d{1,2}:\d{2}(?:\s*[-–—·|]\s*|\s+)/, '')
    .replace(/(?:—>|-->|->|=>)/g, ' ')
    .replace(/^[•▪▸⚡🔥🎄—–\-\s]+/gu, '')
    .replace(/[\s—–\-:]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Strip redundant venue name (e.g. "at MiniMuzikhol", "— NOH EXTENDED —")
  const escapedVenue = venueName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  clean = clean
    .replace(new RegExp(`\\b(?:at|@)\\s+${escapedVenue}\\b\\.?`, 'gi'), '')
    .replace(new RegExp(`^${escapedVenue}\\s*[—–\\-|:]\\s*`, 'i'), '')
    .replace(/\s*[—–\-]\s*\d{1,2}(?:st|nd|rd|th)?\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\w*/gi, '')
    .replace(/\s*[—–\-]\s*\d{1,2}[:.]\d{2}\s*[-–—]\s*\d{1,2}[:.]\d{2}/g, '')
    .replace(/[\s—–\-.,:]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return truncateTitle(clean || rawTitle, maxLen);
}

export interface RankedEvent {
  event: UndergroundEvent;
  venue: Venue;
  rankScore: number;
}

/**
 * Selects the most notable underground events for the upcoming window,
 * balancing disciplines (music, theater, electronic, jazz, open-mic, zine)
 * and both sides of Istanbul (Kadıköy/Anadolu & Beyoğlu/Avrupa),
 * while avoiding recently tweeted events.
 */
export function selectStandoutEvents(
  events: UndergroundEvent[],
  venues: Venue[],
  options: {
    mode: DigestMode;
    todayIso: string;
    alreadyTweetedIds?: string[];
    maxEvents?: number;
  }
): RankedEvent[] {
  const venueMap = new Map(venues.map((v) => [v.id, v]));
  const tweetedSet = new Set(options.alreadyTweetedIds ?? []);
  const maxEvents = options.maxEvents ?? (options.mode === 'tonight' ? 4 : 6);

  const windowMaxDays = options.mode === 'tonight' ? 0 : 7;

  // Filter upcoming window
  let candidates = events
    .map((ev) => ({ ev, venue: venueMap.get(ev.venueId) }))
    .filter((item): item is { ev: UndergroundEvent; venue: Venue } => {
      if (!item.venue) return false;
      const diff = diffDaysIso(options.todayIso, item.ev.date);
      return diff >= 0 && diff <= windowMaxDays;
    });

  // Fallback for tonight mode if there are 0 events today: widen to next 2 days
  if (candidates.length === 0 && options.mode === 'tonight') {
    candidates = events
      .map((ev) => ({ ev, venue: venueMap.get(ev.venueId) }))
      .filter((item): item is { ev: UndergroundEvent; venue: Venue } => {
        if (!item.venue) return false;
        const diff = diffDaysIso(options.todayIso, item.ev.date);
        return diff >= 0 && diff <= 2;
      });
  }

  // Score each candidate for underground editorial appeal
  const scored: RankedEvent[] = candidates.map(({ ev, venue }) => {
    let score = ev.undergroundScore * 0.55 + ev.confidence * 0.25;

    if (ev.isFeatured) score += 8;
    if (
      ev.entryPolicy === 'free' ||
      ev.entryPolicy === 'suspended-ticket' ||
      ev.entryPolicy === 'donation'
    ) {
      score += 7;
    }
    if (venue.capacity <= 120) score += 5;
    if (ev.lineup.length >= 2) score += 4;
    if (tweetedSet.has(ev.id)) score -= 45; // strongly prefer fresh gigs

    return { event: ev, venue, rankScore: Math.round(score * 10) / 10 };
  });

  scored.sort((a, b) => b.rankScore - a.rankScore);

  // Greedy diversity picker: cap per venue = 1, reward unseen categories & balanced sides
  const picked: RankedEvent[] = [];
  const usedVenues = new Set<string>();
  const usedCategories = new Set<EventCategory>();
  let anadoluCount = 0;
  let avrupaCount = 0;

  const pool = [...scored];

  while (picked.length < maxEvents && pool.length > 0) {
    let bestIdx = 0;
    let bestAdjusted = -Infinity;

    for (let i = 0; i < pool.length; i += 1) {
      const item = pool[i];
      let adj = item.rankScore;
      if (usedVenues.has(item.venue.id)) adj -= 28;
      if (!usedCategories.has(item.event.category)) adj += 11;
      if (item.venue.side === 'anadolu' && anadoluCount > avrupaCount + 1) adj -= 9;
      if (item.venue.side === 'avrupa' && avrupaCount > anadoluCount + 1) adj -= 9;

      if (adj > bestAdjusted) {
        bestAdjusted = adj;
        bestIdx = i;
      }
    }

    const [chosen] = pool.splice(bestIdx, 1);
    picked.push(chosen);
    usedVenues.add(chosen.venue.id);
    usedCategories.add(chosen.event.category);
    if (chosen.venue.side === 'anadolu') anadoluCount += 1;
    else avrupaCount += 1;
  }

  return picked.sort((a, b) => {
    const d = a.event.date.localeCompare(b.event.date);
    return d !== 0
      ? d
      : (a.event.startTime || '99:99').localeCompare(b.event.startTime || '99:99');
  });
}

function formatCompactEventLine(
  item: RankedEvent,
  includeDate: boolean,
  tagVenueXHandles = false,
  maxTitleLen = 34
): string {
  const { event, venue } = item;
  const d = formatShortPosterDate(event.date);
  const when = includeDate
    ? event.startTime
      ? `${d.dayNum} ${d.monthShort} ${event.startTime}`
      : `${d.dayNum} ${d.monthShort}`
    : event.startTime || `${d.dayNum} ${d.monthShort}`;
  const title = cleanTitleForTweet(event.title, venue.name, maxTitleLen);
  const venueLabel =
    tagVenueXHandles && venue.xHandle ? `@${venue.xHandle}` : venue.name;
  const price = event.priceLabel
    .replace('KAPIDA ', '')
    .replace('GİŞE ', '')
    .replace('DM LİSTE / ', 'DM ')
    .replace('ÖNCESİ ÜCRETSİZ', 'öncesi ücr.');
  return price && price !== 'GİRİŞ'
    ? `▪ ${when} · ${title} @ ${venueLabel} (${price})`
    : `▪ ${when} · ${title} @ ${venueLabel}`;
}

function fitLinesWithinLimit(
  header: string,
  items: RankedEvent[],
  footer: string,
  includeDate: boolean,
  tagVenueXHandles = false,
  allowedXHandles: Set<string> = new Set()
): { text: string; usedIds: string[] } {
  const keptLines: string[] = [];
  const usedIds: string[] = [];

  for (const item of items) {
    let fittedLine: string | null = null;
    for (const maxTitleLen of [34, 24]) {
      const line = formatCompactEventLine(item, includeDate, tagVenueXHandles, maxTitleLen);
      const candidate = sanitizeTweetCopy(
        [header, ...keptLines, line, footer].filter(Boolean).join('\n'),
        allowedXHandles
      );
      if (computeXWeightedLength(candidate) <= X_MAX_WEIGHTED_CHARS) {
        fittedLine = line;
        break;
      }
    }
    if (fittedLine) {
      keptLines.push(fittedLine);
      usedIds.push(item.event.id);
    }
  }

  // Fallback with shorter title if even first line was tight
  if (keptLines.length === 0 && items.length > 0) {
    const first = items[0];
    const venueLabel =
      tagVenueXHandles && first.venue.xHandle ? `@${first.venue.xHandle}` : first.venue.name;
    const shortLine = `▪ ${first.event.startTime || formatShortPosterDate(first.event.date).dayNum} · ${cleanTitleForTweet(first.event.title, first.venue.name, 22)} @ ${venueLabel}`;
    const candidate = sanitizeTweetCopy(
      [header, shortLine, footer].filter(Boolean).join('\n'),
      allowedXHandles
    );
    if (computeXWeightedLength(candidate) <= X_MAX_WEIGHTED_CHARS) {
      keptLines.push(shortLine);
      usedIds.push(first.event.id);
    }
  }

  const text = sanitizeTweetCopy(
    [header, ...keptLines, footer].filter(Boolean).join('\n'),
    allowedXHandles
  );
  return { text, usedIds };
}

const CATEGORY_LOWER_TR: Record<EventCategory, string> = {
  'canli-muzik': 'canlı müzik',
  'bagimsiz-tiyatro': 'bağımsız tiyatro',
  'elektronik-dj': 'elektronik',
  'caz-dogaclama': 'caz & doğaçlama',
  'open-mic': 'open-mic',
  'fanzin-gosterim': 'fanzin & film',
};

function sanitizeTweetCopy(text: string, allowedXHandles: Set<string> = new Set()): string {
  const withoutUnverifiedHandles = text.replace(
    /(^|[\s(])@([a-zA-Z0-9._]{2,30})/g,
    (match, prefix: string, handle: string) =>
      allowedXHandles.has(handle.toLowerCase()) ? match : prefix
  );
  return withoutUnverifiedHandles
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\b[a-z0-9-]+\.(?:xyz|com|io|org|net|co|tr)\b(?:\/\S*)?/gi, '')
    .replace(/\bbiletix(?:'te|'ten|'e|'i)?\b/gi, 'ana akım bilet siteleri')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Composes an X-ready post or thread strictly respecting the 280-char limit.
 * Strictly URL-free and bare-domain-free so X Pay-Per-Use stays at $0.015/post
 * (avoiding the $0.200 Link Tax) and never mentions mainstream ticketing brands
 * or leaks unverified Instagram @handles.
 */
export function composeDigestThread(
  ranked: RankedEvent[],
  options: {
    mode: DigestMode;
    siteUrl?: string;
    asThread?: boolean;
    tagVenueXHandles?: boolean;
  }
): DigestPreview {
  const siteUrl = options.siteUrl ?? 'https://altkatist.xyz';
  const asThread = options.asThread ?? options.mode === 'weekly';
  const tagVenueXHandles = options.tagVenueXHandles ?? false;
  const allowedXHandles = new Set<string>(['altkatist']);
  if (tagVenueXHandles) {
    for (const r of ranked) {
      if (r.venue.xHandle) {
        allowedXHandles.add(r.venue.xHandle.toLowerCase());
      }
    }
  }
  const tweets: ComposedTweet[] = [];

  if (ranked.length === 0) {
    const text = sanitizeTweetCopy(
      `ALTKAT // İST yeraltı radarı aktif. İstanbul'un bağımsız bar konserleri ve oda tiyatroları profildeki bağlantıda.`,
      allowedXHandles
    );
    tweets.push({
      index: 1,
      role: 'single',
      text,
      weightedLength: computeXWeightedLength(text),
      eventIds: [],
    });
  } else if (!asThread || ranked.length <= 3) {
    const header =
      options.mode === 'tonight'
        ? `⚡ BU GECE ALTKAT'TA NE VAR? (Ana akım dışı, kapıda nakit)\n`
        : `⚡ HAFTANIN YERALTI SEÇKİSİ // ALTKAT İST\n`;
    const footer = `\nTam takvim ve mekan haritası profildeki bağlantıda.`;
    const built = fitLinesWithinLimit(
      header,
      ranked,
      footer,
      options.mode === 'weekly',
      tagVenueXHandles,
      allowedXHandles
    );
    tweets.push({
      index: 1,
      role: 'single',
      text: built.text,
      weightedLength: computeXWeightedLength(built.text),
      eventIds: built.usedIds,
    });
  } else {
    // Multi-tweet weekly thread strictly URL-free ($0.015/post -> ~$0.045/thread)
    const anadolu = ranked.filter((r) => r.venue.side === 'anadolu');
    const avrupa = ranked.filter((r) => r.venue.side === 'avrupa');

    const topSpot = ranked[0];
    const topVenueLabel =
      tagVenueXHandles && topSpot.venue.xHandle
        ? `@${topSpot.venue.xHandle}`
        : topSpot.venue.name;
    const cats = Array.from(new Set(ranked.map((r) => CATEGORY_LOWER_TR[r.event.category])))
      .slice(0, 3)
      .join(', ');

    const buildLead = (maxTitleLen: number) =>
      sanitizeTweetCopy(
        [
          `⚡ HAFTANIN YERALTI RADARI // ALTKAT İST`,
          ``,
          `Bu hafta ${cats} ekseninde öne çıkan ${ranked.length} bağımsız sahne (kapıda nakit & askıda):`,
          ``,
          `Öne çıkan: ${cleanTitleForTweet(topSpot.event.title, topSpot.venue.name, maxTitleLen)} @ ${topVenueLabel}`,
          `Kadıköy & Beyoğlu seçkisi aşağıda 🧵👇`,
        ].join('\n'),
        allowedXHandles
      );

    let leadText = buildLead(38);
    for (const maxTitleLen of [28, 20, 14]) {
      if (computeXWeightedLength(leadText) <= X_MAX_WEIGHTED_CHARS) break;
      leadText = buildLead(maxTitleLen);
    }

    tweets.push({
      index: 1,
      role: 'lead',
      text: leadText,
      weightedLength: computeXWeightedLength(leadText),
      eventIds: [topSpot.event.id],
    });

    if (anadolu.length > 0) {
      const isFinalTweet = avrupa.length === 0;
      const built = fitLinesWithinLimit(
        `📍 ANADOLU // KADIKÖY · MODA · HASANPAŞA\n`,
        anadolu,
        isFinalTweet
          ? `\nTam program ve mekan haritası profildeki bağlantıda.`
          : `\nAvrupa yakası devamında 👇`,
        true,
        tagVenueXHandles,
        allowedXHandles
      );
      tweets.push({
        index: tweets.length + 1,
        role: 'anadolu',
        text: built.text,
        weightedLength: computeXWeightedLength(built.text),
        eventIds: built.usedIds,
      });
    }

    if (avrupa.length > 0) {
      const built = fitLinesWithinLimit(
        `📍 AVRUPA // BEYOĞLU · CİHANGİR · GALATA\n`,
        avrupa,
        `\nGece rotanı oluştur, tam takvim profildeki bağlantıda.`,
        true,
        tagVenueXHandles,
        allowedXHandles
      );
      tweets.push({
        index: tweets.length + 1,
        role: 'avrupa',
        text: built.text,
        weightedLength: computeXWeightedLength(built.text),
        eventIds: built.usedIds,
      });
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    mode: options.mode,
    siteUrl,
    selectedEvents: ranked.map((r) => ({
      eventId: r.event.id,
      title: r.event.title,
      venueName: r.venue.name,
      neighborhood: r.venue.neighborhood,
      side: r.venue.side,
      date: r.event.date,
      startTime: r.event.startTime,
      priceLabel: r.event.priceLabel,
      score: r.rankScore,
    })),
    tweets,
  };
}
