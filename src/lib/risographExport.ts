import {
  CATEGORY_META,
  type PosterPattern,
  type PosterTheme,
  type UndergroundEvent,
  type Venue,
} from '../types/domain.ts';
import { formatShortPosterDate } from './dateUtils.ts';
import {
  cleanTitleForTweet,
  computeXWeightedLength,
  X_MAX_WEIGHTED_CHARS,
  type DigestPreview,
} from './tweetDigest.ts';

const SITE_URL = 'https://altkatist.xyz';
const CANVAS_W = 1080;
const CANVAS_H = 1350;

const POSTER_PALETTES: Record<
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
    stroke: 'rgba(10,10,9,0.20)',
    subInk: '#1A0A08',
  },
  acid: {
    bg: '#D4FF00',
    fg: '#0A0A09',
    accent: '#0A0A09',
    accentFg: '#D4FF00',
    stroke: 'rgba(10,10,9,0.18)',
    subInk: '#1E2400',
  },
  xerox: {
    bg: '#EDE8DC',
    fg: '#0A0A09',
    accent: '#FF2E17',
    accentFg: '#EDE8DC',
    stroke: 'rgba(10,10,9,0.16)',
    subInk: '#383630',
  },
  cobalt: {
    bg: '#1638B8',
    fg: '#EDE8DC',
    accent: '#D4FF00',
    accentFg: '#0A0A09',
    stroke: 'rgba(237,232,220,0.20)',
    subInk: '#CBD7FF',
  },
  amber: {
    bg: '#F08C00',
    fg: '#0A0A09',
    accent: '#0A0A09',
    accentFg: '#EDE8DC',
    stroke: 'rgba(10,10,9,0.18)',
    subInk: '#241400',
  },
  invert: {
    bg: '#121210',
    fg: '#EDE8DC',
    accent: '#FF2E17',
    accentFg: '#0A0A09',
    stroke: 'rgba(237,232,220,0.13)',
    subInk: '#B5B0A4',
  },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let finalLine = rest;
        while (finalLine.length > 4 && ctx.measureText(`${finalLine}…`).width > maxWidth) {
          const idx = finalLine.lastIndexOf(' ');
          finalLine = idx > 3 ? finalLine.slice(0, idx) : finalLine.slice(0, -1);
        }
        lines.push(rest === finalLine ? finalLine : `${finalLine.replace(/[\s,;:\-–—]+$/, '')}…`);
        return lines;
      }
    }
  }

  lines.push(current);
  return lines.slice(0, maxLines);
}

function drawCropMarks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  const len = 24;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x - len, y);
  ctx.lineTo(x - 6, y);
  ctx.moveTo(x, y - len);
  ctx.lineTo(x, y - 6);
  // Top-right
  ctx.moveTo(x + w + 6, y);
  ctx.lineTo(x + w + len, y);
  ctx.moveTo(x + w, y - len);
  ctx.lineTo(x + w, y - 6);
  // Bottom-left
  ctx.moveTo(x - len, y + h);
  ctx.lineTo(x - 6, y + h);
  ctx.moveTo(x, y + h + 6);
  ctx.lineTo(x, y + h + len);
  // Bottom-right
  ctx.moveTo(x + w + 6, y + h);
  ctx.lineTo(x + w + len, y + h);
  ctx.moveTo(x + w, y + h + 6);
  ctx.lineTo(x + w, y + h + len);
  ctx.stroke();
  ctx.restore();
}

function drawPatternBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stroke: string,
  pattern: PosterPattern
) {
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.fillStyle = stroke;

  if (pattern === 'halftone') {
    for (let y = 18; y < h; y += 26) {
      for (let x = 18; x < w; x += 26) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === 'grid') {
    ctx.lineWidth = 1.2;
    for (let x = 0; x <= w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (pattern === 'diagonal') {
    ctx.lineWidth = 2.5;
    for (let offset = -h; offset < w + h; offset += 36) {
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset + h * 0.65, h);
      ctx.stroke();
    }
  } else if (pattern === 'stripes') {
    for (let y = 0; y < h; y += 22) {
      ctx.fillRect(0, y, w, 3);
    }
  } else if (pattern === 'crosshair') {
    ctx.lineWidth = 1.6;
    for (let y = 36; y < h; y += 64) {
      for (let x = 36; x < w; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x - 8, y);
        ctx.lineTo(x + 8, y);
        ctx.moveTo(x, y - 8);
        ctx.lineTo(x, y + 8);
        ctx.stroke();
      }
    }
  } else {
    // waves
    ctx.lineWidth = 2;
    for (let y = 32; y < h; y += 44) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 40) {
        const cy = y + Math.sin((x / w) * Math.PI * 6) * 8;
        if (x === 0) ctx.moveTo(x, cy);
        else ctx.lineTo(x, cy);
      }
      ctx.stroke();
    }
  }

  // Signature dashed Risograph radar circle
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(w * 0.86, h * 0.2, 130, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawFooterBar(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const barH = 84;
  const y = h - barH;
  ctx.save();
  ctx.fillStyle = '#0A0A09';
  ctx.fillRect(0, y, w, barH);
  ctx.fillStyle = '#FF2E17';
  ctx.fillRect(0, y, w, 4);

  // Acid live pulse dot
  ctx.fillStyle = '#D4FF00';
  ctx.beginPath();
  ctx.arc(54, y + barH / 2 + 2, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#EDE8DC';
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('altkatist.xyz  //  KADIKÖY · CİHANGİR · BEYOĞLU', 78, y + barH / 2 + 2);

  ctx.fillStyle = '#FF2E17';
  ctx.textAlign = 'right';
  ctx.fillText('@AltKatIst', w - 48, y + barH / 2 + 2);
  ctx.restore();
}

async function ensureFontsLoaded(): Promise<void> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font loading failures
    }
  }
}

