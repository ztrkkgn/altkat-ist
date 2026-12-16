import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  AtSign,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Plus,
  Radio,
  Send,
  ShieldAlert,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type { SyncReport, UndergroundEvent, Venue } from '../types/domain.ts';
import { parseSocialPostToEvent } from '../lib/captionParser.ts';
import { formatRelativeHours } from '../lib/dateUtils.ts';
import {
  composeDigestThread,
  selectStandoutEvents,
  type DigestMode,
} from '../lib/tweetDigest.ts';
import {
  exportDigestSummaryPng,
  generateDigestSummaryDataUrl,
} from '../lib/risographExport.ts';
import { RisoPoster } from './RisoPoster.tsx';

interface ScraperLabProps {
  venues: Venue[];
  events: UndergroundEvent[];
  todayIso: string;
  syncReport: SyncReport | null;
  onPublishParsedEvent: (event: UndergroundEvent) => void;
}

const SAMPLE_CAPTIONS: Array<{
  label: string;
  venueId: string;
  caption: string;
}> = [
  {
    label: 'Kadıköy Post-Punk',
    venueId: 'arkaoda',
    caption: `⚡ KADİFE SOKAK YERALTI: SİS VE KÜL + KARANLIK ODA (CANLI)
Bu gece üst katta Kadıköy post-punk ve coldwave buluşması!
Kapı açılış: 21:00 / Sahne: 22:00
After vinyl set: @gece_plak 00:30 - 03:30
Sadece kapıda nakit 240 TL. #arkaoda #postpunk #kadikoy`,
  },
  {
    label: 'Beyoğlu Bağımsız Tiyatro',
    venueId: 'kumbaraci50',
    caption: `🎭 YARIN AKŞAM: DUVARIN ARDINDAKİ SES (Tek Perde Prömiyer)
Yarın Kumbaracı50 black-box sahnede 90 kişilik yakın mesafe bağımsız tiyatro.
Oyuncular: @sila_sahne, @kerem_o
Kapı: 20:00 / Oyun: 20:30
Mekan gişesi 300 TL — öğrenciler için askıda bilet mevcut! #tiyatro #beyoglu`,
  },
  {
    label: 'Afişte Program (OCR Tetikle)',
    venueId: 'noh-extended',
    caption: `🎛️ Haftalık programımız geldi! Detaylar afişte, lineup görselde 👆 kaydır!
Cumartesi 23:00 - 05:00 · DM'den isim yazdır · 250 TL
Modüler synth ve leftfield techno gecesi. #nohextended`,
  },
  {
    label: 'Mainstream Spam Testi (Red)',
    venueId: 'the-wall-kadikoy',
    caption: `Sponsorlu: Volkswagen Arena büyük gala sponsor gecesi! Biletix VIP loca rezervasyon 6500 TL. Passo kombine fırsatını kaçırma!`,
  },
];

