import React, { useState } from 'react';
import { CalendarPlus, Compass, Download, Send, Trash2, X } from 'lucide-react';
import type { UndergroundEvent, Venue } from '../types/domain.ts';
import { downloadEventsIcs, formatShortPosterDate } from '../lib/dateUtils.ts';
import {
  buildNightRouteXShareUrl,
  exportNightRoutePng,
} from '../lib/risographExport.ts';

interface NightRouteDrawerProps {
  open: boolean;
  savedEvents: UndergroundEvent[];
  venueMap: Map<string, Venue>;
  onRemove: (eventId: string) => void;
  onOpenEvent: (event: UndergroundEvent) => void;
  onClose: () => void;
}

export const NightRouteDrawer: React.FC<NightRouteDrawerProps> = ({
  open,
  savedEvents,
  venueMap,
  onRemove,
  onOpenEvent,
  onClose,
}) => {
  const [exportingPng, setExportingPng] = useState(false);

  if (!open) return null;

  const sorted = [...savedEvents].sort((a, b) => {
    const dc = a.date.localeCompare(b.date);
    return dc !== 0 ? dc : (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
  });

  const totalCost = sorted.reduce((acc, ev) => acc + (ev.priceAmount ?? 0), 0);
  const sides = new Set(
    sorted.map((ev) => venueMap.get(ev.venueId)?.side).filter(Boolean)
  );
  const crossesBosphorus = sides.size > 1;
  const xRouteShareUrl = buildNightRouteXShareUrl(sorted, venueMap);

  const handleDownloadRoutePng = async () => {
    setExportingPng(true);
    try {
      await exportNightRoutePng(sorted, venueMap);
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
      aria-label="Gece Rotam"
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l-2 border-[var(--border-strong)] bg-[var(--bg)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-2 border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[var(--accent-red)]" />
            <h3 className="font-display text-2xl font-black uppercase">
              GECE ROTAM ({sorted.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer border border-[var(--border-strong)] p-1.5 hover:border-[var(--accent-red)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {sorted.length === 0 ? (
            <div className="border-2 border-dashed border-[var(--border-strong)] p-8 text-center">
              <div className="font-display text-2xl font-black uppercase">ROTA BOŞ</div>
              <p className="mt-2 font-mono-tech text-xs text-[var(--ink-muted)]">
                Programdaki herhangi bir etkinliğin yanındaki yer imi butonuna basarak gece
                rotanı oluştur ve tek tıkla takvimine aktar.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {crossesBosphorus && (
                <div className="border border-[var(--accent-red)] bg-[var(--bg-card)] px-3 py-2 font-mono-tech text-[11px] text-[var(--accent-red)]">
                  ⚡ Yaka geçişi tespit edildi (Avrupa ↔ Anadolu) — son vapur ve Marmaray saatine
                  dikkat!
                </div>
              )}

              {sorted.map((ev, index) => {
                const venue = venueMap.get(ev.venueId);
                const d = formatShortPosterDate(ev.date);
                return (
                  <div
                    key={ev.id}
                    className="relative border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenEvent(ev);
                        }}
                        className="min-w-0 flex-1 cursor-pointer text-left"
                      >
                        <div className="font-mono-tech text-[10px] font-bold text-[var(--accent-red)] uppercase">
                          DURAK 0{index + 1} // {d.dayNum} {d.monthShort}
                          {ev.startTime ? ` · ${ev.startTime}` : ''}
                        </div>
                        <div className="font-display mt-0.5 truncate text-xl font-black uppercase hover:text-[var(--accent-red)]">
                          {ev.title}
                        </div>
                        <div className="mt-1 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                          {venue?.name} ({venue?.neighborhood}) · {ev.priceLabel}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(ev.id)}
                        title="Rotadan çıkar"
                        className="cursor-pointer border border-[var(--border)] p-1.5 text-[var(--ink-muted)] hover:border-[var(--accent-red)] hover:text-[var(--accent-red)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {sorted.length > 0 && (
          <div className="space-y-3 border-t-2 border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5">
            <div className="flex items-center justify-between font-mono-tech text-xs">
              <span className="text-[var(--ink-muted)]">TAHMİNİ KAPI BÜTÇESİ</span>
              <span className="font-bold text-[var(--accent-acid)]">
                {totalCost > 0 ? `~${totalCost}₺` : 'ÜCRETSİZ / BAĞIŞ'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => downloadEventsIcs(sorted, venueMap, 'altkat-gece-rotam.ics')}
              className="flex w-full cursor-pointer items-center justify-center gap-2 border-2 border-[var(--accent-red)] bg-[var(--accent-red)] px-4 py-3 font-mono-tech text-xs font-bold tracking-wider text-[#0A0A09] uppercase transition hover:opacity-90"
            >
              <CalendarPlus className="h-4 w-4" />
              TÜM ROTAYI TAKVİME İNDİR (.ICS)
            </button>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={xRouteShareUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 border-2 border-[var(--paper)] bg-[var(--paper)] px-3 py-2.5 font-mono-tech text-[11px] font-bold tracking-wider text-[var(--paper-ink)] uppercase transition hover:border-[var(--accent-acid)] hover:bg-[var(--accent-acid)] hover:text-[#0A0A09]"
              >
                <Send className="h-3.5 w-3.5" />
                X&apos;TE PAYLAŞ
              </a>
              <button
                type="button"
                onClick={handleDownloadRoutePng}
                disabled={exportingPng}
                className="flex cursor-pointer items-center justify-center gap-1.5 border-2 border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2.5 font-mono-tech text-[11px] font-bold tracking-wider text-[var(--ink)] uppercase transition hover:border-[var(--accent-acid)] hover:text-[var(--accent-acid)] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" />
                {exportingPng ? 'HAZIRLANIYOR...' : 'ROTA PNG İNDİR'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