function triggerCanvasPngDownload(canvas: HTMLCanvasElement, filename: string): void {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Renders a 1080x1350 Bookmark-Magnet Risograph Summary Poster for X (@AltKatIst).
 */
export async function renderDigestSummaryCanvas(
  digest: DigestPreview,
  venues: Venue[]
): Promise<HTMLCanvasElement> {
  await ensureFontsLoaded();

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D bağlamı oluşturulamadı.');

  const venueMap = new Map(venues.map((v) => [v.id, v]));

  // Carbon-black zine paper base
  ctx.fillStyle = '#0A0A09';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawPatternBackdrop(ctx, CANVAS_W, CANVAS_H, 'rgba(237,232,220,0.08)', 'halftone');

  // Top Vermilion ticker ribbon
  ctx.fillStyle = '#FF2E17';
  ctx.fillRect(0, 0, CANVAS_W, 56);
  ctx.fillStyle = '#0A0A09';
  ctx.font = '700 20px "IBM Plex Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(
    'ALTKAT // İST   ///   İSTANBUL YERALTI ETKİNLİK RADARI   ///   ANA AKIM DIŞI',
    44,
    29
  );

  // Outer editorial frame + crop marks
  const frameX = 44;
  const frameY = 84;
  const frameW = CANVAS_W - 88;
  const frameH = CANVAS_H - 196;
  ctx.strokeStyle = 'rgba(237,232,220,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(frameX, frameY, frameW, frameH);
  drawCropMarks(ctx, frameX, frameY, frameW, frameH, '#FF2E17');

  // Mode badge + date pill
  const padX = 80;
  let curY = 122;

  const modeBadge =
    digest.mode === 'tonight'
      ? '[ BU GECE RADARI // KAPIDA NAKİT ]'
      : '[ HAFTALIK SEÇKİ // ANA AKIM DIŞI ]';
  ctx.fillStyle = '#D4FF00';
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(modeBadge, padX, curY);
  curY += 42;

  // Big Display Headline
  const headline =
    digest.mode === 'tonight' ? "BU GECE ALTKAT'TA NE VAR?" : 'HAFTANIN YERALTI RADARI';
  ctx.fillStyle = '#EDE8DC';
  ctx.font = '900 84px "Barlow Condensed", sans-serif';
  ctx.fillText(headline, padX, curY);
  curY += 86;

  // Accent underline bar
  ctx.fillStyle = '#D4FF00';
  ctx.fillRect(padX, curY, 210, 8);
  ctx.fillStyle = '#FF2E17';
  ctx.fillRect(padX + 220, curY, 90, 8);
  curY += 28;

  ctx.fillStyle = '#B5B0A4';
  ctx.font = '500 21px "IBM Plex Mono", monospace';
  ctx.fillText(
    'Küçük sahneler, bağımsız tiyatro, yeraltı elektronik & kapıda nakit — kaydet, hafta sonu lazım olur.',
    padX,
    curY
  );
  curY += 54;

  // Group selected events by side
  const anadolu = digest.selectedEvents.filter((e) => e.side === 'anadolu');
  const avrupa = digest.selectedEvents.filter((e) => e.side === 'avrupa');

  const drawSideSection = (
    label: string,
    accentColor: string,
    items: DigestPreview['selectedEvents']
  ) => {
    if (items.length === 0) return;

    // Section strip
    ctx.fillStyle = accentColor;
    ctx.fillRect(padX, curY, frameW - 72, 42);
    ctx.fillStyle = '#0A0A09';
    ctx.font = '700 22px "IBM Plex Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, padX + 18, curY + 21);
    curY += 58;

    const maxItems = digest.mode === 'tonight' ? 4 : 3;
    for (const item of items.slice(0, maxItems)) {
      if (curY > frameY + frameH - 130) break;

      const d = formatShortPosterDate(item.date);
      const cardW = frameW - 72;
      const cardH = 122;

      // Brutalist event card
      ctx.fillStyle = '#141412';
      ctx.fillRect(padX, curY, cardW, cardH);
      ctx.strokeStyle = 'rgba(237,232,220,0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(padX, curY, cardW, cardH);
      // Left accent stripe
      ctx.fillStyle = accentColor;
      ctx.fillRect(padX, curY, 8, cardH);

      // Date box
      ctx.fillStyle = '#0A0A09';
      ctx.fillRect(padX + 22, curY + 18, 104, 86);
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(padX + 22, curY + 18, 104, 86);

      ctx.fillStyle = '#EDE8DC';
      ctx.font = '900 40px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(d.dayNum, padX + 74, curY + 24);
      ctx.fillStyle = accentColor;
      ctx.font = '700 18px "IBM Plex Mono", monospace';
      ctx.fillText(
        item.startTime ? `${d.monthShort} · ${item.startTime}` : `${d.monthShort} ${d.weekdayShort}`,
        padX + 74,
        curY + 72
      );

      // Clean Title
      const textX = padX + 148;
      const textMaxW = cardW - 172;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#EDE8DC';
      ctx.font = '800 38px "Barlow Condensed", sans-serif';
      const displayTitle = cleanTitleForTweet(item.title, item.venueName, 44).toUpperCase();
      const titleLines = wrapCanvasText(ctx, displayTitle, textMaxW, 1);
      ctx.fillText(titleLines[0] ?? displayTitle, textX, curY + 20);

      // Venue + Neighborhood + Price Pill
      const matchedVenue = Array.from(venueMap.values()).find((v) => v.name === item.venueName);
      const xTag = matchedVenue?.xHandle ? ` (@${matchedVenue.xHandle})` : '';
      ctx.fillStyle = '#B5B0A4';
      ctx.font = '600 20px "IBM Plex Mono", monospace';
      ctx.fillText(`${item.venueName} · ${item.neighborhood}${xTag}`, textX, curY + 74);

      // Price tag on right
      const isHighlightPrice = /ÜCRETSİZ|ASKIDA|BAĞIŞ/i.test(item.priceLabel);
      const priceText = item.priceLabel.replace('KAPIDA GİRİŞ', 'KAPIDA');
      ctx.font = '700 17px "IBM Plex Mono", monospace';
      const pillW = ctx.measureText(priceText).width + 24;
      const pillX = padX + cardW - pillW - 18;
      const pillY = curY + 70;
      ctx.fillStyle = isHighlightPrice ? '#D4FF00' : 'rgba(255,46,23,0.18)';
      ctx.fillRect(pillX, pillY, pillW, 32);
      ctx.strokeStyle = isHighlightPrice ? '#D4FF00' : '#FF2E17';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pillX, pillY, pillW, 32);
      ctx.fillStyle = isHighlightPrice ? '#0A0A09' : '#FF2E17';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(priceText, pillX + pillW / 2, pillY + 16);

      curY += cardH + 16;
    }

    curY += 14;
  };

  if (digest.selectedEvents.length === 0) {
    ctx.fillStyle = '#B5B0A4';
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.fillText('Yaklaşan etkinlik verisi taranıyor — altkatist.xyz', padX, curY + 40);
  } else {
    drawSideSection('ANADOLU // KADIKÖY · MODA · HASANPAŞA', '#FF2E17', anadolu);
    drawSideSection('AVRUPA // BEYOĞLU · CİHANGİR · GALATA', '#D4FF00', avrupa);
  }

  drawFooterBar(ctx, CANVAS_W, CANVAS_H);
  return canvas;
}

