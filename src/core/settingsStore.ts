import { normalizePriceRows } from '@/feeds/prices/assets';
import { isTimeZone } from '@/lib/dates';
import { clamp, isRecord } from '@/lib/utils';

import type {
  Accent,
  AppState,
  City,
  Place,
  PomodoroRun,
  PriceRow,
  Surface,
  WidgetData,
  WidgetId,
  WidgetState,
  WorkspaceSettings,
} from './types';

import { IS_LINUX } from './constants';
import { createDoc } from './docs';
import { WIDGET_CATALOG } from './widgetCatalog';

export const THEMES = ['system', 'light', 'dark'] as const;
export const SURFACES: readonly Surface[] = ['solid', 'translucent', 'glass'];
export const ACCENTS: readonly Accent[] = [
  'gold',
  'mono',
  'blue',
  'green',
  'rose',
];

const DEFAULT_PLACE: Place = {
  name: 'New York',
  latitude: 40.71427,
  longitude: -74.00597,
};

const DEFAULT_CITIES: City[] = [
  { name: 'Tehran', timeZone: 'Asia/Tehran' },
  { name: 'Dubai', timeZone: 'Asia/Dubai' },
  { name: 'London', timeZone: 'Europe/London' },
  { name: 'New York', timeZone: 'America/New_York' },
];

function record(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function oneOf<T extends string>(
  value: unknown,
  options: readonly T[],
  fallback: T,
): T {
  return options.find((option) => option === value) ?? fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function num<T>(value: unknown, fallback: T): number | T {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function between(
  value: unknown,
  [min, max]: [number, number],
  fallback: number,
): number {
  return clamp(num(value, fallback), min, max);
}

function widgetStates(raw: unknown): Record<WidgetId, WidgetState> {
  const stored = record(raw);
  // Files from before a widget existed: leave the new one off, the user
  // already has a layout. Positions alone are not one.
  const firstRun = !Object.values(stored).some(
    (widget) => typeof record(widget).visible === 'boolean',
  );

  return Object.fromEntries(
    WIDGET_CATALOG.map((meta) => {
      // Prices takes over from Crypto until each of its values is saved.
      const old = record(meta.id === 'prices' ? stored.crypto : null);
      const saved = { ...old, ...record(stored[meta.id]) };
      const state: WidgetState = {
        visible: bool(saved.visible, firstRun && meta.visible),
        x: num(saved.x, 100),
        y: num(saved.y, 100),
        side: oneOf(saved.side, ['left', 'right'], meta.side),
      };
      return [meta.id, state];
    }),
  ) as Record<WidgetId, WidgetState>;
}

function normalizeWorkspace(raw: Record<string, unknown>): WorkspaceSettings {
  return {
    widgets: widgetStates(raw.widgets),
    locked: bool(raw.locked, true),
    keepOnTop: bool(raw.keepOnTop, false),
    autoArrange: bool(raw.autoArrange, true),
    edgeGap: between(raw.edgeGap, [0, 80], 12),
    widgetGap: between(raw.widgetGap, [0, 48], 12),
    startWithWindows: bool(raw.startWithWindows, true),
    initialized: bool(raw.initialized, false),
    theme: oneOf(raw.theme, THEMES, 'dark'),
    // Linux desktops give widgets no blur, and some no transparency.
    surface: oneOf(raw.surface, SURFACES, IS_LINUX ? 'solid' : 'translucent'),
    accent: oneOf(raw.accent, ACCENTS, 'gold'),
  };
}

function normalizePlace(weather: Record<string, unknown>): Place {
  const place = record(weather.place);

  if (typeof place.name === 'string' && place.name) {
    return {
      name: place.name,
      latitude: num(place.latitude, null),
      longitude: num(place.longitude, null),
    };
  }

  // Until 0.2 only the city name was saved.
  return typeof weather.city === 'string' && weather.city
    ? { name: weather.city, latitude: null, longitude: null }
    : DEFAULT_PLACE;
}

function normalizeCities(raw: unknown): City[] {
  if (!Array.isArray(raw)) return DEFAULT_CITIES;
  return raw
    .filter(isRecord)
    .flatMap(({ name, timeZone }) =>
      typeof name === 'string' && isTimeZone(timeZone)
        ? [{ name, timeZone }]
        : [],
    );
}

function normalizeRun(raw: unknown): PomodoroRun {
  const run = record(raw);
  return {
    phase: oneOf(run.phase, ['work', 'short', 'long'], 'work'),
    completed: num(run.completed, 0),
    endsAt: num(run.endsAt, null),
    remaining: num(run.remaining, null),
  };
}

function normalizeData(raw: Record<string, unknown>): WidgetData {
  const weather = record(raw.weather);
  const calendar = record(raw.calendar);
  const clock = record(raw.clock);
  const pomodoro = record(raw.pomodoro);

  return {
    weather: {
      place: normalizePlace(weather),
      units: oneOf(weather.units, ['c', 'f'], 'c'),
    },
    calendar: {
      mode: oneOf(calendar.mode, ['gregorian', 'jalali', 'hijri'], 'gregorian'),
    },
    clock: {
      timeFormat: oneOf(clock.timeFormat, ['12', '24'], '12'),
      timeZone: isTimeZone(clock.timeZone) ? clock.timeZone : null,
    },
    worldClock: { cities: normalizeCities(record(raw.worldClock).cities) },
    pomodoro: {
      work: between(pomodoro.work, [1, 120], 25),
      short: between(pomodoro.short, [1, 60], 5),
      long: between(pomodoro.long, [1, 60], 15),
      run: normalizeRun(pomodoro.run),
    },
    prices: {
      rows: normalizePriceRows(
        record(raw.prices).rows,
        record(raw.crypto).rows,
      ),
    },
  };
}

/** Accepts anything the file may hold, from any earlier version. */
export function normalizeSettings(file: unknown): AppState {
  const app = record(record(file).app);
  return {
    workspace: normalizeWorkspace(record(app.workspace)),
    data: normalizeData(record(app.data)),
  };
}

export const settingsDoc = createDoc('settings', normalizeSettings);

export function patchWorkspace(
  workspace: Partial<Omit<WorkspaceSettings, 'widgets'>> & {
    widgets?: Partial<Record<WidgetId, Partial<WidgetState>>>;
  },
): Promise<void> {
  return settingsDoc.patch({ app: { workspace } });
}

export function patchWidget(
  id: WidgetId,
  state: Partial<WidgetState>,
): Promise<void> {
  return patchWorkspace({ widgets: { [id]: state } });
}

export function patchData(data: {
  [Key in keyof WidgetData]?: Partial<WidgetData[Key]>;
}): Promise<void> {
  return settingsDoc.patch({ app: { data } });
}

export function setPriceRows(rows: PriceRow[]): Promise<void> {
  return patchData({ prices: { rows } });
}

/** First-run settings. Notes and tasks live in their own files and stay. */
export function resetSettings(): Promise<void> {
  const { startWithWindows } = settingsDoc.get().workspace;
  const { workspace, data } = normalizeSettings(null);
  return settingsDoc.patch({
    app: {
      workspace: { ...workspace, startWithWindows, initialized: true },
      data,
    },
  });
}
