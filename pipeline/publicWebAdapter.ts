import type { SourcePost, Venue } from '../src/types/domain.ts';
import type { SocialSourceAdapter, SourceFetchResult } from './sources.ts';

/**
 * Sanctioned Public Venue Web / Schema.org JSON-LD / RSS Adapter.
 *
 * Many small independent Istanbul venues & indie theaters publish public
 * Schema.org `application/ld+json` Event blocks or RSS/JSON feeds on their
 * own websites. This adapter reads those open public feeds without requiring
 * paid scraping credentials and normalizes them into SourcePosts.
 */

interface JsonLdEventNode {
  '@type'?: string | string[];
  name?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  url?: string;
  offers?:
    | { price?: string | number; priceCurrency?: string }
    | Array<{ price?: string | number; priceCurrency?: string }>;
  performer?: { name?: string } | Array<{ name?: string }>;
}

function isEventType(typeField: string | string[] | undefined): boolean {
  if (!typeField) return false;
  const list = Array.isArray(typeField) ? typeField : [typeField];
  return list.some((t) =>
    /^(Event|MusicEvent|TheaterEvent|ComedyEvent|ScreeningEvent|SocialEvent)$/i.test(t)
  );
}

function collectJsonLdEvents(node: unknown, acc: JsonLdEventNode[]): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdEvents(item, acc);
    return;
  }
  const obj = node as Record<string, unknown>;
  if (isEventType(obj['@type'] as string | string[] | undefined)) {
    acc.push(obj as unknown as JsonLdEventNode);
  }
  if (Array.isArray(obj['@graph'])) {
    collectJsonLdEvents(obj['@graph'], acc);
  }
}

export function extractJsonLdEventsFromHtml(html: string): JsonLdEventNode[] {
  const found: JsonLdEventNode[] = [];
  const scriptRegex =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  for (const match of html.matchAll(scriptRegex)) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      collectJsonLdEvents(parsed, found);
    } catch {
      // Ignore malformed JSON-LD blocks on external sites
    }
  }
  return found;
}

export class PublicVenueWebAdapter implements SocialSourceAdapter {
  readonly name = 'public-venue-web';

  isConfigured(): boolean {
    return process.env.ENABLE_PUBLIC_WEB_SYNC === 'true';
  }

  async fetchAll(venues: Venue[], now: Date): Promise<SourceFetchResult> {
    const postsByVenue = new Map<string, SourcePost[]>();
    const notesByVenue = new Map<string, string>();

    for (const venue of venues) {
      const posts: SourcePost[] = [];
      const feedUrl = venue.rssUrl;
      if (!feedUrl) {
        postsByVenue.set(venue.id, []);
        notesByVenue.set(venue.id, 'Açık web/RSS URL tanımlı değil');
        continue;
      }

      try {
        const res = await fetch(feedUrl, {
          headers: {
            'User-Agent': 'ALTKAT-Istanbul-Bot/1.0 (+https://github.com/ztrkkgn/altkat-ist)',
            Accept: 'text/html, application/json, application/rss+xml',
          },
          signal: AbortSignal.timeout(10000),
        });

        if (!res.ok) {
          notesByVenue.set(venue.id, `Web kaynağı HTTP ${res.status}`);
          postsByVenue.set(venue.id, []);
          continue;
        }

        const body = await res.text();
        const ldEvents = extractJsonLdEventsFromHtml(body);

        for (const ev of ldEvents.slice(0, 8)) {
          if (!ev.name || !ev.startDate) continue;
          const dt = new Date(ev.startDate);
          if (Number.isNaN(dt.getTime()) || dt.getTime() < now.getTime() - 86400000) {
            continue;
          }
          const hh = String(dt.getHours()).padStart(2, '0');
          const mm = String(dt.getMinutes()).padStart(2, '0');
          const offer = Array.isArray(ev.offers) ? ev.offers[0] : ev.offers;
          const priceStr =
            offer?.price !== undefined
              ? Number(offer.price) === 0
                ? 'Giriş ücretsiz'
                : `Kapıda ${offer.price} TL`
              : 'Kapıda giriş';

          const performers = ev.performer
            ? (Array.isArray(ev.performer) ? ev.performer : [ev.performer])
                .map((p) => p.name)
                .filter(Boolean)
                .join(', ')
            : '';

          const caption = [
            ev.name,
            `${dt.toISOString().slice(0, 10)} Saat ${hh}:${mm}`,
            performers ? `Sahne: ${performers}` : '',
            priceStr,
            ev.description ? ev.description.replace(/<[^>]+>/g, ' ').slice(0, 180) : '',
          ]
            .filter(Boolean)
            .join('\n');

          posts.push({
            id: `web-${venue.id}-${dt.toISOString().slice(0, 10)}-${ev.name.slice(0, 12)}`,
            venueId: venue.id,
            platform: 'rss',
            handle: venue.instagramHandle,
            postUrl: ev.url || feedUrl,
            shortcode: 'WEB',
            postedAt: now.toISOString(),
            caption,
          });
        }

        notesByVenue.set(
          venue.id,
          `Açık Web JSON-LD: ${posts.length} güncel etkinlik bulundu`
        );
      } catch (err) {
        notesByVenue.set(
          venue.id,
          `Web tarama hatası: ${err instanceof Error ? err.message : 'zaman aşımı'}`
        );
      }

      postsByVenue.set(venue.id, posts);
    }

    return { adapterUsed: this.name, postsByVenue, notesByVenue };
  }
}
