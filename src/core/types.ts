export type WidgetId =
  | 'calendar'
  | 'clock'
  | 'notes'
  | 'pomodoro'
  | 'prices'
  | 'system'
  | 'tasks'
  | 'weather'
  | 'worldClock';

export type ArrangeSide = 'left' | 'right';

/** Light or dark; `system` follows the OS. */
export type ThemeId = 'dark' | 'light' | 'system';

/** What widgets are made of. `glass` is macOS only. */
export type Surface = 'glass' | 'solid' | 'translucent';

export type Accent = 'blue' | 'gold' | 'green' | 'mono' | 'rose';

export interface WidgetState {
  visible: boolean;
  x: number;
  y: number;
  /** Which edge column auto-arrange uses. */
  side: ArrangeSide;
}

/** Shell and layout prefs, not widget content. */
export interface WorkspaceSettings {
  widgets: Record<WidgetId, WidgetState>;
  locked: boolean;
  keepOnTop: boolean;
  /** When true, any change that moves widgets re-stacks them. */
  autoArrange: boolean;
  edgeGap: number;
  widgetGap: number;
  startWithWindows: boolean;
  initialized: boolean;
  theme: ThemeId;
  surface: Surface;
  accent: Accent;
}

export type CalendarMode = 'gregorian' | 'hijri' | 'jalali';

export type TimeFormat = '12' | '24';

export interface Place {
  name: string;
  /** Null until looked up (cities saved by older versions). */
  latitude: number | null;
  longitude: number | null;
}

export interface City {
  name: string;
  /** IANA id, e.g. Asia/Tehran. */
  timeZone: string;
}

/** `asset` and `quote` are codes from feeds/prices/assets.ts. */
export interface PriceRow {
  asset: string;
  quote: string;
}

export type PomodoroPhase = 'long' | 'short' | 'work';

export interface PomodoroRun {
  phase: PomodoroPhase;
  /** Finished focus rounds. */
  completed: number;
  /** Wall-clock end while running; null while paused. */
  endsAt: number | null;
  /** Milliseconds left while paused; null = a full phase. */
  remaining: number | null;
}

export interface PomodoroDurations {
  work: number;
  short: number;
  long: number;
}

/** Per-widget content prefs. */
export interface WidgetData {
  weather: { place: Place; units: 'c' | 'f' };
  calendar: { mode: CalendarMode };
  /** `timeZone` null = device time. */
  clock: { timeFormat: TimeFormat; timeZone: string | null };
  worldClock: { cities: City[] };
  pomodoro: PomodoroDurations & { run: PomodoroRun };
  prices: { rows: PriceRow[] };
}

export interface AppState {
  workspace: WorkspaceSettings;
  data: WidgetData;
}
