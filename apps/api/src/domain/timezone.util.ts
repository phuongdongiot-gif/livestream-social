import { CONTEST_UTC_OFFSET_MS } from 'shared';

export interface VietnamDayRange {
  dateKey: string;
  startUtc: Date;
  endUtc: Date;
}

/**
 * Vietnam (Asia/Ho_Chi_Minh) uses a fixed UTC+7 offset year-round (no DST).
 * Shifting a UTC timestamp by +7h aligns its UTC calendar fields with Vietnam local date/time.
 */
export function getVietnamDateKey(date: Date): string {
  const shifted = new Date(date.getTime() + CONTEST_UTC_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getVietnamDayRange(date: Date): VietnamDayRange {
  const shifted = new Date(date.getTime() + CONTEST_UTC_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth();
  const day = shifted.getUTCDate();

  const startOfVnDayUtcMs =
    Date.UTC(year, month, day, 0, 0, 0, 0) - CONTEST_UTC_OFFSET_MS;
  const endOfVnDayUtcMs =
    Date.UTC(year, month, day, 23, 59, 59, 999) - CONTEST_UTC_OFFSET_MS;

  const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return {
    dateKey,
    startUtc: new Date(startOfVnDayUtcMs),
    endUtc: new Date(endOfVnDayUtcMs),
  };
}

export function getVietnamWeekStartUtc(date: Date): Date {
  const shifted = new Date(date.getTime() + CONTEST_UTC_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth();
  const day = shifted.getUTCDate();
  // getUTCDay(): 0=Sun, 1=Mon, ..., 6=Sat. Convert to Monday-based offset (Mon=0..Sun=6).
  const dayOfWeek = shifted.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

  const mondayVnStartUtcMs =
    Date.UTC(year, month, day - diffToMonday, 0, 0, 0, 0) - CONTEST_UTC_OFFSET_MS;
  return new Date(mondayVnStartUtcMs);
}

export function getRecentVietnamDateKeys(days: number, now = new Date()): string[] {
  const result: string[] = [];
  const { startUtc } = getVietnamDayRange(now);
  const dayMs = 24 * 60 * 60 * 1000;
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(startUtc.getTime() - i * dayMs + 60 * 60 * 1000);
    result.push(getVietnamDateKey(d));
  }
  return result;
}

export function parseVietnamDateStartUtc(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - CONTEST_UTC_OFFSET_MS);
}

export function parseVietnamDateEndUtc(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - CONTEST_UTC_OFFSET_MS);
}
