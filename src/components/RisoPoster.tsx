import React from 'react';
import { CATEGORY_META, type PosterPattern, type PosterTheme, type UndergroundEvent, type Venue } from '../types/domain.ts';
import { formatShortPosterDate } from '../lib/dateUtils.ts';

interface RisoPosterProps {
  event: UndergroundEvent;
  venue?: Venue;
  compact?: boolean;
  className?: string;
}

const THEME_PALETTES: Record<
  PosterTheme,
  {
    bg: string;
    fg: string;
    accent: string;
    accentFg: string;
    stroke: string;
    subInk: string;
  }
> = {
  vermilion: {
    bg: '#FF2E17',
    fg: '#0A0A09',
    accent: '#EDE8DC',
    accentFg: '#0A0A09',
    stroke: 'rgba(10,10,9,0.28)',
    subInk: '#1A0A08',
  },
  acid: {
    bg: '#D4FF00',
    fg: '#0A0A09',
    accent: '#0A0A09',
    accentFg: '#D4FF00',
    stroke: 'rgba(10,10,9,0.24)',
    subInk: '#1E2400',
  },
  xerox: {
    bg: '#EDE8DC',
    fg: '#0A0A09',
    accent: '#FF2E17',
    accentFg: '#EDE8DC',
    stroke: 'rgba(10,10,9,0.22)',
    subInk: '#383630',
  },
  cobalt: {
    bg: '#1638B8',
    fg: '#EDE8DC',
    accent: '#D4FF00',
    accentFg: '#0A0A09',
    stroke: 'rgba(237,232,220,0.25)',
    subInk: '#CBD7FF',
  },
  amber: {
    bg: '#F08C00',
    fg: '#0A0A09',
    accent: '#0A0A09',
    accentFg: '#EDE8DC',
    stroke: 'rgba(10,10,9,0.24)',
    subInk: '#241400',
  },
  invert: {
    bg: '#141412',
    fg: '#EDE8DC',
    accent: '#FF2E17',
    accentFg: '#EDE8DC',
    stroke: 'rgba(237,232,220,0.18)',
    subInk: '#B5B0A4',
  },
};

