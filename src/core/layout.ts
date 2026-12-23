import type { ArrangeSide, WidgetId } from './types';

import { WIDGET_WIDTH } from './constants';

/** Physical pixels. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface StackItem {
  id: WidgetId;
  side: ArrangeSide;
  /** Logical pixels. */
  height: number;
}

interface StackOptions {
  area: Rect;
  scale: number;
  /** Logical pixels. */
  edgeGap: number;
  widgetGap: number;
}

/** Stack widgets down the left and right screen edges, in columns. */
export function stackWidgets(
  items: StackItem[],
  { area, scale, edgeGap, widgetGap }: StackOptions,
): Map<WidgetId, { x: number; y: number }> {
  const positions = new Map<WidgetId, { x: number; y: number }>();
  const width = WIDGET_WIDTH * scale;
  const edge = edgeGap * scale;
  const gap = widgetGap * scale;
  const top = area.y + edge;
  const bottom = area.y + area.height - edge;

  for (const side of ['left', 'right'] as const) {
    let y = top;
    let column = 0;

    for (const item of items) {
      if (item.side !== side) continue;
      const height = item.height * scale;

      if (y > top && y + height > bottom) {
        column += 1;
        y = top;
      }

      const offset = edge + column * (width + gap);
      const x =
        side === 'left'
          ? area.x + offset
          : area.x + area.width - width - offset;
      // Window positions are whole pixels.
      positions.set(item.id, { x: Math.round(x), y: Math.round(y) });
      y += height + gap;
    }
  }

  return positions;
}

/** Enough of the widget is on some screen to see it and grab its header. */
export function isReachable(widget: Rect, screens: Rect[]): boolean {
  const margin = 40;
  return screens.some(
    (screen) =>
      widget.x + widget.width > screen.x + margin &&
      widget.x < screen.x + screen.width - margin &&
      widget.y >= screen.y - margin &&
      widget.y < screen.y + screen.height - margin,
  );
}
