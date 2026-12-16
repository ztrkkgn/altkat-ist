import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  Compass,
  Flame,
  Grid2x2,
  Instagram,
  List,
  Map as MapIcon,
  Moon,
  Plus,
  Radio,
  Search,
  Sparkles,
  Sun,
  Ticket,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  type EventCategory,
  type Side,
  type SyncReport,
  type UndergroundEvent,
  type Venue,
} from './types/domain.ts';
import {
  diffDaysIso,
  formatDayGroupHeading,
  formatRelativeHours,
  getIstanbulClockString,
  getIstanbulTodayIso,
} from './lib/dateUtils.ts';
import { RisoPoster } from './components/RisoPoster.tsx';
import { IstanbulRadarMap } from './components/IstanbulRadarMap.tsx';
import { EventDetailDrawer } from './components/EventDetailDrawer.tsx';
import { ScraperLab } from './components/ScraperLab.tsx';
import { SubmitGigModal } from './components/SubmitGigModal.tsx';
import { NightRouteDrawer } from './components/NightRouteDrawer.tsx';

type NavTab = 'program' | 'posters' | 'venues' | 'scraper';
type DateWindow = 'tonight' | 'tomorrow' | 'week' | 'all';

const STORAGE_SAVED_KEY = 'altkat_saved_route_v1';
const STORAGE_CUSTOM_EVENTS_KEY = 'altkat_custom_events_v1';
const STORAGE_THEME_KEY = 'altkat_theme_paper_v1';

