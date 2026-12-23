import { describe, expect, it, test } from 'vitest';

import { mergePatch } from './docs';
import { isReachable, stackWidgets } from './layout';
import { importedNotes, noteTitle } from './notesStore';
import { nextRun, pauseRun, startRun, timeLeft } from './pomodoro';
import { normalizeSettings } from './settingsStore';

const SCREEN = { x: 0, y: 0, width: 1920, height: 1040 };

describe('settings', () => {
  it('starts with defaults when there is no file', () => {
    const { workspace, data } = normalizeSettings(null);

    expect(workspace.initialized).toBe(false);
    expect(workspace.widgets.clock.visible).toBe(true);
    expect(data.prices.rows.length).toBeGreaterThan(0);
  });

  it('reads a 0.2 file', () => {
    const { workspace, data } = normalizeSettings({
      app: {
        workspace: {
          initialized: true,
          theme: 'dark',
          widgets: { crypto: { visible: true, x: 5, y: 6, side: 'right' } },
        },
        data: {
          weather: { city: 'Shiraz', units: 'f' },
          crypto: {
            rows: [
              { symbol: 'TON', quote: 'usd' },
              { symbol: 'USDT', quote: 'toman' },
              { symbol: 'NOPE', quote: 'usd' },
            ],
          },
        },
      },
    });

    expect(workspace.theme).toBe('dark');
    expect(workspace.widgets.prices).toEqual({
      visible: true,
      x: 5,
      y: 6,
      side: 'right',
    });
    // New widgets do not appear on their own in an existing layout.
    expect(workspace.widgets.tasks.visible).toBe(false);
    expect(data.weather.place.name).toBe('Shiraz');
    expect(data.prices.rows).toEqual([
      { asset: 'GRAM', quote: 'USD' },
      { asset: 'USDT', quote: 'TOMAN' },
    ]);
  });

  it('keeps Prices visible after only its position was saved', () => {
    const { workspace } = normalizeSettings({
      app: {
        workspace: {
          widgets: { crypto: { visible: true }, prices: { x: 1, y: 2 } },
        },
      },
    });

    expect(workspace.widgets.prices).toMatchObject({ visible: true, x: 1 });
  });

  it('shows the default widgets when only positions were saved', () => {
    const { workspace } = normalizeSettings({
      app: { workspace: { initialized: true, widgets: { clock: { x: 4 } } } },
    });

    expect(workspace.widgets.clock).toMatchObject({ visible: true, x: 4 });
    expect(workspace.widgets.notes.visible).toBe(true);
  });

  it('repairs wrong values', () => {
    const { workspace, data } = normalizeSettings({
      app: {
        workspace: { theme: 'pink', edgeGap: 9999, widgets: { clock: 7 } },
        data: { pomodoro: { work: 'x' }, clock: { timeZone: 'Mars/Base' } },
      },
    });

    expect(workspace.theme).toBe('dark');
    expect(workspace.edgeGap).toBe(80);
    expect(data.pomodoro.work).toBe(25);
    expect(data.clock.timeZone).toBeNull();
  });
});

describe('notes', () => {
  it('imports the notes of older versions', () => {
    const imported = importedNotes({
      app: {
        data: {
          notes: {
            active: 'b',
            tabs: [
              { id: 'a', body: '# One' },
              { id: 'b', body: 'Two' },
              { id: 'c', body: ' ' },
            ],
          },
        },
      },
    });

    expect(imported).toMatchObject({
      active: 'b',
      notes: { a: { body: '# One' }, b: { body: 'Two' } },
    });
    expect(importedNotes({ app: {} })).toBeNull();
  });

  it('takes the title from the first written line', () => {
    expect(noteTitle('\n\n## **Plan** for _today_')).toBe('Plan for today');
    expect(noteTitle('- [ ] خرید نان')).toBe('خرید نان');
    expect(noteTitle('- \\[ \\] milk')).toBe('milk');
    expect(noteTitle('')).toBe('New note');
  });
});

test('merges patches like the Rust side', () => {
  expect(
    mergePatch(
      { a: { x: 1, y: 2 }, list: [1, 2] },
      { a: { x: null, z: 3 }, list: [9], b: { c: null, d: 1 } },
    ),
  ).toEqual({ a: { y: 2, z: 3 }, list: [9], b: { d: 1 } });
});

describe('layout', () => {
  const options = { area: SCREEN, scale: 1, edgeGap: 12, widgetGap: 10 };

  it('stacks both sides and wraps into a new column', () => {
    const places = stackWidgets(
      [
        { id: 'clock', side: 'left', height: 600 },
        { id: 'notes', side: 'left', height: 600 },
        { id: 'weather', side: 'right', height: 200 },
      ],
      options,
    );

    expect(places.get('clock')).toEqual({ x: 12, y: 12 });
    expect(places.get('notes')).toEqual({ x: 322, y: 12 });
    expect(places.get('weather')).toEqual({ x: 1608, y: 12 });
  });

  it('gives whole pixels on scaled screens', () => {
    const places = stackWidgets(
      [
        { id: 'clock', side: 'right', height: 101 },
        { id: 'notes', side: 'right', height: 101 },
      ],
      { ...options, scale: 1.25 },
    );

    for (const { x, y } of places.values()) {
      expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
    }
  });

  it('knows when a widget is off every screen', () => {
    const widget = { x: 2500, y: 100, width: 300, height: 200 };

    expect(isReachable(widget, [SCREEN])).toBe(false);
    expect(isReachable(widget, [SCREEN, { ...SCREEN, x: 1920 }])).toBe(true);
  });
});

describe('pomodoro', () => {
  const durations = { work: 25, short: 5, long: 15 };
  const idle = {
    phase: 'work' as const,
    completed: 0,
    endsAt: null,
    remaining: null,
  };

  it('keeps the time left over a pause and over sleep', () => {
    const paused = pauseRun(startRun(idle, durations, 0), durations, 60_000);

    expect(timeLeft(paused, durations, 9e9)).toBe(24 * 60_000);

    const resumed = startRun(paused, durations, 9e9);

    expect(timeLeft(resumed, durations, 9e9 + 1000)).toBe(24 * 60_000 - 1000);
  });

  it('takes a long break after every fourth round', () => {
    expect(nextRun(idle, durations, 0).phase).toBe('short');
    expect(nextRun({ ...idle, completed: 3 }, durations, 0)).toEqual({
      phase: 'long',
      completed: 4,
      endsAt: 15 * 60_000,
      remaining: null,
    });
    expect(nextRun({ ...idle, phase: 'long' }, durations, 0).phase).toBe(
      'work',
    );
  });
});
