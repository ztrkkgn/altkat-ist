import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { UndergroundEvent, Venue } from '../src/types/domain.ts';
import { getIstanbulTodayIso } from '../src/lib/dateUtils.ts';
import {
  composeDigestThread,
  selectStandoutEvents,
  type DigestMode,
  type TweetHistoryStore,
} from '../src/lib/tweetDigest.ts';
import { getXAuthConfigFromEnv, postThreadV2 } from './xClient.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const EVENTS_PATH = path.join(ROOT_DIR, 'public', 'data', 'events.json');
const VENUES_PATH = path.join(ROOT_DIR, 'public', 'data', 'venues.json');
const HISTORY_PATH = path.join(ROOT_DIR, 'data', 'tweet-history.json');
const PREVIEW_PATH = path.join(ROOT_DIR, 'public', 'data', 'next-tweet-preview.json');

interface CliOptions {
  mode: DigestMode;
  dryRun: boolean;
  asThread: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  let mode: DigestMode = 'weekly';
  let dryRun = false;
  let asThread: boolean | undefined;

  for (const arg of argv) {
    if (arg === '--dry-run') dryRun = true;
    else if (arg === '--single') asThread = false;
    else if (arg === '--thread') asThread = true;
    else if (arg.startsWith('--mode=')) {
      const m = arg.split('=')[1];
      if (m === 'weekly' || m === 'tonight') mode = m;
    }
  }

  return {
    mode,
    dryRun,
    asThread: asThread ?? mode === 'weekly',
  };
}

async function readJsonSafe<T>(filePath: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf-8')) as T;
  } catch {
    return fallback;
  }
}

export async function runTweetDigest(options: CliOptions) {
  const todayIso = getIstanbulTodayIso();
  const [events, venues, history] = await Promise.all([
    readJsonSafe<UndergroundEvent[]>(EVENTS_PATH, []),
    readJsonSafe<Venue[]>(VENUES_PATH, []),
    readJsonSafe<TweetHistoryStore>(HISTORY_PATH, {
      lastUpdatedAt: null,
      postedEventIds: [],
      history: [],
    }),
  ]);

  const ranked = selectStandoutEvents(events, venues, {
    mode: options.mode,
    todayIso,
    alreadyTweetedIds: history.postedEventIds,
    maxEvents: options.mode === 'tonight' ? 4 : 6,
  });

  const digest = composeDigestThread(ranked, {
    mode: options.mode,
    asThread: options.asThread,
  });

  console.log(`\n[ALTKAT X BOT] Mod: ${options.mode.toUpperCase()} | Tarih: ${todayIso}`);
  console.log(`[ALTKAT X BOT] Seçilen öne çıkan etkinlik: ${digest.selectedEvents.length}`);
  console.log(`[ALTKAT X BOT] Hazırlanan tweet sayısı: ${digest.tweets.length}\n`);

  for (const tw of digest.tweets) {
    console.log(`--- TWEET ${tw.index}/${digest.tweets.length} (${tw.role}) [${tw.weightedLength}/280] ---`);
    console.log(tw.text);
    console.log('');
  }

  // Always refresh preview JSON for the web UI
  const existingPreview = await readJsonSafe<Record<string, unknown>>(PREVIEW_PATH, {});
  await fs.writeFile(
    PREVIEW_PATH,
    `${JSON.stringify({ ...existingPreview, [options.mode]: digest }, null, 2)}\n`,
    'utf-8'
  );

  const authConfig = getXAuthConfigFromEnv(ROOT_DIR);
  if (options.dryRun || !authConfig) {
    const reason = options.dryRun
      ? '--dry-run seçili'
      : 'X OAuth 2.0 (X_CLIENT_ID, X_CLIENT_SECRET, X_TOKEN_ENCRYPTION_KEY) veya OAuth 1.0a anahtarları tanımlı değil';
    console.log(`[ALTKAT X BOT] Paylaşım atlandı (${reason}). Önizleme kaydedildi.\n`);
    return { published: false, digest };
  }

  console.log(`[ALTKAT X BOT] Yetkilendirme modu: ${authConfig.kind.toUpperCase()}`);
  const posted = await postThreadV2(
    digest.tweets.map((t) => t.text),
    authConfig
  );

  const postedEventIds = Array.from(
    new Set([...history.postedEventIds, ...digest.selectedEvents.map((e) => e.eventId)])
  ).slice(-200);

  const updatedHistory: TweetHistoryStore = {
    lastUpdatedAt: new Date().toISOString(),
    postedEventIds,
    history: [
      {
        tweetId: posted[0].id,
        postedAt: new Date().toISOString(),
        mode: options.mode,
        eventIds: digest.selectedEvents.map((e) => e.eventId),
        textPreview: posted[0].text.slice(0, 120),
      },
      ...history.history,
    ].slice(0, 50),
  };

  await fs.writeFile(HISTORY_PATH, `${JSON.stringify(updatedHistory, null, 2)}\n`, 'utf-8');
  console.log(`[ALTKAT X BOT] Yayında! İlk tweet: ${posted[0].url}\n`);

  return { published: true, posted, digest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const opts = parseArgs(process.argv.slice(2));
  runTweetDigest(opts).catch((err) => {
    console.error('[ALTKAT X BOT] Hata:', err);
    process.exitCode = 1;
  });
}
