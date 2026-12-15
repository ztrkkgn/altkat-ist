import React, { useState } from 'react';
import { ExternalLink, MapPin, Radio, Users } from 'lucide-react';
import type { UndergroundEvent, Venue } from '../types/domain.ts';

interface IstanbulRadarMapProps {
  venues: Venue[];
  events: UndergroundEvent[];
  todayIso: string;
  onSelectVenueEvents: (venueId: string) => void;
  onOpenEvent: (event: UndergroundEvent) => void;
}

export const IstanbulRadarMap: React.FC<IstanbulRadarMapProps> = ({
  venues,
  events,
  todayIso,
  onSelectVenueEvents,
  onOpenEvent,
}) => {
  const [selectedId, setSelectedId] = useState<string>(venues[0]?.id ?? 'arkaoda');
  const [sideFilter, setSideFilter] = useState<'all' | 'anadolu' | 'avrupa'>('all');

  const visibleVenues =
    sideFilter === 'all' ? venues : venues.filter((v) => v.side === sideFilter);

  const selectedVenue =
    venues.find((v) => v.id === selectedId) ?? visibleVenues[0] ?? venues[0];

  const venueEventsMap = new Map<string, UndergroundEvent[]>();
  for (const ev of events) {
    const arr = venueEventsMap.get(ev.venueId) ?? [];
    arr.push(ev);
    venueEventsMap.set(ev.venueId, arr);
  }

  const selectedVenueEvents = selectedVenue
    ? venueEventsMap.get(selectedVenue.id) ?? []
    : [];

  return (
    <section className="space-y-6">
      {/* Header strip */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[var(--border-strong)] pb-4">
        <div>
          <div className="font-mono-tech text-xs tracking-[0.2em] text-[var(--accent-red)] uppercase">
            // TOPOGRAFİK YERALTI AĞI · {venues.length} BAĞIMSIZ MEKAN
          </div>
          <h2 className="font-display mt-1 text-4xl leading-none font-black uppercase sm:text-5xl">
            BOĞAZIN İKİ YAKASINDAKİ ALTKATLAR
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5 font-mono-tech text-xs">
          {(
            [
              ['all', `TÜMÜ (${venues.length})`],
              ['anadolu', `ANADOLU (${venues.filter((v) => v.side === 'anadolu').length})`],
              ['avrupa', `AVRUPA (${venues.filter((v) => v.side === 'avrupa').length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSideFilter(key)}
              className={`cursor-pointer border px-3 py-1.5 font-bold tracking-wider uppercase transition ${
                sideFilter === key
                  ? 'border-[var(--accent-red)] bg-[var(--accent-red)] text-[#0A0A09]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--ink)] hover:border-[var(--ink)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main split: Brutalist SVG Bosphorus Radar + Selected Venue Dossier */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="relative overflow-hidden border-2 border-[var(--border-strong)] bg-[var(--bg-elevated)] lg:col-span-8">
          {/* Legend overlay */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-card)] px-4 py-2 font-mono-tech text-[11px] uppercase">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent-red)]" />
                BU GECE ETKİNLİK VAR
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent-acid)] border border-[var(--border-strong)]" />
                BU HAFTA PROGRAMLI
              </span>
            </div>
            <span className="text-[var(--ink-muted)]">41.01°N · 28.99°E // İSTANBUL</span>
          </div>

          <div className="relative aspect-[16/10] w-full">
            <svg
              viewBox="0 0 1000 600"
              className="h-full w-full"
              role="img"
              aria-label="İstanbul yeraltı mekanlar haritası"
            >
              <defs>
                <pattern id="radar-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke="var(--border)"
                    strokeWidth="0.8"
                  />
                </pattern>
                <pattern
                  id="water-hatch"
                  width="12"
                  height="12"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(-25)"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="12"
                    stroke="var(--border-strong)"
                    strokeWidth="1"
                    opacity="0.45"
                  />
                </pattern>
              </defs>

              <rect width="1000" height="600" fill="url(#radar-grid)" />

              {/* Stylized Water: Bosphorus + Haliç + Marmara */}
              <path
                d="M 455 0
                   C 475 110, 488 210, 468 335
                   C 460 390, 430 420, 360 445
                   L 0 495 L 0 600 L 1000 600 L 1000 545
                   C 850 565, 740 560, 625 510
                   C 560 480, 540 425, 550 345
                   C 565 220, 585 110, 565 0 Z"
                fill="url(#water-hatch)"
                stroke="var(--border-strong)"
                strokeWidth="2"
              />

              {/* Haliç arm */}
              <path
                d="M 455 390 C 375 392, 260 365, 110 315 L 0 350 L 0 435 C 145 450, 320 455, 445 425 Z"
                fill="url(#water-hatch)"
                stroke="var(--border-strong)"
                strokeWidth="1.5"
              />

              {/* Ferry Connection Line: Karaköy <-> Kadıköy */}
              <path
                d="M 390 405 Q 505 430 605 340"
                fill="none"
                stroke="var(--accent-red)"
                strokeWidth="1.5"
                strokeDasharray="5 5"
                opacity="0.7"
              />
              <text
                x="498"
                y="424"
                textAnchor="middle"
                className="font-mono-tech fill-[var(--accent-red)] text-[10px] font-bold tracking-widest uppercase"
              >
                SON VAPUR HATTI
              </text>

              {/* Water & District Labels */}
              <text
                x="512"
                y="165"
                textAnchor="middle"
                transform="rotate(-84 512 165)"
                className="font-mono-tech fill-[var(--ink-dim)] text-[12px] tracking-[0.35em] uppercase"
              >
                İSTANBUL BOĞAZI
              </text>
              <text
                x="75"
                y="76"
                className="font-display fill-[var(--ink-muted)] text-[30px] font-black tracking-wider uppercase opacity-50"
              >
                AVRUPA // BEYOĞLU · CİHANGİR · GALATA
              </text>
              <text
                x="605"
                y="76"
                className="font-display fill-[var(--ink-muted)] text-[32px] font-black tracking-wider uppercase opacity-50"
              >
                ANADOLU // KADIKÖY · MODA
              </text>
              <text
                x="500"
                y="578"
                textAnchor="middle"
                className="font-mono-tech fill-[var(--ink-dim)] text-[11px] tracking-[0.4em] uppercase"
              >
                MARMARA DENİZİ
              </text>

              {/* Venue Pins */}
              {visibleVenues.map((venue) => {
                const vEvents = venueEventsMap.get(venue.id) ?? [];
                const hasTonight = vEvents.some((e) => e.date === todayIso);
                const isSelected = selectedVenue?.id === venue.id;
                const fill = hasTonight ? 'var(--accent-red)' : 'var(--accent-acid)';

                return (
                  <g
                    key={venue.id}
                    transform={`translate(${venue.coords.x}, ${venue.coords.y})`}
                    onClick={() => setSelectedId(venue.id)}
                    className="cursor-pointer"
                  >
                    {hasTonight && (
                      <circle
                        r="14"
                        fill="none"
                        stroke="var(--accent-red)"
                        strokeWidth="2"
                        className="radar-ring"
                      />
                    )}
                    {isSelected && (
                      <rect
                        x="-14"
                        y="-14"
                        width="28"
                        height="28"
                        fill="none"
                        stroke="var(--ink)"
                        strokeWidth="2"
                      />
                    )}
                    <circle
                      r={isSelected ? '8.5' : '6.5'}
                      fill={fill}
                      stroke="#0A0A09"
                      strokeWidth="2"
                    />
                    <g transform="translate(12, 4)">
                      <rect
                        x="-4"
                        y="-12"
                        width={venue.name.length * 6.8 + 14}
                        height="17"
                        fill={isSelected ? 'var(--ink)' : 'var(--bg)'}
                        stroke={isSelected ? 'var(--accent-red)' : 'var(--border-strong)'}
                        strokeWidth="1"
                      />
                      <text
                        x="3"
                        y="0"
                        className="font-mono-tech text-[10px] font-bold uppercase"
                        fill={isSelected ? 'var(--bg)' : 'var(--ink)'}
                      >
                        {venue.name}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Venue Dossier */}
        {selectedVenue && (
          <div className="flex flex-col justify-between border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-5 brutal-shadow lg:col-span-4">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-[var(--border)] pb-3">
                <div>
                  <span className="font-mono-tech text-[11px] font-bold tracking-widest text-[var(--accent-red)] uppercase">
                    {selectedVenue.side === 'anadolu' ? 'ANADOLU YAKASI' : 'AVRUPA YAKASI'} //{' '}
                    {selectedVenue.neighborhood}
                  </span>
                  <h3 className="font-display mt-1 text-3xl leading-none font-black uppercase">
                    {selectedVenue.name}
                  </h3>
                </div>
                <span className="border border-[var(--border-strong)] px-2 py-0.5 font-mono-tech text-[11px] font-bold">
                  EST. {selectedVenue.foundedYear}
                </span>
              </div>

              <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
                {selectedVenue.vibe}
              </p>

              <div className="grid grid-cols-2 gap-2 font-mono-tech text-xs">
                <div className="border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5">
                  <div className="flex items-center gap-1 text-[10px] text-[var(--ink-dim)] uppercase">
                    <Users className="h-3 w-3" /> KAPASİTE
                  </div>
                  <div className="mt-1 font-bold">~{selectedVenue.capacity} kişi</div>
                </div>
                <div className="border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5">
                  <div className="flex items-center gap-1 text-[10px] text-[var(--ink-dim)] uppercase">
                    <Radio className="h-3 w-3" /> IG KAYNAĞI
                  </div>
                  <a
                    href={`https://www.instagram.com/${selectedVenue.instagramHandle}/`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 flex items-center gap-1 truncate font-bold text-[var(--accent-red)] hover:underline"
                  >
                    @{selectedVenue.instagramHandle}
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-[var(--border)] pt-3 font-mono-tech text-xs">
                <div className="flex items-start gap-2 text-[var(--ink-muted)]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-red)]" />
                  <span>{selectedVenue.address}</span>
                </div>
                <div className="text-[11px] text-[var(--ink-dim)]">
                  KAPI POLİTİKASI: <span className="text-[var(--ink)]">{selectedVenue.doorStyle}</span>
                </div>
              </div>

              {/* Upcoming gigs at this venue */}
              <div className="space-y-2 border-t border-[var(--border)] pt-3">
                <div className="font-mono-tech text-[11px] font-bold tracking-wider text-[var(--ink-muted)] uppercase">
                  YAKLAŞAN PROGRAM ({selectedVenueEvents.length})
                </div>
                {selectedVenueEvents.length === 0 ? (
                  <p className="font-mono-tech text-xs text-[var(--ink-dim)]">
                    Son taramada yeni afiş düşmedi.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedVenueEvents.slice(0, 3).map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onOpenEvent(ev)}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-left transition hover:border-[var(--accent-red)]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold uppercase">{ev.title}</div>
                          <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                            {ev.date} · {ev.startTime} · {ev.priceLabel}
                          </div>
                        </div>
                        <span className="shrink-0 font-mono-tech text-[10px] text-[var(--accent-red)]">
                          DETAY →
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectVenueEvents(selectedVenue.id)}
              className="mt-4 w-full cursor-pointer border-2 border-[var(--border-strong)] bg-[var(--paper)] px-4 py-2.5 font-mono-tech text-xs font-bold tracking-wider text-[var(--paper-ink)] uppercase transition hover:bg-[var(--accent-red)] hover:text-[#0A0A09]"
            >
              BU MEKANIN TAKVİMİNİ FİLTRELE →
            </button>
          </div>
        )}
      </div>

      {/* Directory Index Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleVenues.map((venue) => {
          const count = venueEventsMap.get(venue.id)?.length ?? 0;
          const isSelected = selectedVenue?.id === venue.id;
          return (
            <button
              key={venue.id}
              type="button"
              onClick={() => setSelectedId(venue.id)}
              className={`cursor-pointer border p-4 text-left transition ${
                isSelected
                  ? 'border-[var(--accent-red)] bg-[var(--bg-card)] brutal-shadow-red'
                  : 'border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono-tech text-[10px] tracking-widest text-[var(--ink-muted)] uppercase">
                    {venue.neighborhood} · ~{venue.capacity} KİŞİ
                  </div>
                  <div className="font-display mt-0.5 text-2xl leading-tight font-extrabold uppercase">
                    {venue.name}
                  </div>
                </div>
                <span className="border border-[var(--border-strong)] px-2 py-0.5 font-mono-tech text-[10px] font-bold">
                  {count} ETK.
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {venue.tags.slice(0, 4).map((tag) => (
                  <span
                    key={tag}
                    className="bg-[var(--bg)] px-1.5 py-0.5 font-mono-tech text-[10px] text-[var(--ink-muted)]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between font-mono-tech text-[11px]">
                <span className="text-[var(--accent-red)]">@{venue.instagramHandle}</span>
                <span className="text-[var(--ink-dim)]">{venue.doorStyle}</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
