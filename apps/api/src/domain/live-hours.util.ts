import { CONTEST_UTC_OFFSET_MS } from 'shared';
import {
  getVietnamDateKey,
  getVietnamDayRange,
  getVietnamWeekStartUtc,
  parseVietnamDateEndUtc,
  parseVietnamDateStartUtc,
} from './timezone.util';

export const VN_WEEKDAY_LABELS = [
  'T2',
  'T3',
  'T4',
  'T5',
  'T6',
  'T7',
  'CN',
] as const;

/**
 * Returns 0 for Monday (T2) through 6 for Sunday (CN) in Vietnam timezone (UTC+7).
 */
export function getVietnamWeekdayIndex(dateUtc: Date): number {
  const shifted = new Date(dateUtc.getTime() + CONTEST_UTC_OFFSET_MS);
  const utcDay = shifted.getUTCDay(); // 0=Sun..6=Sat
  return utcDay === 0 ? 6 : utcDay - 1;
}

/**
 * Distributes a session's durationMinutes ending at endTimeUtc across the 24 Vietnam hours (0..23).
 * Accurately handles sessions spanning multiple hours or crossing Vietnam midnight (00:00).
 */
export function distributeSessionMinutesByVnHour(
  endTimeUtc: Date,
  durationMinutes: number,
): number[] {
  const minutesByHour = new Array<number>(24).fill(0);
  if (durationMinutes <= 0 || Number.isNaN(endTimeUtc.getTime())) {
    return minutesByHour;
  }

  // Cap single session distribution at 24h (1440m) to stay bounded
  const safeDuration = Math.min(1440, Math.round(durationMinutes));
  const endVnMs = endTimeUtc.getTime() + CONTEST_UTC_OFFSET_MS;
  let cursorMs = endVnMs - safeDuration * 60_000;
  const hourMs = 60 * 60 * 1000;

  while (cursorMs < endVnMs) {
    const nextHourBoundaryMs = Math.floor(cursorMs / hourMs + 1) * hourMs;
    const sliceEndMs = Math.min(endVnMs, nextHourBoundaryMs);
    const sliceMinutes = (sliceEndMs - cursorMs) / 60_000;
    const hourOfDay = new Date(cursorMs).getUTCHours(); // 0..23 in VN time because shifted
    minutesByHour[hourOfDay] += sliceMinutes;
    cursorMs = sliceEndMs;
  }

  return minutesByHour;
}

/**
 * Computes the full Monday 00:00 -> Sunday 23:59:59.999 Vietnam week range
 * containing the given anchorDateKey (YYYY-MM-DD) or current time.
 */
export function getVietnamWeekRangeFromDateKey(anchorDateKey?: string): {
  startUtc: Date;
  endUtc: Date;
  startDateKey: string;
  endDateKey: string;
  dateKeys: string[];
} {
  const anchorUtc =
    anchorDateKey && /^\d{4}-\d{2}-\d{2}$/.test(anchorDateKey)
      ? parseVietnamDateStartUtc(anchorDateKey)
      : getVietnamDayRange(new Date()).startUtc;

  const startUtc = getVietnamWeekStartUtc(anchorUtc);
  const dayMs = 24 * 60 * 60 * 1000;
  const dateKeys: string[] = [];
  for (let i = 0; i < 7; i++) {
    dateKeys.push(getVietnamDateKey(new Date(startUtc.getTime() + i * dayMs + 3600_000)));
  }

  const endDateKey = dateKeys[6];
  const endUtc = parseVietnamDateEndUtc(endDateKey);

  return {
    startUtc,
    endUtc,
    startDateKey: dateKeys[0],
    endDateKey,
    dateKeys,
  };
}

export function roundHours(minutes: number): number {
  return Number((minutes / 60).toFixed(2));
}

export function formatHourRangeLabel(hour: number | null): string {
  if (hour === null || hour < 0 || hour > 23) return '—';
  const start = String(hour).padStart(2, '0');
  const end = String((hour + 1) % 24).padStart(2, '0');
  return `${start}:00–${end}:00`;
}
