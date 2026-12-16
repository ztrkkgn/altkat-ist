import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  CalendarPlus,
  Check,
  Clock,
  Download,
  ExternalLink,
  Instagram,
  MapPin,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  ENTRY_POLICY_LABELS,
  type UndergroundEvent,
  type Venue,
} from '../types/domain.ts';
import {
  downloadEventsIcs,
  formatDayGroupHeading,
  formatRelativeHours,
} from '../lib/dateUtils.ts';
import {
  buildEventXShareUrl,
  exportEventRisoPosterPng,
} from '../lib/risographExport.ts';
import { RisoPoster } from './RisoPoster.tsx';

interface EventDetailDrawerProps {
  event: UndergroundEvent | null;
  venue?: Venue;
  todayIso: string;
  isSaved: boolean;
  onToggleSave: (eventId: string) => void;
  onClose: () => void;
  venueMap: Map<string, Venue>;
}

export const EventDetailDrawer: React.FC<EventDetailDrawerProps> = ({
  event,
  venue,
  todayIso,
  isSaved,
  onToggleSave,
  onClose,
  venueMap,
}) => {
  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => {
    if (!event) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [event, onClose]);

  if (!event) return null;

  const dayMeta = formatDayGroupHeading(event.date, todayIso);
  const catMeta = CATEGORY_META[event.category];
  const xShareUrl = buildEventXShareUrl(event, venue);
  const mapsUrl = venue
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${venue.name} ${venue.address} İstanbul`
      )}`
    : undefined;

  const handleDownloadPoster = async () => {
    setExportingPng(true);
    try {
      await exportEventRisoPosterPng(event, venue);
    } finally {
      setExportingPng(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={event.title}
    >
      <div
        className="relative flex h-full w-full max-w-2xl flex-col overflow-y-auto border-l-2 border-[var(--border-strong)] bg-[var(--bg)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b-2 border-[var(--border-strong)] bg-[var(--bg)] px-5 py-3">
          <div className="flex items-center gap-2 font-mono-tech text-xs">
            <span className="bg-[var(--accent-red)] px-2 py-0.5 font-bold text-[#0A0A09]">
              {dayMeta.badge}
            </span>
            <span className="text-[var(--ink-muted)]">{dayMeta.full}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex cursor-pointer items-center gap-1 border border-[var(--border-strong)] px-2.5 py-1 font-mono-tech text-xs font-bold hover:border-[var(--accent-red)] hover:text-[var(--accent-red)]"
          >
            KAPAT <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-6 p-5 sm:p-6">
          {/* Risograph Flyer */}
          <RisoPoster event={event} venue={venue} />

          {/* Action Buttons */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onToggleSave(event.id)}
              className={`flex cursor-pointer items-center justify-center gap-2 border-2 px-4 py-2.5 font-mono-tech text-xs font-bold tracking-wider uppercase transition ${
                isSaved
                  ? 'border-[var(--accent-acid)] bg-[var(--accent-acid)] text-[#0A0A09]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--ink)] hover:border-[var(--ink)]'
              }`}
            >
              {isSaved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
              {isSaved ? 'ROTAMDA KAYITLI' : 'GECE ROTAMA EKLE'}
            </button>

            <button
              type="button"
              onClick={() =>
                downloadEventsIcs([event], venueMap, `altkat-${event.venueId}-${event.date}.ics`)
              }
              className="flex cursor-pointer items-center justify-center gap-2 border-2 border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-2.5 font-mono-tech text-xs font-bold tracking-wider uppercase transition hover:border-[var(--accent-red)] hover:text-[var(--accent-red)]"
            >
              <CalendarPlus className="h-4 w-4" />
              TAKVİME EKLE (.ICS)
            </button>

            <a
              href={event.source.postUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 border-2 border-[var(--accent-red)] bg-[var(--accent-red)] px-4 py-2.5 font-mono-tech text-xs font-bold tracking-wider text-[#0A0A09] uppercase transition hover:opacity-90"
            >
              <Instagram className="h-4 w-4" />@{event.source.handle}
            </a>
          </div>

          {/* X Viral Share & Risograph PNG Download Bar */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleDownloadPoster}
              disabled={exportingPng}
              className="flex cursor-pointer items-center justify-center gap-2 border-2 border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2.5 font-mono-tech text-xs font-bold tracking-wider text-[var(--ink)] uppercase transition hover:border-[var(--accent-acid)] hover:text-[var(--accent-acid)] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {exportingPng ? 'PNG HAZIRLANIYOR...' : 'AFİŞİ PNG İNDİR (1080×1350)'}
            </button>

            <a
              href={xShareUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 border-2 border-[var(--paper)] bg-[var(--paper)] px-4 py-2.5 font-mono-tech text-xs font-bold tracking-wider text-[var(--paper-ink)] uppercase transition hover:border-[var(--accent-acid)] hover:bg-[var(--accent-acid)] hover:text-[#0A0A09]"
            >
              <Send className="h-3.5 w-3.5" />
              X&apos;TE PAYLAŞ (@ALTKATIST)
            </a>
          </div>

          {/* Key Metadata Matrix */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="border border-[var(--border)] bg-[var(--bg-card)] p-3">
              <div className="font-mono-tech text-[10px] text-[var(--ink-dim)] uppercase">
                KAPI / SAHNE
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-mono-tech text-sm font-bold">
                <Clock className="h-3.5 w-3.5 text-[var(--accent-red)]" />
                {event.doorsTime && event.startTime && event.doorsTime !== event.startTime
                  ? `${event.doorsTime} / ${event.startTime}`
                  : event.startTime || 'SAAT AFİŞTE'}
              </div>
            </div>

            <div className="border border-[var(--border)] bg-[var(--bg-card)] p-3">
              <div className="font-mono-tech text-[10px] text-[var(--ink-dim)] uppercase">
                GİRİŞ POLİTİKASI
              </div>
              <div className="mt-1 font-mono-tech text-sm font-bold text-[var(--accent-red)]">
                {event.priceLabel}
              </div>
              <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                {ENTRY_POLICY_LABELS[event.entryPolicy]}
              </div>
            </div>

            <div className="border border-[var(--border)] bg-[var(--bg-card)] p-3">
              <div className="font-mono-tech text-[10px] text-[var(--ink-dim)] uppercase">
                YERALTI SKORU
              </div>
              <div className="mt-1 flex items-center gap-1 font-mono-tech text-sm font-bold">
                <ShieldCheck className="h-4 w-4 text-[var(--accent-acid)]" />
                {event.undergroundScore}/100
              </div>
              <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                Ana akım dışı bağımsız
              </div>
            </div>

            <div className="border border-[var(--border)] bg-[var(--bg-card)] p-3">
              <div className="font-mono-tech text-[10px] text-[var(--ink-dim)] uppercase">
                DİSİPLİN
              </div>
              <div className="mt-1 font-mono-tech text-sm font-bold uppercase">
                {catMeta.shortLabel}
              </div>
              <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                Kapasite ~{venue?.capacity ?? 100}
              </div>
            </div>
          </div>

          {/* Venue Details */}
          {venue && (
            <div className="border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-mono-tech text-[10px] tracking-widest text-[var(--ink-muted)] uppercase">
                    MEKAN DOSYASI // {venue.neighborhood}
                  </div>
                  <h4 className="font-display text-2xl font-black uppercase">{venue.name}</h4>
                </div>
                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 border border-[var(--border-strong)] px-2.5 py-1 font-mono-tech text-[11px] font-bold hover:border-[var(--accent-red)]"
                  >
                    HARİTADA AÇ <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <p className="mt-2 text-sm text-[var(--ink-muted)]">{venue.vibe}</p>
              <div className="mt-3 flex items-center gap-1.5 font-mono-tech text-xs text-[var(--ink)]">
                <MapPin className="h-3.5 w-3.5 text-[var(--accent-red)]" />
                {venue.address}
              </div>
            </div>
          )}

          {/* Instagram Source Provenance & NLP Signals */}
          <div className="border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
              <div className="flex items-center gap-2 font-mono-tech text-xs font-bold uppercase">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-red)]" />
                INSTAGRAM KAYNAK İZİ & OTOMATİK AYRIŞTIRMA
              </div>
              <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                GÜVEN: %{event.confidence} · {formatRelativeHours(event.source.postedAt)}
              </span>
            </div>

            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap border border-[var(--border)] bg-[var(--bg)] p-3 font-mono-tech text-xs leading-relaxed text-[var(--ink-muted)]">
              {event.source.rawCaption}
            </pre>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {event.source.extractedSignals.map((sig) => (
                <span
                  key={sig}
                  className="border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono-tech text-[10px]"
                >
                  ✓ {sig}
                </span>
              ))}
              {event.needsPosterOcr && (
                <span className="bg-[var(--accent-red)] px-2 py-0.5 font-mono-tech text-[10px] font-bold text-[#0A0A09]">
                  ! AFİŞ OCR KUYRUĞUNDA
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
