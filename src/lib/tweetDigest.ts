import type {
  EventCategory,
  UndergroundEvent,
  Venue,
} from '../types/domain.ts';
import { diffDaysIso, formatShortPosterDate } from './dateUtils.ts';

export type DigestMode = 'weekly' | 'tonight';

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

/**
 * Computes X (Twitter) weighted character count:
 * - Every http(s) URL counts as 23 characters via t.co shortening
 * - Surrogate-pair emoji count as 2 characters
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
  let count = 0;
  for (const ch of segment) {
    const code = ch.codePointAt(0) ?? 0;
    count += code > 0xffff ? 2 : 1;
  }
  return count;
}

function truncateTitle(title: string, maxLen: number): string {
  const clean = title.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trim()}…`;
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

function formatCompactEventLine(item: RankedEvent, includeDate: boolean): string {
  const { event, venue } = item;
  const d = formatShortPosterDate(event.date);
  const when = includeDate
    ? event.startTime
      ? `${d.dayNum} ${d.monthShort} ${event.startTime}`
      : `${d.dayNum} ${d.monthShort}`
    : event.startTime || `${d.dayNum} ${d.monthShort}`;
  const title = truncateTitle(event.title, 34);
  const price = event.priceLabel
    .replace('KAPIDA ', '')
    .replace('GİŞE ', '')
    .replace('DM LİSTE / ', 'DM ');
  return price && price !== 'GİRİŞ'
    ? `▪ ${when} · ${title} @ ${venue.name} (${price})`
    : `▪ ${when} · ${title} @ ${venue.name}`;
}

function fitLinesWithinLimit(
  header: string,
  items: RankedEvent[],
  footer: string,
  includeDate: boolean
): { text: string; usedIds: string[] } {
  const keptLines: string[] = [];
  const usedIds: string[] = [];

  for (const item of items) {
    const line = formatCompactEventLine(item, includeDate);
    const candidate = [header, ...keptLines, line, footer].filter(Boolean).join('\n');
    if (computeXWeightedLength(candidate) <= X_MAX_WEIGHTED_CHARS) {
      keptLines.push(line);
      usedIds.push(item.event.id);
    }
  }

  // Fallback with shorter title if even first line was tight
  if (keptLines.length === 0 && items.length > 0) {
    const first = items[0];
    const shortLine = `▪ ${first.event.startTime} · ${truncateTitle(first.event.title, 22)} @ ${first.venue.name}`;
    const candidate = [header, shortLine, footer].filter(Boolean).join('\n');
    if (computeXWeightedLength(candidate) <= X_MAX_WEIGHTED_CHARS) {
      keptLines.push(shortLine);
      usedIds.push(first.event.id);
    }
  }

  const text = [header, ...keptLines, footer].filter(Boolean).join('\n');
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

function sanitizeTweetCopy(text: string): string {
  return text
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
 * (avoiding the $0.200 Link Tax) and never mentions mainstream ticketing brands.
 */
export function composeDigestThread(
  ranked: RankedEvent[],
  options: {
    mode: DigestMode;
    siteUrl?: string;
    asThread?: boolean;
  }
): DigestPreview {
  const siteUrl = options.siteUrl ?? 'https://altkatist.xyz';
  const asThread = options.asThread ?? options.mode === 'weekly';
  const tweets: ComposedTweet[] = [];

  if (ranked.length === 0) {
    const text = sanitizeTweetCopy(
      `ALTKAT // İST yeraltı radarı aktif. İstanbul'un bağımsız bar konserleri ve oda tiyatroları profildeki bağlantıda.`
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
      options.mode === 'weekly'
    );
    const cleanText = sanitizeTweetCopy(built.text);
    tweets.push({
      index: 1,
      role: 'single',
      text: cleanText,
      weightedLength: computeXWeightedLength(cleanText),
      eventIds: built.usedIds,
    });
  } else {
    // Multi-tweet weekly thread strictly URL-free ($0.015/post -> ~$0.045/thread)
    const anadolu = ranked.filter((r) => r.venue.side === 'anadolu');
    const avrupa = ranked.filter((r) => r.venue.side === 'avrupa');

    const topSpot = ranked[0];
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
          `Öne çıkan: ${truncateTitle(topSpot.event.title, maxTitleLen)} @ ${topSpot.venue.name}`,
          `Kadıköy & Beyoğlu seçkisi aşağıda 🧵👇`,
        ].join('\n')
      );

    let leadText = buildLead(38);
    if (computeXWeightedLength(leadText) > X_MAX_WEIGHTED_CHARS) {
      leadText = buildLead(24);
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
        true
      );
      const cleanText = sanitizeTweetCopy(built.text);
      tweets.push({
        index: tweets.length + 1,
        role: 'anadolu',
        text: cleanText,
        weightedLength: computeXWeightedLength(cleanText),
        eventIds: built.usedIds,
      });
    }

    if (avrupa.length > 0) {
      const built = fitLinesWithinLimit(
        `📍 AVRUPA // BEYOĞLU · CİHANGİR · GALATA\n`,
        avrupa,
        `\nGece rotanı oluştur, tam takvim profildeki bağlantıda.`,
        true
      );
      const cleanText = sanitizeTweetCopy(built.text);
      tweets.push({
        index: tweets.length + 1,
        role: 'avrupa',
        text: cleanText,
        weightedLength: computeXWeightedLength(cleanText),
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
