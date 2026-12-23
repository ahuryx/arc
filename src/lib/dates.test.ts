import { describe, expect, it } from 'vitest';

import {
  formatDate,
  formatDay,
  formatMonth,
  isDaytime,
  monthGrid,
  startOfMonth,
  stepMonth,
  timeParts,
  weekdayLabels,
  weekInfo,
  zoneDifference,
} from './dates';

const noon = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day, 12);

describe('calendars', () => {
  it('converts to Jalali, also in January of leap years', () => {
    expect(formatDay(noon(2028, 1, 15), 'jalali')).toBe('۲۵');
    expect(formatDay(noon(2026, 3, 21), 'jalali')).toBe('۱');
    expect(formatDay(noon(2025, 3, 20), 'jalali')).toBe('۳۰');
  });

  it('writes dates the way people do', () => {
    const date = noon(2026, 12, 23);

    expect(formatDate(date, 'jalali', null)).toBe('چهارشنبه ۲ دی ۱۴۰۵');
    expect(formatDate(date, 'gregorian', null)).toBe('Wednesday, December 23');
    expect(formatMonth(date, 'jalali')).toBe('دی ۱۴۰۵');
    expect(formatMonth(date, 'gregorian')).toBe('December 2026');
  });

  it('starts every calendar month on day one', () => {
    for (const mode of ['gregorian', 'jalali', 'hijri'] as const) {
      const first = formatDay(startOfMonth(noon(2026, 12, 23), mode), mode);

      expect(['1', '۱', '١']).toContain(first);
    }
  });

  it('steps through months without skipping one', () => {
    for (const mode of ['gregorian', 'jalali', 'hijri'] as const) {
      let month = startOfMonth(noon(2024, 1, 31), mode);

      for (let step = 0; step < 60; step += 1) {
        const next = stepMonth(month, 1, mode);
        const days = Math.round((+next - +month) / 86_400_000);

        expect(days).toBeGreaterThanOrEqual(28);
        expect(days).toBeLessThanOrEqual(31);
        expect(stepMonth(next, -1, mode).toDateString()).toBe(
          month.toDateString(),
        );

        month = next;
      }
    }
  });

  it('lays out whole weeks', () => {
    const { firstDay, weekend } = weekInfo('jalali');

    expect(firstDay).toBe(6);
    expect(weekend).toContain(5);

    const grid = monthGrid(noon(2026, 12, 23), 'jalali', firstDay);

    expect(grid.length % 7).toBe(0);
    expect(grid.filter(Boolean)).toHaveLength(30);
    expect(grid[grid.findIndex(Boolean)]?.getDay()).toBe(
      (firstDay + grid.findIndex(Boolean)) % 7,
    );
    expect(weekdayLabels('jalali', firstDay)[0].long).toBe('شنبه');
  });
});

describe('time zones', () => {
  const now = new Date('2026-07-01T22:00:00Z');

  it('formats midnight and noon in both clocks', () => {
    const midnight = new Date('2026-07-01T00:05:09Z');

    expect(timeParts(midnight, '24', 'UTC')).toEqual({
      time: '00:05',
      seconds: '09',
      period: '',
    });
    expect(timeParts(midnight, '12', 'UTC')).toMatchObject({
      time: '12:05',
      period: 'AM',
    });
  });

  it('knows day from night', () => {
    expect(isDaytime(now, 'UTC')).toBe(false);
    expect(isDaytime(now, 'Asia/Tokyo')).toBe(true);
  });

  it('compares zones, with half hours and dates', () => {
    const tehran = zoneDifference(now, 'Asia/Tehran');
    const utc = zoneDifference(now, 'UTC');

    expect(tehran.hours - utc.hours).toBe(3.5);
    expect(tehran.days - utc.days).toBe(1);
  });
});