export async function generateDigestSummaryDataUrl(
  digest: DigestPreview,
  venues: Venue[]
): Promise<string> {
  const canvas = await renderDigestSummaryCanvas(digest, venues);
  return canvas.toDataURL('image/png');
}

export async function exportDigestSummaryPng(
  digest: DigestPreview,
  venues: Venue[]
): Promise<void> {
  const canvas = await renderDigestSummaryCanvas(digest, venues);
  const dateStamp = digest.generatedAt.slice(0, 10);
  triggerCanvasPngDownload(canvas, `altkat-${digest.mode}-afis-${dateStamp}.png`);
}

/**
 * Exports a single event's Risograph flyer at 1080x1350 PNG for X / IG Story sharing.
 */
export async function exportEventRisoPosterPng(
  event: UndergroundEvent,
  venue?: Venue
): Promise<void> {
  await ensureFontsLoaded();

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D bağlamı oluşturulamadı.');

  const pal = POSTER_PALETTES[event.posterTheme] ?? POSTER_PALETTES.vermilion;
  const d = formatShortPosterDate(event.date);
  const cat = CATEGORY_META[event.category];

  // Poster background + Risograph overprint pattern
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawPatternBackdrop(ctx, CANVAS_W, CANVAS_H, pal.stroke, event.posterPattern);

  // Inner print frame + crop marks
  const fx = 52;
  const fy = 52;
  const fw = CANVAS_W - 104;
  const fh = CANVAS_H - 176;
  ctx.strokeStyle = pal.fg;
  ctx.lineWidth = 4;
  ctx.strokeRect(fx, fy, fw, fh);
  drawCropMarks(ctx, fx, fy, fw, fh, pal.fg);

  // Top meta bar
  const pad = 92;
  ctx.fillStyle = pal.accent;
  ctx.fillRect(pad, 92, 270, 48);
  ctx.fillStyle = pal.accentFg;
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`// ${cat.code} · ${cat.shortLabel}`, pad + 16, 116);

  ctx.fillStyle = pal.fg;
  ctx.textAlign = 'right';
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.fillText(`YERALTI ${event.undergroundScore}/100`, CANVAS_W - pad, 116);

  // Giant Date + Time block
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = pal.fg;
  ctx.font = '900 132px "Barlow Condensed", sans-serif';
  ctx.fillText(`${d.dayNum} ${d.monthShort}`, pad, 180);

  ctx.font = '700 30px "IBM Plex Mono", monospace';
  ctx.fillStyle = pal.subInk;
  const timeText = event.startTime
    ? `${d.weekdayShort}  //  SAAT ${event.startTime}${event.endTime ? ` – ${event.endTime}` : ''}`
    : `${d.weekdayShort}  //  SAAT AFİŞTE`;
  ctx.fillText(timeText, pad, 326);

  // Thick separator rule
  ctx.fillStyle = pal.fg;
  ctx.fillRect(pad, 384, fw - 80, 6);

  // Bold Event Title
  ctx.fillStyle = pal.fg;
  ctx.font = '900 96px "Barlow Condensed", sans-serif';
  const titleLines = wrapCanvasText(
    ctx,
    event.title.toUpperCase(),
    fw - 80,
    3
  );
  let y = 424;
  for (const line of titleLines) {
    ctx.fillText(line, pad, y);
    y += 98;
  }

  // Lineup or Subtitle
  if (event.lineup.length > 0) {
    y += 18;
    ctx.fillStyle = pal.subInk;
    ctx.font = '700 24px "IBM Plex Mono", monospace';
    const lineupText = `LINE-UP: ${event.lineup.slice(0, 5).join(' · ')}`;
    const lLines = wrapCanvasText(ctx, lineupText, fw - 80, 2);
    for (const ll of lLines) {
      ctx.fillText(ll, pad, y);
      y += 34;
    }
  } else if (event.subtitle) {
    y += 18;
    ctx.fillStyle = pal.subInk;
    ctx.font = '700 26px "IBM Plex Mono", monospace';
    const sLines = wrapCanvasText(ctx, event.subtitle, fw - 80, 2);
    for (const sl of sLines) {
      ctx.fillText(sl, pad, y);
      y += 36;
    }
  }

  // Bottom Venue & Entry Stamp Box inside poster
  const boxY = fy + fh - 210;
  const boxW = fw - 80;
  ctx.fillStyle = pal.fg;
  ctx.fillRect(pad, boxY, boxW, 174);

  ctx.fillStyle = pal.bg;
  ctx.font = '900 56px "Barlow Condensed", sans-serif';
  ctx.fillText((venue?.name ?? event.venueId).toUpperCase(), pad + 28, boxY + 22);

  ctx.fillStyle = pal.bg;
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  const locLine = venue
    ? `${venue.neighborhood.toUpperCase()} · ${venue.address}`
    : 'İSTANBUL YERALTI SAHNESİ';
  const locWrapped = wrapCanvasText(ctx, locLine, boxW - 56, 1);
  ctx.fillText(locWrapped[0] ?? locLine, pad + 28, boxY + 90);

  // Price badge
  ctx.fillStyle = pal.accent;
  ctx.font = '700 24px "IBM Plex Mono", monospace';
  ctx.fillText(`🎟 ${event.priceLabel}   ·   IG: @${event.source.handle}`, pad + 28, boxY + 128);

  drawFooterBar(ctx, CANVAS_W, CANVAS_H);
  triggerCanvasPngDownload(canvas, `altkat-afis-${event.venueId}-${event.date}.png`);
}