function PatternBackdrop({
  pattern,
  stroke,
  idSuffix,
}: {
  pattern: PosterPattern;
  stroke: string;
  idSuffix: string;
}) {
  const patId = `riso-pat-${pattern}-${idSuffix}`;

  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        {pattern === 'halftone' && (
          <pattern id={patId} width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="3" r="1.4" fill={stroke} />
            <circle cx="9" cy="9" r="0.9" fill={stroke} />
          </pattern>
        )}
        {pattern === 'diagonal' && (
          <pattern
            id={patId}
            width="16"
            height="16"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(35)"
          >
            <line x1="0" y1="0" x2="0" y2="16" stroke={stroke} strokeWidth="2" />
          </pattern>
        )}
        {pattern === 'grid' && (
          <pattern id={patId} width="22" height="22" patternUnits="userSpaceOnUse">
            <path d="M 22 0 L 0 0 0 22" fill="none" stroke={stroke} strokeWidth="1" />
          </pattern>
        )}
        {pattern === 'waves' && (
          <pattern id={patId} width="40" height="16" patternUnits="userSpaceOnUse">
            <path
              d="M0 8 Q10 1 20 8 T40 8"
              fill="none"
              stroke={stroke}
              strokeWidth="1.5"
            />
          </pattern>
        )}
        {pattern === 'crosshair' && (
          <pattern id={patId} width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M14 9 V19 M9 14 H19" stroke={stroke} strokeWidth="1.2" />
          </pattern>
        )}
        {pattern === 'stripes' && (
          <pattern id={patId} width="10" height="10" patternUnits="userSpaceOnUse">
            <rect width="10" height="2" fill={stroke} />
          </pattern>
        )}
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patId})`} />
      {/* Bold geometric Risograph overprint motif */}
      <circle
        cx="86%"
        cy="22%"
        r="64"
        fill="none"
        stroke={stroke}
        strokeWidth="2.5"
        strokeDasharray="6 4"
      />
      <line
        x1="0"
        y1="78%"
        x2="100%"
        y2="78%"
        stroke={stroke}
        strokeWidth="1.5"
      />
    </svg>
  );
}

export const RisoPoster: React.FC<RisoPosterProps> = ({
  event,
  venue,
  compact = false,
  className = '',
}) => {
  const palette = THEME_PALETTES[event.posterTheme] ?? THEME_PALETTES.vermilion;
  const dateParts = formatShortPosterDate(event.date);
  const catMeta = CATEGORY_META[event.category];
  const safeId = event.id.replace(/[^a-z0-9]/gi, '').slice(0, 14);

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden border-2 border-[var(--border-strong)] select-none ${
        compact ? 'min-h-[270px] p-4' : 'min-h-[340px] p-5'
      } ${className}`}
      style={{ backgroundColor: palette.bg, color: palette.fg }}
    >
      <PatternBackdrop
        pattern={event.posterPattern}
        stroke={palette.stroke}
        idSuffix={safeId}
      />

      {/* Crop marks */}
      <span
        className="pointer-events-none absolute top-1.5 left-1.5 h-2.5 w-2.5 border-t-2 border-l-2"
        style={{ borderColor: palette.fg }}
      />
      <span
        className="pointer-events-none absolute top-1.5 right-1.5 h-2.5 w-2.5 border-t-2 border-r-2"
        style={{ borderColor: palette.fg }}
      />
      <span
        className="pointer-events-none absolute bottom-1.5 left-1.5 h-2.5 w-2.5 border-b-2 border-l-2"
        style={{ borderColor: palette.fg }}
      />
      <span
        className="pointer-events-none absolute right-1.5 bottom-1.5 h-2.5 w-2.5 border-r-2 border-b-2"
        style={{ borderColor: palette.fg }}
      />

      {/* Top Strip: Date Stamp + Category Stencil */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div
          className="inline-flex items-baseline gap-1.5 px-2 py-1 font-mono-tech text-xs font-bold tracking-wider uppercase"
          style={{ backgroundColor: palette.accent, color: palette.accentFg }}
        >
          <span className="font-display text-xl leading-none font-black">
            {dateParts.dayNum}
          </span>
          <span>
            {dateParts.monthShort} · {dateParts.weekdayShort}
          </span>
          {event.startTime && <span className="opacity-70">/ {event.startTime}</span>}
        </div>

        <div className="flex flex-col items-end gap-1">
          <span
            className="border px-1.5 py-0.5 font-mono-tech text-[10px] font-bold tracking-widest uppercase"
            style={{ borderColor: palette.fg }}
          >
            {catMeta.code} // {catMeta.shortLabel}
          </span>
          {event.extractionMethod === 'hybrid' && (
            <span
              className="px-1.5 py-0.5 font-mono-tech text-[9px] font-bold tracking-wider uppercase"
              style={{ backgroundColor: palette.fg, color: palette.bg }}
            >
              OCR+NLP
            </span>
          )}
        </div>
      </div>

      {/* Center Headline Typography */}
      <div className="relative z-10 my-4 flex flex-col gap-2">
        <h3
          className={`font-display leading-[0.92] font-black tracking-tight uppercase ${
            compact ? 'text-[1.95rem]' : 'text-[2.45rem]'
          }`}
        >
          {event.title}
        </h3>

        {event.lineup.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {event.lineup.slice(0, 4).map((act) => (
              <span
                key={act}
                className="border px-1.5 py-0.5 font-mono-tech text-[11px] font-semibold"
                style={{
                  borderColor: palette.stroke,
                  backgroundColor: 'rgba(0,0,0,0.08)',
                }}
              >
                {act}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Flyer Footer: Venue, Price Stamp & IG Handle */}
      <div className="relative z-10 flex items-end justify-between gap-2 pt-2">
        <div className="min-w-0">
          <div className="font-display truncate text-xl leading-none font-extrabold tracking-wide uppercase">
            {venue?.name ?? event.venueId}
          </div>
          <div
            className="mt-1 truncate font-mono-tech text-[10px] tracking-wider uppercase"
            style={{ color: palette.subInk }}
          >
            {venue ? `${venue.neighborhood} · @${venue.instagramHandle}` : `@${event.source.handle}`}
          </div>
        </div>

        {/* Slanted Rubber Entry Stamp */}
        <div
          className="shrink-0 -rotate-3 border-2 px-2 py-1 font-mono-tech text-[11px] font-bold tracking-wider uppercase"
          style={{
            borderColor: palette.fg,
            backgroundColor: palette.accent,
            color: palette.accentFg,
          }}
        >
          {event.priceLabel}
        </div>
      </div>
    </div>
  );
};
