import {
  distributeSessionMinutesByVnHour,
  formatHourRangeLabel,
  getVietnamWeekdayIndex,
  getVietnamWeekRangeFromDateKey,
} from './live-hours.util';

describe('live-hours.util (Vietnam UTC+7 Day/Hour/Week distribution)', () => {
  it('1. distributes a 120-minute session ending at 21:30 VN across 19h, 20h, 21h', () => {
    // 2026-12-30 21:30 VN = 2026-12-30T14:30:00.000Z
    const endUtc = new Date('2026-12-30T14:30:00.000Z');
    const dist = distributeSessionMinutesByVnHour(endUtc, 120);

    expect(dist[19]).toBe(30);
    expect(dist[20]).toBe(60);
    expect(dist[21]).toBe(30);
    expect(dist.reduce((a, b) => a + b, 0)).toBe(120);
  });

  it('2. distributes a session crossing Vietnam midnight (23:00 -> 01:00 VN)', () => {
    // 2026-12-31 01:00 VN = 2026-12-30T18:00:00.000Z
    const endUtc = new Date('2026-12-30T18:00:00.000Z');
    const dist = distributeSessionMinutesByVnHour(endUtc, 120);

    expect(dist[23]).toBe(60);
    expect(dist[0]).toBe(60);
    expect(dist[1]).toBe(0);
  });

  it('3. computes Vietnam weekday index accurately (Monday=0 .. Sunday=6)', () => {
    // 2026-12-28 is Monday; 2026-12-30 is Wednesday; 2027-01-03 is Sunday
    expect(getVietnamWeekdayIndex(new Date('2026-12-28T03:00:00.000Z'))).toBe(0);
    expect(getVietnamWeekdayIndex(new Date('2026-12-30T10:00:00.000Z'))).toBe(2);
    expect(getVietnamWeekdayIndex(new Date('2027-01-03T15:00:00.000Z'))).toBe(6);
  });

  it('4. returns exact Monday..Sunday range for a given Vietnam anchor date', () => {
    const range = getVietnamWeekRangeFromDateKey('2026-12-30');
    expect(range.startDateKey).toBe('2026-12-28');
    expect(range.endDateKey).toBe('2027-01-03');
    expect(range.dateKeys).toHaveLength(7);
    expect(formatHourRangeLabel(20)).toBe('20:00–21:00');
    expect(formatHourRangeLabel(23)).toBe('23:00–00:00');
  });
});