/**
 * Exports the user's custom Night Route as a 1080x1350 Risograph itinerary card.
 */
export async function exportNightRoutePng(
  events: UndergroundEvent[],
  venueMap: Map<string, Venue>
): Promise<void> {
  await ensureFontsLoaded();

  const sorted = [...events].sort((a, b) => {
    const dc = a.date.localeCompare(b.date);
    return dc !== 0 ? dc : (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
  });

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D bağlamı oluşturulamadı.');

  const totalCost = sorted.reduce((acc, ev) => acc + (ev.priceAmount ?? 0), 0);
  const sides = new Set(sorted.map((ev) => venueMap.get(ev.venueId)?.side).filter(Boolean));
  const crossesBosphorus = sides.size > 1;

  ctx.fillStyle = '#0A0A09';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawPatternBackdrop(ctx, CANVAS_W, CANVAS_H, 'rgba(237,232,220,0.08)', 'grid');

  // Top strip
  ctx.fillStyle = '#D4FF00';
  ctx.fillRect(0, 0, CANVAS_W, 56);
  ctx.fillStyle = '#0A0A09';
  ctx.font = '700 20px "IBM Plex Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('ALTKAT // İST   ///   GECE ROTAM   ///   ANA AKIM DIŞI İSTANBUL', 44, 29);

  const padX = 72;
  let curY = 100;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#EDE8DC';
  ctx.font = '900 88px "Barlow Condensed", sans-serif';
  ctx.fillText(`GECE ROTAM (${sorted.length} DURAK)`, padX, curY);
  curY += 96;

  if (crossesBosphorus) {
    ctx.fillStyle = 'rgba(255,46,23,0.16)';
    ctx.fillRect(padX, curY, CANVAS_W - padX * 2, 54);
    ctx.strokeStyle = '#FF2E17';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, curY, CANVAS_W - padX * 2, 54);
    ctx.fillStyle = '#FF2E17';
    ctx.font = '700 20px "IBM Plex Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '⚡ YAKA GEÇİŞİ VAR (AVRUPA ↔ ANADOLU) — SON VAPURA DİKKAT!',
      padX + 20,
      curY + 27
    );
    curY += 74;
  } else {
    curY += 12;
  }

  ctx.textBaseline = 'top';
  for (let i = 0; i < Math.min(sorted.length, 5); i += 1) {
    const ev = sorted[i];
    const venue = venueMap.get(ev.venueId);
    const d = formatShortPosterDate(ev.date);
    const cardW = CANVAS_W - padX * 2;
    const cardH = 148;

    ctx.fillStyle = '#141412';
    ctx.fillRect(padX, curY, cardW, cardH);
    ctx.strokeStyle = 'rgba(237,232,220,0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, curY, cardW, cardH);
    ctx.fillStyle = i % 2 === 0 ? '#FF2E17' : '#D4FF00';
    ctx.fillRect(padX, curY, 10, cardH);

    ctx.fillStyle = i % 2 === 0 ? '#FF2E17' : '#D4FF00';
    ctx.font = '700 20px "IBM Plex Mono", monospace';
    ctx.fillText(
      `DURAK 0${i + 1} // ${d.dayNum} ${d.monthShort}${ev.startTime ? ` · ${ev.startTime}` : ''}`,
      padX + 30,
      curY + 18
    );

    ctx.fillStyle = '#EDE8DC';
    ctx.font = '900 44px "Barlow Condensed", sans-serif';
    const cleanT = cleanTitleForTweet(ev.title, venue?.name ?? '', 42).toUpperCase();
    ctx.fillText(cleanT, padX + 30, curY + 50);

    ctx.fillStyle = '#B5B0A4';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.fillText(
      `${venue?.name ?? ev.venueId} (${venue?.neighborhood ?? 'İstanbul'})  ·  ${ev.priceLabel}`,
      padX + 30,
      curY + 106
    );

    curY += cardH + 20;
  }

  // Budget summary bar above footer
  const budgetY = CANVAS_H - 166;
  ctx.fillStyle = '#141412';
  ctx.fillRect(padX, budgetY, CANVAS_W - padX * 2, 62);
  ctx.strokeStyle = '#D4FF00';
  ctx.lineWidth = 2;
  ctx.strokeRect(padX, budgetY, CANVAS_W - padX * 2, 62);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#B5B0A4';
  ctx.font = '700 20px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('TAHMİNİ KAPI BÜTÇESİ', padX + 24, budgetY + 31);
  ctx.fillStyle = '#D4FF00';
  ctx.textAlign = 'right';
  ctx.font = '700 24px "IBM Plex Mono", monospace';
  ctx.fillText(
    totalCost > 0 ? `~${totalCost}₺` : 'KAPIDA / ÜCRETSİZ',
    CANVAS_W - padX - 24,
    budgetY + 31
  );

  drawFooterBar(ctx, CANVAS_W, CANVAS_H);
  triggerCanvasPngDownload(canvas, 'altkat-gece-rotam.png');
}

