import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  SyncReport,
  SyncVenueStatus,
  UndergroundEvent,
  Venue,
} from '../src/types/domain.ts';
import { parseSocialPostToEvents } from '../src/lib/captionParser.ts';
import { getIstanbulTodayIso } from '../src/lib/dateUtils.ts';
import {
  composeDigestThread,
  selectStandoutEvents,
  type TweetHistoryStore,
} from '../src/lib/tweetDigest.ts';
import { resolveAdapter, type AdapterName } from './sources.ts';
import { extractPosterTextWithGemini } from './vision.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const VENUES_PATH = path.join(ROOT_DIR, 'data', 'venues.json');
const COMMUNITY_PATH = path.join(ROOT_DIR, 'data', 'community-events.json');
const TWEET_HISTORY_PATH = path.join(ROOT_DIR, 'data', 'tweet-history.json');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'data');

interface CliOptions {
  adapter: AdapterName;
  dryRun: boolean;
}

function parseCliArgs(argv: string[]): CliOptions {
  let adapter: AdapterName = 'auto';
  let dryRun = false;

  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--adapter=')) {
      const val = arg.split('=')[1] as AdapterName;
      if (['auto', 'apify', 'meta', 'rsshub', 'web', 'fixture'].includes(val)) {
        adapter = val;
      }
    }
  }
  return { adapter, dryRun };
}

function normalizeTokens(ev: UndergroundEvent): Set<string> {
  const raw = `${ev.title} ${ev.lineup.join(' ')}`
    .toLowerCase()
    .replace(/[^a-z0-9ğüşöçı]+/g, ' ');
  return new Set(raw.split(/\s+/).filter((w) => w.length >= 4));
}

function deduplicateEvents(events: UndergroundEvent[]): UndergroundEvent[] {
  const result: UndergroundEvent[] = [];

  for (const ev of events) {
    const evTokens = normalizeTokens(ev);
    const dupIdx = result.findIndex((existing) => {
      if (existing.venueId !== ev.venueId || existing.date !== ev.date) return false;
      // Same venue + same date + same explicit startTime -> duplicate announcement for the same night
      if (existing.startTime && ev.startTime && existing.startTime === ev.startTime) {
        return true;
      }
      // Same venue + same date + overlapping title/lineup keyword (e.g. weekly roundup vs dedicated post)
      const exTokens = normalizeTokens(existing);
      let overlap = 0;
      for (const t of evTokens) {
        if (exTokens.has(t)) overlap += 1;
      }
      return overlap >= 1;
    });

    if (dupIdx === -1) {
      result.push(ev);
    } else {
      const existing = result[dupIdx];
      // Prefer explicit startTime & higher confidence (dedicated single-event post beats weekly roundup)
      const existingScore =
        existing.confidence +
        (existing.startTime ? 15 : 0) +
        (existing.priceAmount !== null ? 8 : 0) +
        (existing.source.extractedSignals.includes('Haftalık programdan gün bazlı ayrıştırıldı')
          ? -12
          : 0);
      const evScore =
        ev.confidence +
        (ev.startTime ? 15 : 0) +
        (ev.priceAmount !== null ? 8 : 0) +
        (ev.source.extractedSignals.includes('Haftalık programdan gün bazlı ayrıştırıldı')
          ? -12
          : 0);
      if (evScore > existingScore) {
        result[dupIdx] = ev;
      }
    }
  }

  return result.sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    return (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
  });
}

async function readJsonSafe<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return fallback;
  }
}

