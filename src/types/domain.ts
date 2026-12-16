export type Side = 'anadolu' | 'avrupa';

export type Neighborhood =
  | 'Kadıköy'
  | 'Moda'
  | 'Hasanpaşa'
  | 'Beyoğlu'
  | 'Cihangir'
  | 'Tomtom'
  | 'Asmalımescit'
  | 'Karaköy'
  | 'Galata';

export type EventCategory =
  | 'canli-muzik'
  | 'bagimsiz-tiyatro'
  | 'elektronik-dj'
  | 'caz-dogaclama'
  | 'open-mic'
  | 'fanzin-gosterim';

export type EntryPolicyType =
  | 'free'
  | 'door-cash'
  | 'donation'
  | 'dm-list'
  | 'suspended-ticket'
  | 'indie-pass';

export type PosterTheme =
  | 'vermilion'
  | 'acid'
  | 'xerox'
  | 'cobalt'
  | 'amber'
  | 'invert';

export type PosterPattern =
  | 'halftone'
  | 'diagonal'
  | 'grid'
  | 'waves'
  | 'crosshair'
  | 'stripes';

export type ExtractionMethod =
  | 'caption-nlp'
  | 'gemini-poster-ocr'
  | 'hybrid'
  | 'community-submit';

export interface Venue {
  id: string;
  name: string;
  neighborhood: Neighborhood;
  side: Side;
  address: string;
  instagramHandle: string;
  secondaryHandle?: string;
  xHandle?: string;
  rssUrl?: string;
  capacity: number;
  foundedYear: number;
  vibe: string;
  tags: string[];
  doorStyle: string;
  coords: { x: number; y: number };
  geo: { lat: number; lng: number };
  active: boolean;
}

export interface SourcePost {
  id: string;
  venueId: string;
  platform: 'instagram' | 'rss' | 'community';
  handle: string;
  postUrl: string;
  shortcode: string;
  postedAt: string;
  caption: string;
  imageUrl?: string;
  likesCount?: number;
  isCarousel?: boolean;
  ocrExtractedText?: string;
}

export interface EventSourceMeta {
  platform: 'instagram' | 'rss' | 'community';
  handle: string;
  postUrl: string;
  shortcode: string;
  postedAt: string;
  rawCaption: string;
  extractedSignals: string[];
}

export interface UndergroundEvent {
  id: string;
  venueId: string;
  title: string;
  subtitle?: string;
  lineup: string[];
  category: EventCategory;
  tags: string[];
  date: string; // YYYY-MM-DD (Europe/Istanbul)
  doorsTime?: string; // HH:mm
  startTime: string; // HH:mm
  endTime?: string; // HH:mm
  entryPolicy: EntryPolicyType;
  priceLabel: string;
  priceAmount: number | null;
  description: string;
  undergroundScore: number;
  confidence: number;
  extractionMethod: ExtractionMethod;
  needsPosterOcr: boolean;
  posterTheme: PosterTheme;
  posterPattern: PosterPattern;
  source: EventSourceMeta;
  isFeatured?: boolean;
}

export interface SyncVenueStatus {
  venueId: string;
  venueName: string;
  handle: string;
  adapter: string;
  status: 'ok' | 'rate-limited' | 'poster-ocr-queued' | 'skipped';
  postsScanned: number;
  eventsExtracted: number;
  lastPostAt: string | null;
  durationMs: number;
  note?: string;
}

export interface SyncReport {
  syncedAt: string;
  adapter: string;
  totalVenues: number;
  totalPostsScanned: number;
  totalEventsActive: number;
  mainstreamFilteredOut: number;
  posterOcrDetected: number;
  averageConfidence: number;
  venues: SyncVenueStatus[];
}

export const CATEGORY_META: Record<
  EventCategory,
  { label: string; shortLabel: string; code: string }
> = {
  'canli-muzik': {
    label: 'Canlı Müzik & Punk',
    shortLabel: 'CANLI MÜZİK',
    code: 'GIG',
  },
  'bagimsiz-tiyatro': {
    label: 'Bağımsız Tiyatro',
    shortLabel: 'TİYATRO',
    code: 'SHN',
  },
  'elektronik-dj': {
    label: 'Elektronik & Gece DJ',
    shortLabel: 'ELEKTRONİK',
    code: 'SUB',
  },
  'caz-dogaclama': {
    label: 'Caz & Doğaçlama',
    shortLabel: 'CAZ / JAM',
    code: 'IMP',
  },
  'open-mic': {
    label: 'Open Mic & Stand-Up',
    shortLabel: 'OPEN MIC',
    code: 'MIC',
  },
  'fanzin-gosterim': {
    label: 'Fanzin, Film & Sergi',
    shortLabel: 'FANZİN / FİLM',
    code: 'ZIN',
  },
};

export const ENTRY_POLICY_LABELS: Record<EntryPolicyType, string> = {
  free: 'Giriş Serbest',
  'door-cash': 'Sadece Kapıda',
  donation: 'Bağış / Dayanışma',
  'dm-list': 'DM İsim Listesi',
  'suspended-ticket': 'Askıda Bilet Var',
  'indie-pass': 'Mekan Gişesi',
};