/**
 * Builds a prefilled X web intent URL for a single underground event (zero API cost).
 */
export function buildEventXShareUrl(event: UndergroundEvent, venue?: Venue): string {
  const d = formatShortPosterDate(event.date);
  const when = event.startTime
    ? `${d.dayNum} ${d.monthShort} ${event.startTime}`
    : `${d.dayNum} ${d.monthShort}`;
  const title = cleanTitleForTweet(event.title, venue?.name ?? '', 52);
  const venueRef = venue?.xHandle
    ? `${venue.name} (@${venue.xHandle})`
    : venue?.name ?? event.venueId;
  const priceTag =
    event.priceLabel && event.priceLabel !== 'KAPIDA GİRİŞ' ? ` · ${event.priceLabel}` : '';

  const text = [
    `⚡ ${when} · ${title}`,
    `📍 ${venueRef}${venue ? ` (${venue.neighborhood})` : ''}${priceTag}`,
    ``,
    `Ana akım dışı İstanbul yeraltı takvimi → @AltKatIst`,
    SITE_URL,
  ].join('\n');

  return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

/**
 * Builds a prefilled X web intent URL for the user's custom Night Route (zero API cost).
 */
export function buildNightRouteXShareUrl(
  events: UndergroundEvent[],
  venueMap: Map<string, Venue>
): string {
  const sorted = [...events].sort((a, b) => {
    const dc = a.date.localeCompare(b.date);
    return dc !== 0 ? dc : (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
  });

  const totalCost = sorted.reduce((acc, ev) => acc + (ev.priceAmount ?? 0), 0);
  const sides = new Set(sorted.map((ev) => venueMap.get(ev.venueId)?.side).filter(Boolean));
  const crossesBosphorus = sides.size > 1;

  const header = `⚡ İSTANBUL GECE ROTAM // @AltKatIst\n`;
  const footerParts = [
    totalCost > 0 ? `Tahmini kapı: ~${totalCost}₺` : 'Kapıda / ücretsiz duraklar',
    crossesBosphorus ? 'Yaka geçişi var, son vapura dikkat!' : '',
  ].filter(Boolean);
  const footer = `\n${footerParts.join(' · ')}\n${SITE_URL}`;

  const stopLines: string[] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const ev = sorted[i];
    const venue = venueMap.get(ev.venueId);
    const d = formatShortPosterDate(ev.date);
    const when = ev.startTime || `${d.dayNum} ${d.monthShort}`;
    const venueLabel = venue?.xHandle ? `@${venue.xHandle}` : venue?.name ?? ev.venueId;
    const title = cleanTitleForTweet(ev.title, venue?.name ?? '', 28);
    const line = `0${i + 1} · ${when} ${title} @ ${venueLabel}`;
    const candidate = [header, ...stopLines, line, footer].join('\n');
    if (computeXWeightedLength(candidate) <= X_MAX_WEIGHTED_CHARS) {
      stopLines.push(line);
    }
  }

  const text = [header, ...stopLines, footer].join('\n');
  return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

/**
 * Builds an X intent for bands/venues/organizers to submit a gig by tagging @AltKatIst.
 */
export function buildSubmitGigXShareUrl(event: UndergroundEvent, venue?: Venue): string {
  const d = formatShortPosterDate(event.date);
  const title = cleanTitleForTweet(event.title, venue?.name ?? '', 48);
  const venueLabel = venue?.xHandle ? `${venue.name} (@${venue.xHandle})` : venue?.name ?? '';
  const text = [
    `@AltKatIst radara etkinlik düşürüyoruz 👇`,
    ``,
    `⚡ ${d.dayNum} ${d.monthShort}${event.startTime ? ` ${event.startTime}` : ''} · ${title}`,
    `📍 ${venueLabel} · ${event.priceLabel}`,
    `#altkatist`,
  ].join('\n');

  return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
}