export function App() {
  const [venues, setVenues] = useState<Venue[]>([]);
  const [baseEvents, setBaseEvents] = useState<UndergroundEvent[]>([]);
  const [syncReport, setSyncReport] = useState<SyncReport | null>(null);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<NavTab>('program');
  const [dateWindow, setDateWindow] = useState<DateWindow>('all');
  const [sideFilter, setSideFilter] = useState<'all' | Side>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | EventCategory>('all');
  const [venueFilter, setVenueFilter] = useState<string | null>(null);
  const [onlyAccessible, setOnlyAccessible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedEvent, setSelectedEvent] = useState<UndergroundEvent | null>(null);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [routeDrawerOpen, setRouteDrawerOpen] = useState(false);
  const [featuredIdx, setFeaturedIdx] = useState(0);

  const [clock, setClock] = useState(getIstanbulClockString);
  const todayIso = useMemo(() => getIstanbulTodayIso(), []);

  const [paperMode, setPaperMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [customEvents, setCustomEvents] = useState<UndergroundEvent[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_EVENTS_KEY);
      return raw ? (JSON.parse(raw) as UndergroundEvent[]) : [];
    } catch {
      return [];
    }
  });

  // Theme class sync
  useEffect(() => {
    document.documentElement.classList.toggle('theme-paper', paperMode);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, String(paperMode));
    } catch {
      // ignore storage errors
    }
  }, [paperMode]);

  // Persist saved night route
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedIds));
    } catch {
      // ignore
    }
  }, [savedIds]);

  // Persist user-added / lab-parsed events
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_EVENTS_KEY, JSON.stringify(customEvents));
    } catch {
      // ignore
    }
  }, [customEvents]);

  // Live Istanbul TRT clock
  useEffect(() => {
    const id = window.setInterval(() => setClock(getIstanbulClockString()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Load pipeline-generated JSON feeds
  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        const [vRes, eRes, rRes] = await Promise.all([
          fetch('./data/venues.json'),
          fetch('./data/events.json'),
          fetch('./data/sync-report.json'),
        ]);
        if (!active) return;
        const [vData, eData, rData] = await Promise.all([
          vRes.json() as Promise<Venue[]>,
          eRes.json() as Promise<UndergroundEvent[]>,
          rRes.json() as Promise<SyncReport>,
        ]);
        setVenues(vData);
        setBaseEvents(eData);
        setSyncReport(rData);
      } catch (err) {
        console.error('Veri yüklenemedi:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, []);

  const venueMap = useMemo(() => {
    const map = new Map<string, Venue>();
    for (const v of venues) map.set(v.id, v);
    return map;
  }, [venues]);

  const allEvents = useMemo(() => {
    return [...customEvents, ...baseEvents]
      .filter((ev) => ev.date >= todayIso)
      .sort((a, b) => {
        const dc = a.date.localeCompare(b.date);
        return dc !== 0 ? dc : (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
      });
  }, [baseEvents, customEvents, todayIso]);

  // Anchor "tonight" to todayIso if events exist on todayIso, otherwise earliest active event date
  const effectiveTodayIso = useMemo(() => {
    if (allEvents.some((e) => e.date === todayIso)) return todayIso;
    return allEvents[0]?.date ?? todayIso;
  }, [allEvents, todayIso]);

  const tonightEvents = useMemo(
    () => allEvents.filter((e) => e.date === effectiveTodayIso),
    [allEvents, effectiveTodayIso]
  );

  const featuredPool = tonightEvents.length > 0 ? tonightEvents : allEvents.slice(0, 4);
  const currentFeatured = featuredPool[featuredIdx % Math.max(1, featuredPool.length)] ?? null;

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEvents.filter((ev) => {
      const venue = venueMap.get(ev.venueId);

      if (venueFilter && ev.venueId !== venueFilter) return false;
      if (sideFilter !== 'all' && venue?.side !== sideFilter) return false;
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;

      if (onlyAccessible) {
        const accessible =
          ev.entryPolicy === 'free' ||
          ev.entryPolicy === 'donation' ||
          ev.entryPolicy === 'suspended-ticket';
        if (!accessible) return false;
      }

      const dayDiff = diffDaysIso(effectiveTodayIso, ev.date);
      if (dateWindow === 'tonight' && dayDiff !== 0) return false;
      if (dateWindow === 'tomorrow' && dayDiff !== 1) return false;
      if (dateWindow === 'week' && (dayDiff < 0 || dayDiff > 6)) return false;

      if (q) {
        const haystack = [
          ev.title,
          ev.description,
          ev.lineup.join(' '),
          ev.tags.join(' '),
          ev.source.handle,
          venue?.name ?? '',
          venue?.neighborhood ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    allEvents,
    categoryFilter,
    dateWindow,
    effectiveTodayIso,
    onlyAccessible,
    searchQuery,
    sideFilter,
    venueFilter,
    venueMap,
  ]);

  const groupedByDay = useMemo(() => {
    const groups = new Map<string, UndergroundEvent[]>();
    for (const ev of filteredEvents) {
      const list = groups.get(ev.date) ?? [];
      list.push(ev);
      groups.set(ev.date, list);
    }
    return Array.from(groups.entries());
  }, [filteredEvents]);

  const savedEvents = useMemo(
    () => allEvents.filter((e) => savedIds.includes(e.id)),
    [allEvents, savedIds]
  );

  const toggleSaveEvent = (eventId: string) => {
    setSavedIds((prev) =>
      prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId]
    );
  };

  const handleAddEvent = (newEvent: UndergroundEvent) => {
    setCustomEvents((prev) => [newEvent, ...prev]);
    setActiveTab('program');
    setDateWindow('all');
    setVenueFilter(null);
  };

  const kadikoyTonight = tonightEvents.filter(
    (e) => venueMap.get(e.venueId)?.side === 'anadolu'
  ).length;
  const beyogluTonight = tonightEvents.filter(
    (e) => venueMap.get(e.venueId)?.side === 'avrupa'
  ).length;
  const accessibleCount = allEvents.filter(
    (e) =>
      e.entryPolicy === 'free' ||
      e.entryPolicy === 'donation' ||
      e.entryPolicy === 'suspended-ticket'
  ).length;

  const tickerText = `BU GECE ANADOLU'DA ${kadikoyTonight} · AVRUPA'DA ${beyogluTonight} YERALTI ETKİNLİĞİ  ///  ${venues.length} KÜÇÜK MEKANIN INSTAGRAM AKIŞI CANLI TARANIYOR  ///  ANA AKIM DIŞI · VIP LOCA YOK · KAPIDA NAKİT & ASKIDA BİLET  ///  SON TARAMA: ${
    syncReport ? formatRelativeHours(syncReport.syncedAt).toUpperCase() : 'AZ ÖNCE'
  }  ///  ${syncReport?.mainstreamFilteredOut ?? 0} ANA AKIM REKLAMI OTOMATİK ELENDİ  ///  `;

  return (
    <div className="riso-grain min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* 1. PIRATE-RADIO TOP MARQUEE */}
      <div className="overflow-hidden border-b-2 border-[var(--border-strong)] bg-[var(--accent-red)] py-1.5 text-[#0A0A09]">
        <div className="animate-marquee font-mono-tech text-[11px] font-bold tracking-[0.14em] uppercase">
          <span className="pr-4">{tickerText}</span>
          <span className="pr-4">{tickerText}</span>
        </div>
      </div>

      {/* 2. BROADSHEET MASTHEAD HEADER */}
      <header className="border-b-2 border-[var(--border-strong)] bg-[var(--bg)]">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Wordmark */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('program');
                setVenueFilter(null);
              }}
              className="group flex cursor-pointer items-center gap-3.5 text-left"
            >
              <div className="flex h-12 w-12 items-center justify-center border-2 border-[var(--accent-red)] bg-[var(--bg-card)] font-display text-3xl font-black text-[var(--ink)] transition group-hover:bg-[var(--accent-red)] group-hover:text-[#0A0A09]">
                A
              </div>
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-4xl leading-none font-black tracking-tight uppercase sm:text-5xl">
                    ALTKAT
                  </span>
                  <span className="border border-[var(--border-strong)] px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-[var(--accent-red)] uppercase">
                    İST // 042
                  </span>
                </div>
                <div className="font-mono-tech text-[10px] tracking-[0.2em] text-[var(--ink-muted)] uppercase">
                  İSTANBUL YERALTI & BAĞIMSIZ SAHNE RADARI
                </div>
              </div>
            </button>

            {/* Right Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="hidden items-center gap-2 border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 font-mono-tech text-xs md:flex">
                <span className="h-2 w-2 rounded-full bg-[var(--accent-acid)]" />
                <span className="text-[var(--ink-muted)]">İST TRT</span>
                <span className="font-bold">{clock}</span>
              </div>

              <button
                type="button"
                onClick={() => setPaperMode((p) => !p)}
                title="Gece Baskısı / Kağıt Baskı geçişi"
                className="flex cursor-pointer items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 font-mono-tech text-xs font-bold uppercase transition hover:border-[var(--ink)]"
              >
                {paperMode ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{paperMode ? 'GECE' : 'KAĞIT'}</span>
              </button>

              <button
                type="button"
                onClick={() => setRouteDrawerOpen(true)}
                className="flex cursor-pointer items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 font-mono-tech text-xs font-bold uppercase transition hover:border-[var(--accent-acid)]"
              >
                <Compass className="h-3.5 w-3.5 text-[var(--accent-red)]" />
                ROTAM
                <span className="bg-[var(--paper)] px-1.5 py-0.2 text-[10px] text-[var(--paper-ink)]">
                  {savedIds.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSubmitModalOpen(true)}
                className="flex cursor-pointer items-center gap-1.5 border-2 border-[var(--accent-red)] bg-[var(--accent-red)] px-3.5 py-2 font-mono-tech text-xs font-bold tracking-wider text-[#0A0A09] uppercase transition hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                ETKİNLİK DÜŞÜR
              </button>
            </div>
          </div>

          {/* Primary Navigation Tabs */}
          <nav
            aria-label="Ana menü"
            className="mt-4 flex flex-wrap items-center gap-1 border-t border-[var(--border)] pt-3 font-mono-tech text-xs"
          >
            {(
              [
                ['program', '01 / PROGRAM', List],
                ['posters', '02 / AFİŞ DUVARI', Grid2x2],
                ['venues', '03 / MEKANLAR & HARİTA', MapIcon],
                ['scraper', '04 / IG & X BOT LAB', Radio],
              ] as const
            ).map(([tabId, label, Icon]) => {
              const active = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setActiveTab(tabId)}
                  className={`flex cursor-pointer items-center gap-2 border px-3.5 py-2 font-bold tracking-wider uppercase transition ${
                    active
                      ? 'border-[var(--border-strong)] bg-[var(--paper)] text-[var(--paper-ink)] brutal-shadow'
                      : 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {loading ? (
          <div className="border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-12 text-center font-mono-tech text-sm">
            İSTANBUL YERALTI AKIŞI ÇEKİLİYOR...
          </div>
        ) : (
          <>
            {/* HERO BROADSHEET SECTION (Visible on Program & Posters views) */}
            {(activeTab === 'program' || activeTab === 'posters') && (
              <section className="mb-8 grid grid-cols-1 gap-6 border-b-2 border-[var(--border-strong)] pb-8 lg:grid-cols-12">
                <div className="flex flex-col justify-between space-y-6 lg:col-span-7">
                  <div>
                    <div className="inline-flex items-center gap-2 border border-[var(--accent-red)] bg-[var(--bg-card)] px-2.5 py-1 font-mono-tech text-[11px] font-bold tracking-widest text-[var(--accent-red)] uppercase">
                      <Flame className="h-3.5 w-3.5" />
                      ANA AKIM DIŞI · KAPIDA NAKİT · INSTAGRAM&apos;DAN OTOMATİK
                    </div>

                    <h1 className="font-display mt-4 text-5xl leading-[0.88] font-black tracking-tight uppercase sm:text-7xl">
                      ANA AKIMIN DIŞINDA.{' '}
                      <span className="text-[var(--accent-red)]">BODRUM KATLARINDA.</span>{' '}
                      BU GECE.
                    </h1>

                    <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)]">
                      Kadıköy, Moda, Beyoğlu, Tomtom ve Galata&apos;daki küçük bar konserleri,
                      bağımsız oda tiyatroları, open-mic geceleri ve fanzin buluşmaları. Dev
                      bilet sitelerinin görmediği sahneleri kendi Instagram hesaplarından 6 saatte
                      bir tarayıp tek radarda topluyoruz.
                    </p>
                  </div>

                  {/* Brutalist Key Figures */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => setDateWindow('tonight')}
                      className="cursor-pointer border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-3 text-left transition hover:border-[var(--accent-red)]"
                    >
                      <div className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
                        BU GECE
                      </div>
                      <div className="font-display mt-0.5 text-4xl leading-none font-black text-[var(--accent-red)]">
                        {tonightEvents.length}
                      </div>
                      <div className="mt-1 font-mono-tech text-[10px] text-[var(--ink-dim)]">
                        kapı açılıyor
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('venues')}
                      className="cursor-pointer border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-3 text-left transition hover:border-[var(--ink)]"
                    >
                      <div className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
                        İZLENEN MEKAN
                      </div>
                      <div className="font-display mt-0.5 text-4xl leading-none font-black">
                        {venues.length}
                      </div>
                      <div className="mt-1 font-mono-tech text-[10px] text-[var(--ink-dim)]">
                        @instagram canlı
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setOnlyAccessible((v) => !v)}
                      className="cursor-pointer border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-3 text-left transition hover:border-[var(--accent-acid)]"
                    >
                      <div className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
                        ÜCRETSİZ / ASKIDA
                      </div>
                      <div className="font-display mt-0.5 text-4xl leading-none font-black">
                        {accessibleCount}
                      </div>
                      <div className="mt-1 font-mono-tech text-[10px] text-[var(--ink-dim)]">
                        dayanışma girişli
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('scraper')}
                      className="cursor-pointer border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-3 text-left transition hover:border-[var(--accent-red)]"
                    >
                      <div className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
                        NLP GÜVENİ
                      </div>
                      <div className="font-display mt-0.5 text-4xl leading-none font-black">
                        %{syncReport?.averageConfidence ?? 96}
                      </div>
                      <div className="mt-1 font-mono-tech text-[10px] text-[var(--ink-dim)]">
                        IG parser canlı
                      </div>
                    </button>
                  </div>
                </div>

                {/* Right Featured Risograph Poster */}
                {currentFeatured && (
                  <div className="flex flex-col justify-between lg:col-span-5">
                    <div className="mb-2 flex items-center justify-between font-mono-tech text-[11px]">
                      <span className="flex items-center gap-1.5 font-bold tracking-wider text-[var(--accent-red)] uppercase">
                        <Sparkles className="h-3.5 w-3.5" />
                        BU GECE RADAR SEÇKİSİ ({(featuredIdx % featuredPool.length) + 1}/
                        {featuredPool.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setFeaturedIdx((i) => i + 1)}
                        className="cursor-pointer border border-[var(--border-strong)] px-2 py-0.5 text-[10px] font-bold uppercase hover:border-[var(--accent-red)] hover:text-[var(--accent-red)]"
                      >
                        SONRAKİ AFİŞ →
                      </button>
                    </div>

                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedEvent(currentFeatured)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedEvent(currentFeatured);
                      }}
                      className="cursor-pointer transition hover:-translate-y-1 brutal-shadow"
                    >
                      <RisoPoster
                        event={currentFeatured}
                        venue={venueMap.get(currentFeatured.venueId)}
                      />
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* STICKY FILTER COMMAND BAR (For Program & Poster Wall) */}
            {(activeTab === 'program' || activeTab === 'posters') && (
              <section className="sticky top-0 z-30 mb-6 space-y-3 border-2 border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3.5 brutal-shadow">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  {/* Date window buttons */}
                  <div className="flex flex-wrap gap-1 font-mono-tech text-xs">
                    {(
                      [
                        ['tonight', 'BU GECE'],
                        ['tomorrow', 'YARIN'],
                        ['week', '7 GÜN'],
                        ['all', `TÜMÜ (${allEvents.length})`],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDateWindow(key)}
                        className={`cursor-pointer border px-3 py-1.5 font-bold uppercase transition ${
                          dateWindow === key
                            ? 'border-[var(--accent-red)] bg-[var(--accent-red)] text-[#0A0A09]'
                            : 'border-[var(--border-strong)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--ink)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Side filter + Search + View switch */}
                  <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                    <div className="flex border border-[var(--border-strong)] font-mono-tech text-[11px]">
                      {(
                        [
                          ['all', 'İKİ YAKA'],
                          ['anadolu', 'KADIKÖY / ANADOLU'],
                          ['avrupa', 'BEYOĞLU / AVRUPA'],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSideFilter(key)}
                          className={`cursor-pointer px-2.5 py-1.5 font-bold uppercase transition ${
                            sideFilter === key
                              ? 'bg-[var(--paper)] text-[var(--paper-ink)]'
                              : 'bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                      <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Grup, mekan, @ig, tür ara..."
                        className="w-full border border-[var(--border-strong)] bg-[var(--bg)] py-1.5 pr-8 pl-8 font-mono-tech text-xs text-[var(--ink)] placeholder:text-[var(--ink-dim)] focus:border-[var(--accent-red)] focus:outline-none"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-[var(--ink-muted)] hover:text-[var(--ink)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Category chips & Accessible toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                  <div className="flex flex-wrap gap-1.5 font-mono-tech text-[11px]">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('all')}
                      className={`cursor-pointer border px-2.5 py-1 font-bold uppercase ${
                        categoryFilter === 'all'
                          ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      TÜM SAHNELER
                    </button>
                    {(Object.keys(CATEGORY_META) as EventCategory[]).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`cursor-pointer border px-2.5 py-1 font-bold uppercase transition ${
                          categoryFilter === cat
                            ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
                        }`}
                      >
                        <span className="mr-1 opacity-60">{CATEGORY_META[cat].code}</span>
                        {CATEGORY_META[cat].shortLabel}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOnlyAccessible((v) => !v)}
                      className={`flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 font-mono-tech text-[11px] font-bold uppercase transition ${
                        onlyAccessible
                          ? 'border-[var(--accent-acid)] bg-[var(--accent-acid)] text-[#0A0A09]'
                          : 'border-[var(--border-strong)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <Ticket className="h-3.5 w-3.5" />
                      ÜCRETSİZ / ASKIDA
                    </button>

                    {venueFilter && (
                      <button
                        type="button"
                        onClick={() => setVenueFilter(null)}
                        className="flex cursor-pointer items-center gap-1 border border-[var(--accent-red)] bg-[var(--accent-red)] px-2.5 py-1 font-mono-tech text-[11px] font-bold text-[#0A0A09] uppercase"
                      >
                        MEKAN: {venueMap.get(venueFilter)?.name} <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* VIEW 1: CHRONOLOGICAL ZINE SCHEDULE (BÜLTEN) */}
            {activeTab === 'program' && (
              <section className="space-y-8">
                {groupedByDay.length === 0 ? (
                  <div className="border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] p-12 text-center">
                    <div className="font-display text-3xl font-black uppercase">
                      BU FİLTREDE ETKİNLİK BULUNAMADI
                    </div>
                    <p className="mt-2 font-mono-tech text-xs text-[var(--ink-muted)]">
                      Filtreleri sıfırla ya da IG Tarayıcı sekmesinden yeni bir Instagram gönderisi
                      ekle.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setDateWindow('all');
                        setSideFilter('all');
                        setCategoryFilter('all');
                        setVenueFilter(null);
                        setOnlyAccessible(false);
                        setSearchQuery('');
                      }}
                      className="mt-4 cursor-pointer border-2 border-[var(--accent-red)] bg-[var(--accent-red)] px-4 py-2 font-mono-tech text-xs font-bold text-[#0A0A09] uppercase"
                    >
                      TÜM FİLTRELERİ TEMİZLE
                    </button>
                  </div>
                ) : (
                  groupedByDay.map(([isoDate, dayEvents]) => {
                    const heading = formatDayGroupHeading(isoDate, effectiveTodayIso);
                    return (
                      <div key={isoDate} className="space-y-2.5">
                        {/* Day Banner */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--border-strong)] pb-2">
                          <div className="flex items-center gap-3">
                            <span
                              className={`px-2.5 py-1 font-mono-tech text-xs font-bold tracking-widest uppercase ${
                                heading.isTonight
                                  ? 'bg-[var(--accent-red)] text-[#0A0A09]'
                                  : 'bg-[var(--paper)] text-[var(--paper-ink)]'
                              }`}
                            >
                              {heading.badge}
                            </span>
                            <h2 className="font-display text-3xl leading-none font-black uppercase">
                              {heading.full}
                            </h2>
                          </div>
                          <span className="font-mono-tech text-xs text-[var(--ink-muted)]">
                            {dayEvents.length} SAHNE AKTİF
                          </span>
                        </div>

                        {/* Event Broadsheet Rows */}
                        <div className="divide-y-2 divide-[var(--border)] border-2 border-[var(--border-strong)] bg-[var(--bg-card)]">
                          {dayEvents.map((ev) => {
                            const venue = venueMap.get(ev.venueId);
                            const cat = CATEGORY_META[ev.category];
                            const isSaved = savedIds.includes(ev.id);

                            return (
                              <article
                                key={ev.id}
                                className="group grid grid-cols-1 items-center gap-4 p-4 transition hover:bg-[var(--bg-elevated)] lg:grid-cols-12"
                              >
                                {/* Time + Category Stencil */}
                                <div className="flex items-center gap-3 lg:col-span-2 lg:flex-col lg:items-start lg:gap-1">
                                  <div className="font-mono-tech text-2xl leading-none font-bold tracking-tight">
                                    {ev.startTime || 'AFİŞTE'}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {ev.doorsTime && ev.doorsTime !== ev.startTime && (
                                      <span className="font-mono-tech text-[10px] text-[var(--ink-dim)]">
                                        KAPI {ev.doorsTime}
                                      </span>
                                    )}
                                    <span className="border border-[var(--border-strong)] px-1.5 py-0.5 font-mono-tech text-[10px] font-bold uppercase">
                                      {cat.code}
                                    </span>
                                  </div>
                                </div>

                                {/* Title + Lineup + Tags */}
                                <div
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => setSelectedEvent(ev)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') setSelectedEvent(ev);
                                  }}
                                  className="min-w-0 cursor-pointer lg:col-span-5"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="font-display text-2xl leading-tight font-black uppercase transition group-hover:text-[var(--accent-red)] sm:text-[1.75rem]">
                                      {ev.title}
                                    </h3>
                                    {ev.extractionMethod === 'hybrid' && (
                                      <span className="bg-[var(--accent-acid)] px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-[#0A0A09] uppercase">
                                        AFİŞ OCR
                                      </span>
                                    )}
                                    {ev.extractionMethod === 'community-submit' && (
                                      <span className="bg-[var(--accent-red)] px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-[#0A0A09] uppercase">
                                        DIY
                                      </span>
                                    )}
                                  </div>

                                  {ev.lineup.length > 0 && (
                                    <div className="mt-1 font-mono-tech text-xs text-[var(--ink-muted)]">
                                      {ev.lineup.join('  ·  ')}
                                    </div>
                                  )}

                                  <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono-tech text-[10px]">
                                    <span className="bg-[var(--bg)] px-1.5 py-0.5 text-[var(--ink-muted)] uppercase">
                                      {cat.shortLabel}
                                    </span>
                                    {ev.tags.slice(0, 3).map((tag) => (
                                      <span
                                        key={tag}
                                        className="border border-[var(--border)] px-1.5 py-0.5 text-[var(--ink-dim)]"
                                      >
                                        #{tag}
                                      </span>
                                    ))}
                                  </div>
                                </div>

                                {/* Venue & IG Source */}
                                <div className="flex flex-col gap-1 lg:col-span-3">
                                  <button
                                    type="button"
                                    onClick={() => setVenueFilter(ev.venueId)}
                                    className="cursor-pointer text-left font-bold tracking-tight hover:text-[var(--accent-red)]"
                                  >
                                    {venue?.name ?? ev.venueId}
                                  </button>
                                  <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                                    {venue?.neighborhood} · ~{venue?.capacity ?? 100} kişi
                                  </div>
                                  <div className="inline-flex items-center gap-1 font-mono-tech text-[10px] text-[var(--ink-dim)]">
                                    <Instagram className="h-3 w-3 text-[var(--accent-red)]" />@
                                    {ev.source.handle}
                                  </div>
                                </div>

                                {/* Entry Price Stamp + Actions */}
                                <div className="flex flex-wrap items-center justify-between gap-2 lg:col-span-2 lg:flex-col lg:items-end lg:justify-center">
                                  <span
                                    className={`whitespace-nowrap border-2 px-2 py-1 font-mono-tech text-[11px] font-bold uppercase ${
                                      ev.entryPolicy === 'free' || ev.entryPolicy === 'donation'
                                        ? 'border-[var(--accent-acid)] bg-[var(--accent-acid)] text-[#0A0A09]'
                                        : 'border-[var(--border-strong)] bg-[var(--bg)] text-[var(--ink)]'
                                    }`}
                                  >
                                    {ev.priceLabel}
                                  </span>

                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => toggleSaveEvent(ev.id)}
                                      title={isSaved ? 'Rotamdan çıkar' : 'Gece Rotama Ekle'}
                                      className={`cursor-pointer border p-2 transition ${
                                        isSaved
                                          ? 'border-[var(--accent-acid)] bg-[var(--accent-acid)] text-[#0A0A09]'
                                          : 'border-[var(--border-strong)] bg-[var(--bg)] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
                                      }`}
                                    >
                                      {isSaved ? (
                                        <Check className="h-3.5 w-3.5" />
                                      ) : (
                                        <Bookmark className="h-3.5 w-3.5" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setSelectedEvent(ev)}
                                      title="Afiş ve Instagram kaynağı"
                                      className="cursor-pointer border border-[var(--border-strong)] bg-[var(--bg)] p-2 text-[var(--ink)] transition hover:border-[var(--accent-red)] hover:bg-[var(--accent-red)] hover:text-[#0A0A09]"
                                    >
                                      <ArrowRight className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </section>
            )}

            {/* VIEW 2: WHEATPASTE STREET POSTER WALL (AFİŞ DUVARI) */}
            {activeTab === 'posters' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-2 font-mono-tech text-xs text-[var(--ink-muted)]">
                  <span>KADİFE SOKAK & KUMBARACI YOKUŞU AFİŞ DUVARI</span>
                  <span>{filteredEvents.length} AFİŞ ASILI</span>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredEvents.map((ev) => {
                    const isSaved = savedIds.includes(ev.id);
                    return (
                      <div key={ev.id} className="group relative">
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedEvent(ev)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') setSelectedEvent(ev);
                          }}
                          className="cursor-pointer transition duration-150 hover:-translate-y-1.5 brutal-shadow"
                        >
                          <RisoPoster event={ev} venue={venueMap.get(ev.venueId)} compact />
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleSaveEvent(ev.id)}
                          title={isSaved ? 'Rotamdan çıkar' : 'Gece Rotama Ekle'}
                          className={`absolute top-3 right-3 z-20 cursor-pointer border-2 p-1.5 transition ${
                            isSaved
                              ? 'border-[#0A0A09] bg-[#D4FF00] text-[#0A0A09]'
                              : 'border-[#0A0A09] bg-[#0A0A09]/85 text-[#EDE8DC] opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {isSaved ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Bookmark className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* VIEW 3: INTERACTIVE ISTANBUL RADAR MAP & VENUES */}
            {activeTab === 'venues' && (
              <IstanbulRadarMap
                venues={venues}
                events={allEvents}
                todayIso={effectiveTodayIso}
                onOpenEvent={(ev) => setSelectedEvent(ev)}
                onSelectVenueEvents={(vid) => {
                  setVenueFilter(vid);
                  setDateWindow('all');
                  setActiveTab('program');
                }}
              />
            )}

            {/* VIEW 4: INSTAGRAM SCRAPER MONITOR, X BOT & LIVE NLP SANDBOX */}
            {activeTab === 'scraper' && (
              <ScraperLab
                venues={venues}
                events={allEvents}
                todayIso={effectiveTodayIso}
                syncReport={syncReport}
                onPublishParsedEvent={handleAddEvent}
              />
            )}
          </>
        )}
      </main>

      {/* UNDERGROUND MANIFESTO FOOTER */}
      <footer className="mt-16 border-t-2 border-[var(--border-strong)] bg-[var(--bg-elevated)]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="space-y-3 md:col-span-5">
              <div className="font-display text-4xl font-black uppercase">
                ALTKAT <span className="text-[var(--accent-red)]">// İST</span>
              </div>
              <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
                Ana akım bilet tekellerinin dışında kalan küçük barlar, bağımsız oda tiyatroları,
                DIY punk konserleri, doğaçlama caz kulüpleri ve fanzin buluşmaları için açık kaynak
                İstanbul yeraltı takvimi.
              </p>
              <div className="font-mono-tech text-[11px] text-[var(--ink-dim)]">
                OTOMATİK GÜNCELLEME: GITHUB ACTIONS CRON (6 SAATTE BİR) + TÜRKÇE NLP + GEMİNİ AFİŞ
                OCR
              </div>
            </div>

            <div className="space-y-2 md:col-span-4">
              <div className="font-mono-tech text-xs font-bold tracking-widest text-[var(--accent-red)] uppercase">
                TARANAN ÖRNEK HESAPLAR
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono-tech text-[11px]">
                {venues.map((v) => (
                  <a
                    key={v.id}
                    href={`https://www.instagram.com/${v.instagramHandle}/`}
                    target="_blank"
                    rel="noreferrer"
                    className="border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[var(--ink-muted)] hover:border-[var(--accent-red)] hover:text-[var(--ink)]"
                  >
                    @{v.instagramHandle}
                  </a>
                ))}
              </div>
            </div>

            <div className="space-y-3 md:col-span-3">
              <div className="font-mono-tech text-xs font-bold tracking-widest text-[var(--accent-red)] uppercase">
                KATKI & AÇIK KAYNAK
              </div>
              <p className="font-mono-tech text-xs text-[var(--ink-muted)]">
                Mahallendeki ufak bar, sahne veya kolektif eksik mi? <code className="text-[var(--ink)]">data/venues.json</code>{' '}
                dosyasına PR aç ya da yukarıdan etkinlik düşür.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSubmitModalOpen(true)}
                  className="cursor-pointer border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono-tech text-xs font-bold uppercase hover:border-[var(--accent-red)] hover:text-[var(--accent-red)]"
                >
                  + YENİ ETKİNLİK EKLE
                </button>
                <a
                  href="https://x.com/AltKatIst"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono-tech text-xs font-bold uppercase hover:border-[var(--accent-acid)] hover:text-[var(--accent-acid)]"
                >
                  X // @ALTKATIST
                </a>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* OVERLAYS */}
      <EventDetailDrawer
        event={selectedEvent}
        venue={selectedEvent ? venueMap.get(selectedEvent.venueId) : undefined}
        todayIso={effectiveTodayIso}
        isSaved={selectedEvent ? savedIds.includes(selectedEvent.id) : false}
        onToggleSave={toggleSaveEvent}
        onClose={() => setSelectedEvent(null)}
        venueMap={venueMap}
      />

      <SubmitGigModal
        open={submitModalOpen}
        venues={venues}
        todayIso={effectiveTodayIso}
        onClose={() => setSubmitModalOpen(false)}
        onSubmitEvent={handleAddEvent}
      />

      <NightRouteDrawer
        open={routeDrawerOpen}
        savedEvents={savedEvents}
        venueMap={venueMap}
        onRemove={toggleSaveEvent}
        onOpenEvent={(ev) => setSelectedEvent(ev)}
        onClose={() => setRouteDrawerOpen(false)}
      />
    </div>
  );
}

export default App;
