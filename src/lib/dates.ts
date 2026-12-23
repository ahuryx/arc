import type { CalendarMode, TimeFormat } from '@/core/types';

const DAY_MS = 86_400_000;

/** `numbers` finds day and month; `display` is how people read them. */
const CALENDARS: Record<CalendarMode, { numbers: string; display: string }> = {
  gregorian: { numbers: 'en-US-u-ca-gregory', display: 'en-US' },
  jalali: { numbers: 'en-US-u-ca-persian', display: 'fa-IR-u-ca-persian' },
  hijri: {
    numbers: 'en-US-u-ca-islamic-umalqura',
    display: 'ar-SA-u-ca-islamic-umalqura-nu-arab',
  },
};

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = locale + JSON.stringify(options);
  let found = formatters.get(key);

  if (!found) {
    found = new Intl.DateTimeFormat(locale, options);
    formatters.set(key, found);
  }

  return found;
}

/** True for an IANA zone id this runtime can format (e.g. Asia/Tehran, UTC). */
export function isTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false;

  try {
    formatter('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Short label: America/New_York → New York. */
export function timeZoneLabel(timeZone: string): string {
  return (timeZone.split('/').pop() ?? timeZone).replace(/_/g, ' ');
}

/** null zone = device time. `period` is AM/PM, empty for 24-hour time. */
export function timeParts(
  date: Date,
  timeFormat: TimeFormat,
  timeZone: string | null,
): { time: string; seconds: string; period: string } {
  const parts = Object.fromEntries(
    formatter('en-US', {
      hour: timeFormat === '12' ? 'numeric' : '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: timeFormat === '12' ? 'h12' : 'h23',
      timeZone: timeZone ?? undefined,
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return {
    time: `${parts.hour}:${parts.minute}`,
    seconds: parts.second,
    period: parts.dayPeriod ?? '',
  };
}

/** Device time as text, e.g. 9:05 PM or 21:05. */
export function formatTime(date: Date, timeFormat: TimeFormat): string {
  const { time, period } = timeParts(date, timeFormat, null);
  return period ? `${time} ${period}` : time;
}

/** Date and clock of a zone, read as if they were UTC. */
function wallClock(date: Date, timeZone: string | null): number {
  const parts = Object.fromEntries(
    formatter('en-US-u-ca-gregory', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hourCycle: 'h23',
      timeZone: timeZone ?? undefined,
    })
      .formatToParts(date)
      .map((part) => [part.type, Number(part.value)]),
  );
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
}

/** Roughly daytime: 6 in the morning to 6 in the evening. */
export function isDaytime(date: Date, timeZone: string | null): boolean {
  const hour = (wallClock(date, timeZone) % DAY_MS) / 3_600_000;
  return hour >= 6 && hour < 18;
}

/** How a zone differs from the device: hours, and calendar days. */
export function zoneDifference(
  date: Date,
  timeZone: string,
): { hours: number; days: number } {
  const there = wallClock(date, timeZone);
  const here = wallClock(date, null);
  return {
    hours: Math.round((there - here) / 900_000) / 4,
    days: Math.floor(there / DAY_MS) - Math.floor(here / DAY_MS),
  };
}

/** Date parts in the order people write them; CLDR puts the year first. */
function writeDate(
  date: Date,
  mode: CalendarMode,
  { timeZone, order }: { timeZone: string | null; order: string[] },
): string {
  const parts = formatter(CALENDARS[mode].display, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: timeZone ?? undefined,
  }).formatToParts(date);
  return order
    .map((type) => parts.find((part) => part.type === type)?.value ?? '')
    .join(' ');
}

/** Wednesday, December 23 or چهارشنبه ۲ دی ۱۴۰۵. */
export function formatDate(
  date: Date,
  mode: CalendarMode,
  timeZone: string | null,
): string {
  if (mode !== 'gregorian') {
    const order = ['weekday', 'day', 'month', 'year'];
    return writeDate(date, mode, { timeZone, order });
  }

  return formatter(CALENDARS.gregorian.display, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: timeZone ?? undefined,
  }).format(date);
}

export function formatMonth(month: Date, mode: CalendarMode): string {
  return writeDate(month, mode, { timeZone: null, order: ['month', 'year'] });
}

export function formatDay(date: Date, mode: CalendarMode): string {
  const parts = formatter(CALENDARS[mode].display, {
    day: 'numeric',
  }).formatToParts(date);
  return parts.find((part) => part.type === 'day')?.value ?? '';
}

function dayOfMonth(date: Date, mode: CalendarMode): number {
  return Number(
    formatter(CALENDARS[mode].numbers, { day: 'numeric' }).format(date),
  );
}

/** Noon, so that daylight saving never moves a date to another day. */
function addDays(date: Date, days: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
    12,
  );
}

export function startOfMonth(date: Date, mode: CalendarMode): Date {
  return addDays(date, 1 - dayOfMonth(date, mode));
}

/** First day of the next (1) or previous (-1) month. */
export function stepMonth(month: Date, step: -1 | 1, mode: CalendarMode): Date {
  // No month has more than 31 days, and none has fewer than 28.
  return startOfMonth(
    addDays(startOfMonth(month, mode), step > 0 ? 31 : -1),
    mode,
  );
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

interface WeekInfo {
  /** 1 = Monday … 7 = Sunday. */
  firstDay: number;
  weekend: number[];
}

/** First weekday and weekend, as 0 = Sunday … 6 = Saturday. */
export function weekInfo(mode: CalendarMode): WeekInfo {
  const region = {
    gregorian: navigator.language,
    jalali: 'fa-IR',
    hijri: 'ar-SA',
  };
  const locale = new Intl.Locale(region[mode]) as Intl.Locale & {
    getWeekInfo?: () => WeekInfo;
    weekInfo?: WeekInfo;
  };
  const info = locale.getWeekInfo?.() ?? locale.weekInfo;
  return {
    firstDay: (info?.firstDay ?? 7) % 7,
    weekend: (info?.weekend ?? [6, 7]).map((day) => day % 7),
  };
}

export function weekdayLabels(
  mode: CalendarMode,
  firstDay: number,
): { short: string; long: string }[] {
  const locale = CALENDARS[mode].display;
  return Array.from({ length: 7 }, (_, index) => {
    // 2023-01-01 was a Sunday.
    const day = new Date(2023, 0, 1 + firstDay + index, 12);
    const long = formatter(locale, { weekday: 'long' }).format(day);
    return {
      long,
      short:
        mode === 'gregorian'
          ? long.slice(0, 2)
          : formatter(locale, { weekday: 'narrow' }).format(day),
    };
  });
}

/** Cells of a month, week by week; null = outside the month. */
export function monthGrid(
  month: Date,
  mode: CalendarMode,
  firstDay: number,
): (Date | null)[] {
  const start = startOfMonth(month, mode);
  const next = stepMonth(start, 1, mode);
  const length = Math.round((next.getTime() - start.getTime()) / DAY_MS);
  const lead = (start.getDay() - firstDay + 7) % 7;
  const cells = Math.ceil((lead + length) / 7) * 7;

  return Array.from({ length: cells }, (_, index) => {
    const day = index - lead;
    return day >= 0 && day < length ? addDays(start, day) : null;
  });
}