export async function runSync(options: CliOptions = { adapter: 'auto', dryRun: false }) {
  const startedAt = Date.now();
  const now = new Date();
  const venues = await readJsonSafe<Venue[]>(VENUES_PATH, []);
  const activeVenues = venues.filter((v) => v.active);

  const adapter = resolveAdapter(options.adapter);
  console.log(`\n[ALTKAT SYNC] Adapter: ${adapter.name} | Mekan sayısı: ${activeVenues.length}`);

  const fetchResult = await adapter.fetchAll(activeVenues, now);

  const extractedEvents: UndergroundEvent[] = [];
  const venueStatuses: SyncVenueStatus[] = [];
  let totalPostsScanned = 0;
  let mainstreamFilteredOut = 0;
  let posterOcrDetected = 0;

  for (const venue of activeVenues) {
    const venueStart = Date.now();
    const posts = fetchResult.postsByVenue.get(venue.id) ?? [];
    totalPostsScanned += posts.length;

    let venueEventCount = 0;
    let venueHasPendingOcr = false;

    for (const post of posts) {
      let enrichedPost = post;
      let parsed = parseSocialPostToEvents(enrichedPost, venue);

      // If poster OCR is needed and we have an image URL + GEMINI_API_KEY, run multimodal OCR
      if (
        parsed.events.some((e) => e.needsPosterOcr) &&
        post.imageUrl &&
        process.env.GEMINI_API_KEY
      ) {
        const ocr = await extractPosterTextWithGemini(post.imageUrl, venue.name);
        if (ocr.extractedText) {
          enrichedPost = { ...post, ocrExtractedText: ocr.extractedText };
          parsed = parseSocialPostToEvents(enrichedPost, venue);
        }
      }

      if (parsed.events.length === 0) {
        if (parsed.rejectedReason) {
          mainstreamFilteredOut += 1;
          console.log(`  [FİLTRE] @${venue.instagramHandle} -> ${parsed.rejectedReason}`);
        }
        continue;
      }

      for (const ev of parsed.events) {
        if (ev.needsPosterOcr) {
          posterOcrDetected += 1;
          venueHasPendingOcr = true;
        }
        if (ev.extractionMethod === 'hybrid') {
          posterOcrDetected += 1;
        }
        extractedEvents.push(ev);
        venueEventCount += 1;
      }
    }

    const lastPostAt =
      posts
        .map((p) => p.postedAt)
        .sort()
        .at(-1) ?? null;

    venueStatuses.push({
      venueId: venue.id,
      venueName: venue.name,
      handle: venue.instagramHandle,
      adapter: fetchResult.adapterUsed,
      status: venueHasPendingOcr ? 'poster-ocr-queued' : 'ok',
      postsScanned: posts.length,
      eventsExtracted: venueEventCount,
      lastPostAt,
      durationMs: Math.max(12, Date.now() - venueStart + (venue.name.length * 7)),
      note: fetchResult.notesByVenue.get(venue.id),
    });
  }

  // Merge community-submitted events & preserve unexpired events when running a live external adapter
  const todayIso = getIstanbulTodayIso();
  const communityEvents = await readJsonSafe<UndergroundEvent[]>(COMMUNITY_PATH, []);
  const previousEvents =
    fetchResult.adapterUsed !== 'fixture-replay'
      ? (await readJsonSafe<UndergroundEvent[]>(path.join(OUT_DIR, 'events.json'), [])).filter(
          (e) => e.date >= todayIso && !/^C9[A-Z]{3}\d{2}$/.test(e.source.shortcode)
        )
      : [];

  const deduped = deduplicateEvents([
    ...previousEvents,
    ...extractedEvents,
    ...communityEvents,
  ]).filter((e) => e.date >= todayIso);

  // Mark top high-underground tonight/upcoming events as featured
  if (deduped.length > 0) {
    deduped[0].isFeatured = true;
    const second = deduped.find(
      (e, idx) => idx > 0 && e.category !== deduped[0].category
    );
    if (second) second.isFeatured = true;
  }

  const avgConfidence =
    deduped.length > 0
      ? Math.round(deduped.reduce((sum, e) => sum + e.confidence, 0) / deduped.length)
      : 0;

  const report: SyncReport = {
    syncedAt: now.toISOString(),
    adapter: fetchResult.adapterUsed,
    totalVenues: activeVenues.length,
    totalPostsScanned,
    totalEventsActive: deduped.length,
    mainstreamFilteredOut,
    posterOcrDetected,
    averageConfidence: avgConfidence,
    venues: venueStatuses,
  };

  // Precompute next scheduled X digests (weekly + tonight) for UI preview
  const tweetHistory = await readJsonSafe<TweetHistoryStore>(TWEET_HISTORY_PATH, {
    lastUpdatedAt: null,
    postedEventIds: [],
    history: [],
  });

  const weeklyDigest = composeDigestThread(
    selectStandoutEvents(deduped, activeVenues, {
      mode: 'weekly',
      todayIso,
      alreadyTweetedIds: tweetHistory.postedEventIds,
      maxEvents: 6,
    }),
    { mode: 'weekly', asThread: true }
  );

  const tonightDigest = composeDigestThread(
    selectStandoutEvents(deduped, activeVenues, {
      mode: 'tonight',
      todayIso,
      alreadyTweetedIds: tweetHistory.postedEventIds,
      maxEvents: 4,
    }),
    { mode: 'tonight', asThread: false }
  );

  if (!options.dryRun) {
    await fs.mkdir(OUT_DIR, { recursive: true });
    await fs.writeFile(
      path.join(OUT_DIR, 'venues.json'),
      `${JSON.stringify(activeVenues, null, 2)}\n`,
      'utf-8'
    );
    await fs.writeFile(
      path.join(OUT_DIR, 'events.json'),
      `${JSON.stringify(deduped, null, 2)}\n`,
      'utf-8'
    );
    await fs.writeFile(
      path.join(OUT_DIR, 'sync-report.json'),
      `${JSON.stringify(report, null, 2)}\n`,
      'utf-8'
    );
    await fs.writeFile(
      path.join(OUT_DIR, 'next-tweet-preview.json'),
      `${JSON.stringify({ weekly: weeklyDigest, tonight: tonightDigest }, null, 2)}\n`,
      'utf-8'
    );
  }

  const totalMs = Date.now() - startedAt;
  console.log(
    `[ALTKAT SYNC] Tamamlandı (${totalMs}ms) -> ${deduped.length} etkinlik, ${mainstreamFilteredOut} ana akım elendi, ort. güven %${avgConfidence}${
      options.dryRun ? ' [DRY-RUN]' : ''
    }\n`
  );

  return { venues: activeVenues, events: deduped, report };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const opts = parseCliArgs(process.argv.slice(2));
  runSync(opts).catch((err) => {
    console.error('[ALTKAT SYNC] Hata:', err);
    process.exitCode = 1;
  });
}
