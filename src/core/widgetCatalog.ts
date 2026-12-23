import { clamp } from '@/lib/utils';

import type { ArrangeSide, WidgetData, WidgetId } from './types';

import { IS_LINUX, WIDGET_HEADER_HEIGHT } from './constants';

/** Widget metadata only, no React (controller-safe). */
export interface WidgetMeta {
  id: WidgetId;
  title: string;
  /** Default column. */
  side: ArrangeSide;
  /** Shown on first run. */
  visible: boolean;
}

/** Also the stacking order inside a column. */
export const WIDGET_CATALOG: WidgetMeta[] = [
  { id: 'clock', title: 'Clock', side: 'left', visible: true },
  { id: 'calendar', title: 'Calendar', side: 'left', visible: true },
  { id: 'prices', title: 'Prices', side: 'left', visible: true },
  { id: 'worldClock', title: 'World clock', side: 'left', visible: false },
  { id: 'weather', title: 'Weather', side: 'right', visible: true },
  { id: 'tasks', title: 'Tasks', side: 'right', visible: true },
  { id: 'notes', title: 'Notes', side: 'right', visible: true },
  { id: 'pomodoro', title: 'Pomodoro', side: 'right', visible: false },
  { id: 'system', title: 'System', side: 'right', visible: false },
];

const PRICE_ROW = 48;
const MAX_PRICE_ROWS = 8;
const CITY_ROW = 52;
const MAX_CITY_ROWS = 7;

/** GTK does not make a window of fixed size any lower than this. */
const MIN_HEIGHT = IS_LINUX ? 200 : 0;

/** Window height that fits the content without scrolling. */
export function widgetHeight(id: WidgetId, data: WidgetData): number {
  const content: Record<WidgetId, number> = {
    // The clock needs no title, so its header lies over the content.
    clock: 148 - WIDGET_HEADER_HEIGHT,
    calendar: 262,
    // Rows, then the status line.
    prices: clamp(data.prices.rows.length, 2, MAX_PRICE_ROWS) * PRICE_ROW + 34,
    worldClock:
      clamp(data.worldClock.cities.length, 2, MAX_CITY_ROWS) * CITY_ROW + 10,
    weather: 204,
    tasks: 264,
    notes: 284,
    pomodoro: 264,
    system: 136,
  };
  return Math.max(content[id] + WIDGET_HEADER_HEIGHT, MIN_HEIGHT);
}

export function widgetLabel(id: WidgetId): string {
  return `widget-${id}`;
}
