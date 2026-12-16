import type { UndergroundEvent, Venue } from '../types/domain.ts';

const TR_MONTHS_SHORT = [
  'OCA',
  'ŞUB',
  'MAR',
  'NİS',
  'MAY',
  'HAZ',
  'TEM',
  'AĞU',
  'EYL',
  'EKİ',
  'KAS',
  'ARA',
];

const TR_MONTHS_LONG = [
  'OCAK',
  'ŞUBAT',
  'MART',
  'NİSAN',
  'MAYIS',
  'HAZİRAN',
  'TEMMUZ',
  'AĞUSTOS',
  'EYLÜL',
  'EKİM',
  'KASIM',
  'ARALIK',
];

const TR_DAYS_SHORT = ['PAZ', 'PZT', 'SAL', 'ÇAR', 'PER', 'CUM', 'CMT'];
const TR_DAYS_LONG = [
  'PAZAR',
  'PAZARTESİ',
  'SALI',
  'ÇARŞAMBA',
  'PERŞEMBE',
  'CUMA',
  'CUMARTESİ',
];

export function getIstanbulTodayIso(): string {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(now);
}

export function getIstanbulClockString(): string {
  return new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date());
}

export function parseIsoDateParts(isoDate: string): {
  year: number;
  month: number;
  day: number;
  weekday: number;
} {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return {
    year: y,
    month: m || 1,
    day: d || 1,
    weekday: dt.getDay(),
  };
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

export function formatDayGroupHeading(isoDate: string, todayIso: string): {
  badge: string;
  full: string;
  isTonight: boolean;
} {
  const diff = diffDaysIso(todayIso, isoDate);
  const { day, month, weekday } = parseIsoDateParts(isoDate);
  const dateText = `${day} ${TR_MONTHS_LONG[month - 1]} ${TR_DAYS_LONG[weekday]}`;

  if (diff === 0) {
    return { badge: 'BU GECE', full: dateText, isTonight: true };
  }
  if (diff === 1) {
    return { badge: 'YARIN', full: dateText, isTonight: false };
  }
  if (diff < 0) {
    return { badge: 'ARŞİV', full: dateText, isTonight: false };
  }
  return { badge: TR_DAYS_SHORT[weekday], full: dateText, isTonight: false };
}

export function formatShortPosterDate(isoDate: string): {
  dayNum: string;
  monthShort: string;
  weekdayShort: string;
} {
  const { day, month, weekday } = parseIsoDateParts(isoDate);
  return {
    dayNum: String(day).padStart(2, '0'),
    monthShort: TR_MONTHS_SHORT[month - 1],
    weekdayShort: TR_DAYS_SHORT[weekday],
  };
}

export function formatRelativeHours(isoTimestamp: string): string {
  const diffMs = Date.now() - new Date(isoTimestamp).getTime();
  const mins = Math.max(1, Math.round(diffMs / 60000));
  if (mins < 60) return `${mins} dk önce`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} sa önce`;
  const days = Math.round(hours / 24);
  return `${days} gün önce`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toIcsLocalStamp(isoDate: string, hhmm: string): string {
  const [y, m, d] = isoDate.split('-');
  const [hh, mm] = (hhmm || '21:30').split(':');
  return `${y}${m}${d}T${(hh || '21').padStart(2, '0')}${(mm || '30').padStart(2, '0')}00`;
}

export function downloadEventsIcs(
  events: UndergroundEvent[],
  venueMap: Map<string, Venue>,
  filename = 'altkat-istanbul-takvim.ics'
): void {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ALTKAT ISTANBUL//Underground Radar//TR',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:ALTKAT İstanbul Yeraltı Rotası',
    'X-WR-TIMEZONE:Europe/Istanbul',
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

  for (const ev of events) {
    const venue = venueMap.get(ev.venueId);
    const dtStart = toIcsLocalStamp(ev.date, ev.startTime);
    const [sh, sm] = ev.startTime.split(':').map(Number);
    const endHour = ((sh || 21) + 2) % 24;
    const endDateIso =
      endHour < (sh || 21)
        ? new Date(new Date(`${ev.date}T12:00:00Z`).getTime() + 86400000)
            .toISOString()
            .slice(0, 10)
        : ev.date;
    const dtEnd = toIcsLocalStamp(
      endDateIso,
      `${String(endHour).padStart(2, '0')}:${String(sm || 0).padStart(2, '0')}`
    );

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@altkatist.xyz`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;TZID=Europe/Istanbul:${dtStart}`);
    lines.push(`DTEND;TZID=Europe/Istanbul:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsText(`${ev.title} @ ${venue?.name ?? ev.venueId}`)}`);
    lines.push(
      `LOCATION:${escapeIcsText(venue ? `${venue.name}, ${venue.address}` : 'İstanbul')}`
    );
    lines.push(
      `DESCRIPTION:${escapeIcsText(
        `${ev.priceLabel} | Kaynak: @${ev.source.handle}\n${ev.description}`
      )}`
    );
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
