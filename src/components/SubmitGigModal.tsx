import React, { useMemo, useState } from 'react';
import { Check, Copy, Plus, Send, X } from 'lucide-react';
import {
  CATEGORY_META,
  type EntryPolicyType,
  type EventCategory,
  type UndergroundEvent,
  type Venue,
} from '../types/domain.ts';
import { pickPosterStyle } from '../lib/captionParser.ts';
import { buildSubmitGigXShareUrl } from '../lib/risographExport.ts';
import { RisoPoster } from './RisoPoster.tsx';

interface SubmitGigModalProps {
  open: boolean;
  venues: Venue[];
  todayIso: string;
  onClose: () => void;
  onSubmitEvent: (event: UndergroundEvent) => void;
}

export const SubmitGigModal: React.FC<SubmitGigModalProps> = ({
  open,
  venues,
  todayIso,
  onClose,
  onSubmitEvent,
}) => {
  const [title, setTitle] = useState('BODRUMDA NOISE & POST-PUNK GECESİ');
  const [venueId, setVenueId] = useState(venues[0]?.id ?? 'arkaoda');
  const [category, setCategory] = useState<EventCategory>('canli-muzik');
  const [date, setDate] = useState(todayIso);
  const [startTime, setStartTime] = useState('21:30');
  const [entryPolicy, setEntryPolicy] = useState<EntryPolicyType>('door-cash');
  const [priceText, setPriceText] = useState('220');
  const [lineupInput, setLineupInput] = useState('Kör Sinyal, Paslı Tel');
  const [instagramUrl, setInstagramUrl] = useState('https://www.instagram.com/arkaoda/');
  const [notes, setNotes] = useState('Sadece kapıda nakit, ön satış yok. Erken gelin.');
  const [copiedJson, setCopiedJson] = useState(false);

  const selectedVenue = venues.find((v) => v.id === venueId) ?? venues[0];

  const previewEvent = useMemo<UndergroundEvent>(() => {
    const cleanPrice = Number(priceText) || null;
    let priceLabel = 'KAPIDA GİRİŞ';
    if (entryPolicy === 'free') priceLabel = 'ÜCRETSİZ';
    else if (entryPolicy === 'donation') priceLabel = 'BAĞIŞ USULÜ';
    else if (entryPolicy === 'dm-list')
      priceLabel = cleanPrice ? `DM LİSTE / ${cleanPrice}₺` : 'DM İSİM LİSTESİ';
    else if (entryPolicy === 'suspended-ticket')
      priceLabel = cleanPrice ? `ASKIDA / ${cleanPrice}₺` : 'ASKIDA BİLET';
    else if (cleanPrice) priceLabel = `KAPIDA ${cleanPrice}₺`;

    const style = pickPosterStyle(category, `${venueId}-${title}-${date}`);
    const lineup = lineupInput
      .split(/[,+]/)
      .map((s) => s.trim())
      .filter(Boolean);

    return {
      id: `diy-${venueId}-${date}-${Date.now().toString(36).slice(-4)}`,
      venueId,
      title: title.trim() || 'BAĞIMSIZ GECE PROGRAMI',
      lineup,
      category,
      tags: ['diy-topluluk', selectedVenue?.neighborhood.toLowerCase() ?? 'istanbul'],
      date,
      startTime,
      entryPolicy,
      priceLabel,
      priceAmount: entryPolicy === 'free' ? 0 : cleanPrice,
      description: notes.trim(),
      undergroundScore: 95,
      confidence: 100,
      extractionMethod: 'community-submit',
      needsPosterOcr: false,
      posterTheme: style.posterTheme,
      posterPattern: style.posterPattern,
      source: {
        platform: 'community',
        handle: selectedVenue?.instagramHandle ?? 'altkat_ist',
        postUrl: instagramUrl || `https://www.instagram.com/${selectedVenue?.instagramHandle ?? ''}/`,
        shortcode: 'DIY',
        postedAt: new Date().toISOString(),
        rawCaption: `${title}\n${date} ${startTime}\n${lineupInput}\n${notes}`,
        extractedSignals: ['Topluluk DIY bildirimi'],
      },
    };
  }, [
    category,
    date,
    entryPolicy,
    instagramUrl,
    lineupInput,
    notes,
    priceText,
    selectedVenue,
    startTime,
    title,
    venueId,
  ]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitEvent(previewEvent);
    onClose();
  };

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(JSON.stringify(previewEvent, null, 2));
    setCopiedJson(true);
    window.setTimeout(() => setCopiedJson(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Etkinlik Düşür"
    >
      <div
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto border-2 border-[var(--border-strong)] bg-[var(--bg)] brutal-shadow-red"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b-2 border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-3">
          <div>
            <div className="font-mono-tech text-[10px] tracking-[0.2em] text-[var(--accent-red)] uppercase">
              // TOPLULUK & DIY BİLDİRİMİ
            </div>
            <h3 className="font-display text-2xl font-black uppercase">
              RADARA ETKİNLİK DÜŞÜR (ANA AKIM & ARENA HARİÇ)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer border border-[var(--border-strong)] p-1.5 hover:border-[var(--accent-red)] hover:text-[var(--accent-red)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 p-5 md:grid-cols-12">
          <div className="space-y-3.5 md:col-span-7">
            <div>
              <label className="block font-mono-tech text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                ETKİNLİK BAŞLIĞI
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 text-sm font-bold text-[var(--ink)] focus:border-[var(--accent-red)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-mono-tech text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  MEKAN
                </label>
                <select
                  value={venueId}
                  onChange={(e) => setVenueId(e.target.value)}
                  className="mt-1 w-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 font-mono-tech text-xs text-[var(--ink)] focus:border-[var(--accent-red)] focus:outline-none"
                >
                  {venues.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.neighborhood})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono-tech text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  DİSİPLİN / SAHNE
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as EventCategory)}
                  className="mt-1 w-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 font-mono-tech text-xs text-[var(--ink)] focus:border-[var(--accent-red)] focus:outline-none"
                >
                  {(Object.keys(CATEGORY_META) as EventCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_META[cat].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label className="block font-mono-tech text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  TARİH
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 w-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 font-mono-tech text-xs text-[var(--ink)] focus:border-[var(--accent-red)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono-tech text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  SAAT
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1 w-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 font-mono-tech text-xs text-[var(--ink)] focus:border-[var(--accent-red)] focus:outline-none"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block font-mono-tech text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  ÜCRET (₺)
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={entryPolicy === 'free'}
                  value={entryPolicy === 'free' ? '0' : priceText}
                  onChange={(e) => setPriceText(e.target.value)}
                  className="mt-1 w-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 font-mono-tech text-xs text-[var(--ink)] disabled:opacity-40 focus:border-[var(--accent-red)] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-mono-tech text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  KAPI POLİTİKASI
                </label>
                <select
                  value={entryPolicy}
                  onChange={(e) => setEntryPolicy(e.target.value as EntryPolicyType)}
                  className="mt-1 w-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 font-mono-tech text-xs text-[var(--ink)] focus:border-[var(--accent-red)] focus:outline-none"
                >
                  <option value="door-cash">Sadece Kapıda Nakit/Kart</option>
                  <option value="free">Giriş Ücretsiz</option>
                  <option value="suspended-ticket">Askıda Bilet Var</option>
                  <option value="donation">Bağış / Dayanışma Usulü</option>
                  <option value="dm-list">DM İsim Listesi</option>
                </select>
              </div>
              <div>
                <label className="block font-mono-tech text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  LINE-UP / EKİP (VİRGÜLLE)
                </label>
                <input
                  type="text"
                  value={lineupInput}
                  onChange={(e) => setLineupInput(e.target.value)}
                  className="mt-1 w-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 font-mono-tech text-xs text-[var(--ink)] focus:border-[var(--accent-red)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono-tech text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                INSTAGRAM GÖNDERİ / HESAP LİNKİ
              </label>
              <input
                type="url"
                value={instagramUrl}
                onChange={(e) => setInstagramUrl(e.target.value)}
                className="mt-1 w-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 font-mono-tech text-xs text-[var(--ink)] focus:border-[var(--accent-red)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono-tech text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                KISA NOT / KAPI BİLGİSİ
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--accent-red)] focus:outline-none"
              />
            </div>
          </div>

          {/* Live Risograph Flyer Preview */}
          <div className="flex flex-col justify-between space-y-4 md:col-span-5">
            <div>
              <div className="mb-2 font-mono-tech text-[10px] tracking-widest text-[var(--ink-muted)] uppercase">
                CANLI RİSOGRAPH AFİŞ ÖNİZLEME
              </div>
              <RisoPoster event={previewEvent} venue={selectedVenue} compact />
            </div>

            <div className="space-y-2">
              <button
                type="submit"
                className="flex w-full cursor-pointer items-center justify-center gap-2 border-2 border-[var(--accent-red)] bg-[var(--accent-red)] px-4 py-3 font-mono-tech text-xs font-bold tracking-wider text-[#0A0A09] uppercase transition hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                RADARA ANINDA YAYINLA
              </button>
              <a
                href={buildSubmitGigXShareUrl(previewEvent, selectedVenue)}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2 border-2 border-[var(--paper)] bg-[var(--paper)] px-4 py-2.5 font-mono-tech text-[11px] font-bold tracking-wider text-[var(--paper-ink)] uppercase transition hover:border-[var(--accent-acid)] hover:bg-[var(--accent-acid)] hover:text-[#0A0A09]"
              >
                <Send className="h-3.5 w-3.5" />
                X&apos;TE @ALTKATIST&apos;İ ETİKETLEYİP DÜŞÜR
              </a>
              <button
                type="button"
                onClick={handleCopyJson}
                className="flex w-full cursor-pointer items-center justify-center gap-2 border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-2 font-mono-tech text-[11px] font-bold uppercase hover:border-[var(--ink)]"
              >
                {copiedJson ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedJson
                  ? 'JSON KOPYALANDI (PR İÇİN HAZIR)'
                  : 'GITHUB PR İÇİN JSON KOPYALA'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