export const ScraperLab: React.FC<ScraperLabProps> = ({
  venues,
  events,
  todayIso,
  syncReport,
  onPublishParsedEvent,
}) => {
  const [selectedVenueId, setSelectedVenueId] = useState<string>(venues[0]?.id ?? 'arkaoda');
  const [captionInput, setCaptionInput] = useState<string>(SAMPLE_CAPTIONS[0].caption);
  const [publishedFlash, setPublishedFlash] = useState<string | null>(null);
  const [digestMode, setDigestMode] = useState<DigestMode>('weekly');
  const [tagVenueXHandles, setTagVenueXHandles] = useState(true);
  const [copiedTweetIdx, setCopiedTweetIdx] = useState<number | null>(null);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(null);
  const [exportingDigestPng, setExportingDigestPng] = useState(false);

  const selectedVenue =
    venues.find((v) => v.id === selectedVenueId) ?? venues[0];

  const liveDigest = useMemo(() => {
    const ranked = selectStandoutEvents(events, venues, {
      mode: digestMode,
      todayIso,
      maxEvents: digestMode === 'tonight' ? 4 : 6,
    });
    return composeDigestThread(ranked, {
      mode: digestMode,
      asThread: digestMode === 'weekly',
      tagVenueXHandles,
    });
  }, [digestMode, events, tagVenueXHandles, todayIso, venues]);

  useEffect(() => {
    let active = true;
    generateDigestSummaryDataUrl(liveDigest, venues)
      .then((url) => {
        if (active) setPosterPreviewUrl(url);
      })
      .catch(() => {
        if (active) setPosterPreviewUrl(null);
      });
    return () => {
      active = false;
    };
  }, [liveDigest, venues]);

  const handleDownloadDigestPng = async () => {
    setExportingDigestPng(true);
    try {
      await exportDigestSummaryPng(liveDigest, venues);
    } finally {
      setExportingDigestPng(false);
    }
  };

  const handleCopyTweet = async (text: string, idx: number) => {
    await navigator.clipboard.writeText(text);
    setCopiedTweetIdx(idx);
    window.setTimeout(() => setCopiedTweetIdx(null), 1800);
  };

  const liveParse = useMemo(() => {
    if (!selectedVenue || !captionInput.trim()) return null;
    return parseSocialPostToEvent(
      {
        id: `lab-${Date.now()}`,
        venueId: selectedVenue.id,
        platform: 'instagram',
        handle: selectedVenue.instagramHandle,
        postUrl: `https://www.instagram.com/${selectedVenue.instagramHandle}/`,
        shortcode: `LAB${Math.floor(1000 + Math.random() * 9000)}`,
        postedAt: new Date().toISOString(),
        caption: captionInput,
      },
      selectedVenue
    );
  }, [captionInput, selectedVenue]);

  const handlePublish = () => {
    if (!liveParse?.event) return;
    onPublishParsedEvent({
      ...liveParse.event,
      id: `${liveParse.event.id}-${Date.now().toString(36).slice(-4)}`,
    });
    setPublishedFlash(liveParse.event.title);
    window.setTimeout(() => setPublishedFlash(null), 3500);
  };

  return (
    <section className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[var(--border-strong)] pb-4">
        <div>
          <div className="font-mono-tech text-xs tracking-[0.2em] text-[var(--accent-red)] uppercase">
            // OTOMATİK SOSYAL MEDYA TARAMA MOTORU · CRON 6 SAATTE BİR
          </div>
          <h2 className="font-display mt-1 text-4xl leading-none font-black uppercase sm:text-5xl">
            INSTAGRAM TARAYICI & CANLI AYRIŞTIRMA LAB
          </h2>
        </div>
        {syncReport && (
          <div className="border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 font-mono-tech text-xs">
            <span className="text-[var(--ink-muted)]">ADAPTÖR: </span>
            <span className="font-bold text-[var(--accent-red)] uppercase">
              {syncReport.adapter}
            </span>
            <span className="mx-2 text-[var(--border-strong)]">|</span>
            <span className="text-[var(--ink-muted)]">SON TARAMA: </span>
            <span className="font-bold">{formatRelativeHours(syncReport.syncedAt)}</span>
          </div>
        )}
      </div>

      {/* Telemetry Summary Strip */}
      {syncReport && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            {
              label: 'İZLENEN IG HESABI',
              value: syncReport.totalVenues,
              sub: 'Küçük bağımsız mekan',
            },
            {
              label: 'TARANAN GÖNDERİ',
              value: syncReport.totalPostsScanned,
              sub: 'Son 6 saatlik akış',
            },
            {
              label: 'ÇIKARILAN ETKİNLİK',
              value: syncReport.totalEventsActive,
              sub: 'Aktif takvim kaydı',
              highlight: true,
            },
            {
              label: 'ELENEN ANA AKIM',
              value: syncReport.mainstreamFilteredOut,
              sub: 'Arena / VIP loca filtresi',
            },
            {
              label: 'ORT. NLP GÜVENİ',
              value: `%${syncReport.averageConfidence}`,
              sub: `${syncReport.posterOcrDetected} afiş OCR sinyali`,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`border-2 p-4 ${
                stat.highlight
                  ? 'border-[var(--accent-red)] bg-[var(--bg-card)] brutal-shadow-red'
                  : 'border-[var(--border-strong)] bg-[var(--bg-card)]'
              }`}
            >
              <div className="font-mono-tech text-[10px] tracking-widest text-[var(--ink-muted)] uppercase">
                {stat.label}
              </div>
              <div className="font-display mt-1 text-4xl leading-none font-black">
                {stat.value}
              </div>
              <div className="mt-1 font-mono-tech text-[11px] text-[var(--ink-dim)]">
                {stat.sub}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* LIVE INTERACTIVE CAPTION PARSER SANDBOX */}
      <div className="border-2 border-[var(--border-strong)] bg-[var(--bg-card)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-3">
          <div className="flex items-center gap-2 font-mono-tech text-xs font-bold uppercase">
            <Terminal className="h-4 w-4 text-[var(--accent-red)]" />
            CANLI TÜRKÇE INSTAGRAM CAPTION AYRIŞTIRICI (AYNI MOTOR CLI + WEB)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_CAPTIONS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setSelectedVenueId(sample.venueId);
                  setCaptionInput(sample.caption);
                }}
                className="cursor-pointer border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-1 font-mono-tech text-[10px] font-bold uppercase transition hover:border-[var(--accent-red)] hover:text-[var(--accent-red)]"
              >
                ÖRNEK: {sample.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-12">
          {/* Input side */}
          <div className="space-y-3 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="lab-venue"
                className="font-mono-tech text-xs font-bold tracking-wider text-[var(--ink-muted)] uppercase"
              >
                KAYNAK MEKAN HESABI
              </label>
              <select
                id="lab-venue"
                value={selectedVenueId}
                onChange={(e) => setSelectedVenueId(e.target.value)}
                className="border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-1.5 font-mono-tech text-xs font-bold text-[var(--ink)] focus:border-[var(--accent-red)] focus:outline-none"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    @{v.instagramHandle} — {v.name} ({v.neighborhood})
                  </option>
                ))}
              </select>
            </div>

            <label
              htmlFor="lab-caption"
              className="block font-mono-tech text-xs font-bold tracking-wider text-[var(--ink-muted)] uppercase"
            >
              INSTAGRAM GÖNDERİ METNİNİ YAPIŞTIR
            </label>
            <textarea
              id="lab-caption"
              rows={9}
              value={captionInput}
              onChange={(e) => setCaptionInput(e.target.value)}
              placeholder="Örn: Bu gece 21:30 üst katta post-punk gecesi! Kapıda 200 TL..."
              className="w-full border-2 border-[var(--border-strong)] bg-[var(--bg)] p-3.5 font-mono-tech text-xs leading-relaxed text-[var(--ink)] focus:border-[var(--accent-red)] focus:outline-none"
            />

            {liveParse?.event && (
              <div className="space-y-2 border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
                <div className="flex items-center justify-between font-mono-tech text-[11px] font-bold">
                  <span className="flex items-center gap-1.5 text-[var(--accent-acid)]">
                    <Sparkles className="h-3.5 w-3.5" />
                    NLP SİNYALLERİ ({liveParse.event.source.extractedSignals.length})
                  </span>
                  <span>
                    GÜVEN %{liveParse.event.confidence} · YERALTI {liveParse.event.undergroundScore}/100
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {liveParse.event.source.extractedSignals.map((sig) => (
                    <span
                      key={sig}
                      className="border border-[var(--border-strong)] bg-[var(--bg)] px-2 py-0.5 font-mono-tech text-[10px]"
                    >
                      ✓ {sig}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Live Output Preview */}
          <div className="flex flex-col justify-between space-y-4 lg:col-span-6">
            {liveParse?.rejectedReason ? (
              <div className="flex min-h-[280px] flex-col items-center justify-center border-2 border-[var(--accent-red)] bg-[var(--bg)] p-6 text-center">
                <ShieldAlert className="h-12 w-12 text-[var(--accent-red)]" />
                <h3 className="font-display mt-3 text-3xl font-black text-[var(--accent-red)] uppercase">
                  ANA AKIM FİLTRESİNE TAKILDI
                </h3>
                <p className="mt-2 max-w-md font-mono-tech text-xs text-[var(--ink-muted)]">
                  {liveParse.rejectedReason}
                </p>
                <p className="mt-3 border border-[var(--border)] px-3 py-1.5 font-mono-tech text-[11px] text-[var(--ink-dim)]">
                  ALTKAT yalnızca küçük/bağımsız mekanları alır; büyük arena ve VIP loca
                  paylaşımları otomatik elenir.
                </p>
              </div>
            ) : liveParse?.event ? (
              <>
                <RisoPoster event={liveParse.event} venue={selectedVenue} compact />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                    Tarih: <strong className="text-[var(--ink)]">{liveParse.event.date}</strong> ·
                    Saat:{' '}
                    <strong className="text-[var(--ink)]">{liveParse.event.startTime}</strong> ·{' '}
                    <strong className="text-[var(--accent-red)]">
                      {liveParse.event.priceLabel}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={handlePublish}
                    className="inline-flex cursor-pointer items-center gap-1.5 border-2 border-[var(--accent-red)] bg-[var(--accent-red)] px-4 py-2 font-mono-tech text-xs font-bold tracking-wider text-[#0A0A09] uppercase transition hover:opacity-90"
                  >
                    <Plus className="h-4 w-4" />
                    CANLI TAKVİME BAS
                  </button>
                </div>
                {publishedFlash && (
                  <div className="border border-[var(--accent-acid)] bg-[var(--bg-elevated)] px-3 py-2 font-mono-tech text-xs font-bold text-[var(--accent-acid)]">
                    ✓ &quot;{publishedFlash}&quot; ALTKAT radarına eklendi! Program sekmesinden
                    görebilirsin.
                  </div>
                )}
              </>
            ) : (
              <div className="flex min-h-[280px] items-center justify-center border border-dashed border-[var(--border-strong)] p-6 font-mono-tech text-xs text-[var(--ink-dim)]">
                Ayrıştırmak için bir Instagram gönderi metni yapıştırın.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AUTOMATED X (@AltKatIst) WEEKLY & TONIGHT DIGEST BOT PREVIEW */}
      <div className="border-2 border-[var(--border-strong)] bg-[var(--bg-card)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-3">
          <div className="flex items-center gap-2 font-mono-tech text-xs font-bold uppercase">
            <Send className="h-4 w-4 text-[var(--accent-acid)]" />
            X (@ALTKATIST) OTOMATİK DUYURU BOTU · PER 17:00 &amp; CUM 17:00 TRT
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[11px]">
            {(
              [
                ['weekly', 'HAFTALIK THREAD (PER)'],
                ['tonight', 'BU GECE ÖZETİ (CUM)'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setDigestMode(m)}
                className={`cursor-pointer border px-2.5 py-1 font-bold uppercase transition ${
                  digestMode === m
                    ? 'border-[var(--accent-red)] bg-[var(--accent-red)] text-[#0A0A09]'
                    : 'border-[var(--border-strong)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setTagVenueXHandles((v) => !v)}
              title="Doğrulanmış X hesabı olan mekanları manuel paylaşımda etiketle"
              className={`inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 font-bold uppercase transition ${
                tagVenueXHandles
                  ? 'border-[var(--accent-acid)] bg-[var(--accent-acid)] text-[#0A0A09]'
                  : 'border-[var(--border-strong)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <AtSign className="h-3 w-3" />
              MEKAN X ETİKETİ
            </button>
            <button
              type="button"
              onClick={handleDownloadDigestPng}
              disabled={exportingDigestPng}
              className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--paper)] bg-[var(--paper)] px-2.5 py-1 font-bold text-[var(--paper-ink)] uppercase transition hover:border-[var(--accent-acid)] hover:bg-[var(--accent-acid)] hover:text-[#0A0A09] disabled:opacity-60"
            >
              <Download className="h-3 w-3" />
              {exportingDigestPng ? 'PNG HAZIRLANIYOR...' : 'AFİŞ PNG İNDİR (1080×1350)'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            {liveDigest.tweets.map((tw) => (
              <div
                key={tw.index}
                className="border border-[var(--border-strong)] bg-[var(--bg)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2 font-mono-tech text-[11px]">
                  <span className="font-bold text-[var(--accent-red)] uppercase">
                    TWEET {tw.index}/{liveDigest.tweets.length} // {tw.role}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[var(--ink-muted)]">{tw.weightedLength}/280</span>
                    <button
                      type="button"
                      onClick={() => handleCopyTweet(tw.text, tw.index)}
                      className="inline-flex cursor-pointer items-center gap-1 border border-[var(--border-strong)] px-2 py-0.5 text-[10px] font-bold uppercase hover:border-[var(--ink)]"
                    >
                      {copiedTweetIdx === tw.index ? (
                        <Check className="h-3 w-3 text-[var(--accent-acid)]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedTweetIdx === tw.index ? 'KOPYALANDI' : 'KOPYALA'}
                    </button>
                    <a
                      href={`https://x.com/intent/tweet?text=${encodeURIComponent(tw.text)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 bg-[var(--paper)] px-2 py-0.5 text-[10px] font-bold text-[var(--paper-ink)] uppercase hover:bg-[var(--accent-red)] hover:text-[#0A0A09]"
                    >
                      X&apos;TE PAYLAŞ <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                </div>
                <pre className="mt-3 whitespace-pre-wrap font-mono-tech text-xs leading-relaxed text-[var(--ink)]">
                  {tw.text}
                </pre>
              </div>
            ))}
          </div>

          <div className="space-y-4 border border-[var(--border)] bg-[var(--bg-elevated)] p-4 font-mono-tech text-xs lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold tracking-wider text-[var(--accent-acid)] uppercase">
                <ImageIcon className="h-3.5 w-3.5" />
                BOOKMARK AFİŞİ (1080×1350 PNG)
              </div>
              <button
                type="button"
                onClick={handleDownloadDigestPng}
                disabled={exportingDigestPng}
                className="inline-flex cursor-pointer items-center gap-1 border border-[var(--accent-acid)] bg-[var(--accent-acid)] px-2 py-1 text-[10px] font-bold text-[#0A0A09] uppercase transition hover:opacity-90 disabled:opacity-60"
              >
                <Download className="h-3 w-3" />
                İNDİR
              </button>
            </div>
            {posterPreviewUrl && (
              <div className="overflow-hidden border-2 border-[var(--border-strong)] bg-[#0A0A09]">
                <img
                  src={posterPreviewUrl}
                  alt="ALTKAT Risograph haftalık X özet afişi önizlemesi"
                  className="block h-auto w-full"
                />
              </div>
            )}
            <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
              API medya/link maliyeti ($0) çıkarmadan X&apos;te yüksek kaydetme (bookmark) almak için
              bu Risograph afişi indirip ilk tweet&apos;e manuel ekleyebilirsin.
            </p>
            <div className="space-y-1.5 border-t border-[var(--border)] pt-3 text-[11px]">
              <div className="font-bold tracking-wider text-[var(--accent-red)] uppercase">
                OTOMATİK BOT TAKVİMİ
              </div>
              <div>
                <span className="text-[var(--accent-acid)]">●</span>{' '}
                <strong>Perşembe 17:00 TRT</strong> — Haftalık seçki thread (linksiz)
              </div>
              <div>
                <span className="text-[var(--accent-red)]">●</span>{' '}
                <strong>Cuma 17:00 TRT</strong> — Bu gece radarı (linksiz)
              </div>
              <div>
                <span className="text-[var(--ink-muted)]">●</span> Bütçe &amp; veri koruması: Yalnızca canlı veri + max 10 paylaşım/ay
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Pipeline Architecture & Tracked Handles Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Tracked Accounts Monitor */}
        <div className="border-2 border-[var(--border-strong)] bg-[var(--bg-card)] lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3 font-mono-tech text-xs font-bold uppercase">
            <span className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-[var(--accent-red)]" />
              İZLENEN INSTAGRAM HESAPLARI ({syncReport?.venues.length ?? venues.length})
            </span>
            <span className="text-[var(--ink-muted)]">OTOMATİK CRON: 0 0,6,12,18 * * *</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono-tech text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="px-4 py-2.5">MEKAN / HESAP</th>
                  <th className="px-3 py-2.5">DURUM</th>
                  <th className="px-3 py-2.5 text-right">POST</th>
                  <th className="px-3 py-2.5 text-right">ETK.</th>
                  <th className="px-4 py-2.5">NOT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {(syncReport?.venues ?? []).map((row) => (
                  <tr key={row.venueId} className="hover:bg-[var(--bg-elevated)]">
                    <td className="px-4 py-2.5">
                      <div className="font-bold text-[var(--ink)]">{row.venueName}</div>
                      <a
                        href={`https://www.instagram.com/${row.handle}/`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-red)] hover:underline"
                      >
                        @{row.handle}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </td>
                    <td className="px-3 py-2.5">
                      {row.status === 'poster-ocr-queued' ? (
                        <span className="inline-flex items-center gap-1 bg-[var(--accent-amber)] px-1.5 py-0.5 text-[10px] font-bold text-[#0A0A09]">
                          <AlertTriangle className="h-3 w-3" /> OCR KUYRUK
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 border border-[var(--border-strong)] px-1.5 py-0.5 text-[10px] font-bold">
                          <CheckCircle2 className="h-3 w-3 text-[var(--accent-acid)]" /> AKTİF
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">{row.postsScanned}</td>
                    <td className="px-3 py-2.5 text-right font-bold">{row.eventsExtracted}</td>
                    <td className="px-4 py-2.5 text-[11px] text-[var(--ink-muted)]">
                      {row.note ?? 'OK'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Connectors Setup Guide */}
        <div className="space-y-4 border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-5 lg:col-span-4">
          <div className="flex items-center gap-2 font-mono-tech text-xs font-bold tracking-wider text-[var(--accent-red)] uppercase">
            <Cpu className="h-4 w-4" />
            ÜRETİM ADAPTÖRLERİ & GITHUB ACTIONS
          </div>
          <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
            Repo içindeki <code className="text-[var(--ink)]">.github/workflows/sync-instagram.yml</code>{' '}
            dosyası her 6 saatte bir çalışır, mekanların yeni Instagram gönderilerini çeker,
            Türkçe tarih/saat/kapı ücreti ayrıştırmasını yapar ve takvimi otomatik günceller.
          </p>

          <div className="space-y-2.5 font-mono-tech text-xs">
            <div className="border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
              <div className="font-bold text-[var(--ink)]">1. APIFY_TOKEN (Önerilen)</div>
              <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                Küçük mekanların açık Instagram profillerinden resmi Apify aktörüyle son gönderileri
                ve afiş görsellerini çeker.
              </p>
            </div>
            <div className="border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
              <div className="font-bold text-[var(--ink)]">2. IG_ACCESS_TOKEN (Meta Graph)</div>
              <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                Business Discovery API ile kurumsal/üretici hesapların medya akışını tarar.
              </p>
            </div>
            <div className="border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
              <div className="font-bold text-[var(--ink)]">3. GEMINI_API_KEY (Afiş OCR)</div>
              <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                &quot;Detaylar afişte&quot; diyen Instagram görsellerindeki haftalık programı
                multimodal yapay zekayla okuyup takvime işler.
              </p>
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-3 font-mono-tech text-[11px] text-[var(--ink-dim)]">
            <div className="flex items-center gap-1.5 text-[var(--ink)]">
              <Activity className="h-3.5 w-3.5 text-[var(--accent-acid)]" />
              YERELDE ÇALIŞTIRMAK İÇİN:
            </div>
            <pre className="mt-2 overflow-x-auto bg-[var(--bg)] p-2.5 text-[11px] text-[var(--accent-acid)]">
              npm run sync{'\n'}npm run sync:apify
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
};
