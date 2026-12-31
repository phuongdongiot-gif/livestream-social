const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export function getVietnamDateKey(date: Date): string {
  const vnTime = new Date(date.getTime() + VN_OFFSET_MS);
  const year = vnTime.getUTCFullYear();
  const month = String(vnTime.getUTCMonth() + 1).padStart(2, '0');
  const day = String(vnTime.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getVietnamDayRange(date: Date): {
  dateKey: string;
  startUtc: Date;
  endUtc: Date;
} {
  const dateKey = getVietnamDateKey(date);
  return {
    dateKey,
    startUtc: new Date(`${dateKey}T00:00:00.000+07:00`),
    endUtc: new Date(`${dateKey}T23:59:59.999+07:00`),
  };
}

export function getVietnamWeekStartUtc(date: Date): Date {
  const vnTime = new Date(date.getTime() + VN_OFFSET_MS);
  const dayOfWeek = vnTime.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const monday = new Date(vnTime.getTime() - diffToMonday * 24 * 60 * 60 * 1000);
  const key = `${monday.getUTCFullYear()}-${String(monday.getUTCMonth() + 1).padStart(2, '0')}-${String(monday.getUTCDate()).padStart(2, '0')}`;
  return new Date(`${key}T00:00:00.000+07:00`);
}

export function getRecentVietnamDateKeys(days: number, now = new Date()): string[] {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    keys.push(getVietnamDateKey(new Date(now.getTime() - i * 24 * 60 * 60 * 1000)));
  }
  return keys;
}

export function parseVietnamDateStartUtc(dateKey: string): Date {
  return new Date(`${dateKey}T00:00:00.000+07:00`);
}

export function parseVietnamDateEndUtc(dateKey: string): Date {
  return new Date(`${dateKey}T23:59:59.999+07:00`);
}
