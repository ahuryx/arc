import type { Monitor } from '@tauri-apps/api/window';

import { LogicalSize, PhysicalPosition } from '@tauri-apps/api/dpi';
import { emitTo } from '@tauri-apps/api/event';
import {
  getAllWebviewWindows,
  WebviewWindow,
} from '@tauri-apps/api/webviewWindow';
import {
  availableMonitors,
  Effect,
  EffectState,
  getCurrentWindow,
  primaryMonitor,
} from '@tauri-apps/api/window';

import type { Rect } from './layout';
import type { Surface, WidgetId, WorkspaceSettings } from './types';
import type { WidgetMeta } from './widgetCatalog';

import {
  IS_LINUX,
  IS_MAC,
  NOTES_LABEL,
  OPEN_NOTES_EVENT,
  OPEN_SETTINGS_EVENT,
  SETTINGS_LABEL,
  WIDGET_WIDTH,
} from './constants';
import { isReachable, stackWidgets } from './layout';
import { patchWorkspace, settingsDoc } from './settingsStore';
import { WIDGET_CATALOG, widgetHeight, widgetLabel } from './widgetCatalog';

/** Only the controller window imports this module: it owns all others. */

const CORNER_RADIUS = 10;

interface Applied {
  look?: string;
  height?: number;
  position?: string;
  onTop?: boolean;
  transparent?: boolean;
}

/** What each window was last told, to send only what changed. */
const applied = new Map<string, Applied>();

function appliedTo(label: string): Applied {
  let state = applied.get(label);

  if (!state) {
    state = {};
    applied.set(label, state);
  }

  return state;
}

/** Transparent windows need a compositor on Linux, so only when asked for. */
function needsTransparency(surface: Surface): boolean {
  return !IS_LINUX || surface !== 'solid';
}

async function applyLook(
  win: WebviewWindow,
  { theme, surface }: WorkspaceSettings,
): Promise<void> {
  const state = appliedTo(win.label);
  const look = `${theme}/${surface}`;
  if (state.look === look) return;
  await win.setTheme(theme === 'system' ? null : theme);

  if (surface === 'solid') {
    if (state.look != null) await win.clearEffects();
  } else if (IS_MAC) {
    await win.setEffects({
      // Before macOS 26 there is no Liquid Glass; the second one is used.
      effects:
        surface === 'glass'
          ? [Effect.LiquidGlassRegular, Effect.HudWindow]
          : [Effect.HudWindow],
      state: EffectState.Active,
      radius: CORNER_RADIUS,
    });
  } else if (!IS_LINUX) {
    await win.setEffects({ effects: [Effect.Acrylic] });
  }

  state.look = look;
}

/** Settings and Notes too, or widgets on top would cover them. */
async function applyOnTop(win: WebviewWindow): Promise<void> {
  const state = appliedTo(win.label);
  const { keepOnTop } = settingsDoc.get().workspace;
  if (state.onTop === keepOnTop) return;
  await win.setAlwaysOnTop(keepOnTop);
  state.onTop = keepOnTop;
}

async function placeWindow(
  win: WebviewWindow,
  wanted: { height: number; at: Point | undefined },
): Promise<void> {
  const state = appliedTo(win.label);
  const { height, at } = wanted;

  if (state.height !== height) {
    await win.setSize(new LogicalSize(WIDGET_WIDTH, height));
    state.height = height;
  }

  if (at && state.position !== `${at.x},${at.y}`) {
    await win.setPosition(new PhysicalPosition(at.x, at.y));
    state.position = `${at.x},${at.y}`;
  }
}

function appUrl(role: string, params: Record<string, string> = {}): string {
  return `index.html?${new URLSearchParams({ role, ...params }).toString()}`;
}

type WindowOptions = ConstructorParameters<typeof WebviewWindow>[1];

/** Creates a hidden window; the caller shows it once it is in place. */
async function createWindow(
  label: string,
  options: WindowOptions,
): Promise<WebviewWindow> {
  const { workspace } = settingsDoc.get();
  const transparent = needsTransparency(workspace.surface);
  const win = new WebviewWindow(label, {
    decorations: false,
    shadow: true,
    visible: false,
    transparent,
    ...options,
  });

  await new Promise<void>((resolve, reject) => {
    void win.once('tauri://created', () => resolve());
    void win.once('tauri://error', (event) =>
      reject(new Error(`${label}: ${String(event.payload)}`)),
    );
  });
  applied.set(label, { transparent });
  await applyLook(win, workspace);
  return win;
}

async function destroyWindow(win: WebviewWindow): Promise<void> {
  applied.delete(win.label);
  const gone = new Promise<void>((resolve) => {
    void win.once('tauri://destroyed', () => resolve());
    window.setTimeout(resolve, 2000);
  });
  await win.destroy();
  await gone;
}

function toRect({ workArea: { position, size } }: Monitor): Rect {
  return {
    x: position.x,
    y: position.y,
    width: size.width,
    height: size.height,
  };
}

/**
 * Windows puts an invisible resize border around windows and counts it in
 * their position. The controller window has the same one.
 */
async function frameInset(): Promise<number> {
  const win = getCurrentWindow();
  const [inner, outer] = await Promise.all([
    win.innerPosition(),
    win.outerPosition(),
  ]);
  return inner.x - outer.x;
}

interface Point {
  x: number;
  y: number;
}

interface Desktop {
  open: Map<string, WebviewWindow>;
  /** Widgets that have a place in the layout. */
  places: Map<WidgetId, Point>;
  /** Work areas, the main screen first. */
  screens: Rect[];
  /** Move widgets even when they should be in place already. */
  force: boolean;
}

/** Where a widget was left, or the main screen when that place is gone. */
function savedPlace(id: WidgetId, height: number, screens: Rect[]): Point {
  const { x, y } = settingsDoc.get().workspace.widgets[id];
  const saved = { x: Math.round(x), y: Math.round(y) };
  return isReachable({ ...saved, width: WIDGET_WIDTH, height }, screens)
    ? saved
    : { x: screens[0].x + 40, y: screens[0].y + 40 };
}

function openWidget(meta: WidgetMeta, height: number): Promise<WebviewWindow> {
  return createWindow(widgetLabel(meta.id), {
    url: appUrl('widget'),
    title: meta.title,
    width: WIDGET_WIDTH,
    height,
    resizable: false,
    maximizable: false,
    skipTaskbar: true,
    focus: false,
  });
}

async function syncWidget(
  meta: WidgetMeta,
  { open, places, screens, force }: Desktop,
): Promise<void> {
  const { id } = meta;
  const { workspace, data } = settingsDoc.get();
  const label = widgetLabel(id);
  const height = widgetHeight(id, data);
  const state = appliedTo(label);
  let win = open.get(label);

  if (
    win &&
    (!workspace.widgets[id].visible ||
      state.transparent !== needsTransparency(workspace.surface))
  ) {
    await destroyWindow(win);
    win = undefined;
  }

  if (!workspace.widgets[id].visible) return;
  const isNew = !win;
  const { x, y } = workspace.widgets[id];
  // Also right after the user dragged the widget.
  if (win) state.position = force ? undefined : `${x},${y}`;
  win ??= await openWidget(meta, height);
  await placeWindow(win, {
    height,
    at: places.get(id) ?? (isNew ? savedPlace(id, height, screens) : undefined),
  });
  await applyLook(win, workspace);
  await applyOnTop(win);
  if (isNew) await win.show();
}

async function syncOnce(arrange: boolean): Promise<void> {
  const { workspace, data } = settingsDoc.get();
  const monitors = await availableMonitors();
  const main = (await primaryMonitor()) ?? monitors.at(0);
  // No screen right now, e.g. a locked remote session.
  if (!main) return;

  const [windows, inset] = await Promise.all([
    getAllWebviewWindows(),
    frameInset(),
  ]);
  const screens = [main, ...monitors].map(toRect);
  const open = new Map(windows.map((win) => [win.label, win]));
  const shown = WIDGET_CATALOG.filter(
    ({ id }) => workspace.widgets[id].visible,
  );
  const places =
    arrange || workspace.autoArrange
      ? stackWidgets(
          shown.map(({ id }) => ({
            id,
            side: workspace.widgets[id].side,
            height: widgetHeight(id, data),
          })),
          {
            area: { ...screens[0], x: screens[0].x - inset },
            scale: main.scaleFactor,
            edgeGap: workspace.edgeGap,
            widgetGap: workspace.widgetGap,
          },
        )
      : new Map<WidgetId, Point>();

  await Promise.all([
    ...WIDGET_CATALOG.map((meta) =>
      syncWidget(meta, { open, places, screens, force: arrange }),
    ),
    ...[SETTINGS_LABEL, NOTES_LABEL].map(async (label) => {
      const win = open.get(label);

      if (win) {
        await applyLook(win, workspace);
        await applyOnTop(win);
      } else {
        applied.delete(label);
      }
    }),
  ]);

  // Remember the layout, so widgets stay put when auto-arrange is turned off.
  const moved = [...places].filter(([id, place]) => {
    const { x, y } = workspace.widgets[id];
    return x !== place.x || y !== place.y;
  });

  if (moved.length > 0) {
    await patchWorkspace({ widgets: Object.fromEntries(moved) });
  }
}

let running: Promise<void> | null = null;
let requested = false;
let arrangeRequested = false;

/**
 * Make the windows match the saved settings. One run at a time, and always
 * from the newest settings: quick changes cannot overtake each other.
 */
export function syncWindows({ arrange = false } = {}): Promise<void> {
  requested = true;

  arrangeRequested ||= arrange;

  async function run(): Promise<void> {
    while (requested) {
      const arrangeNow = arrangeRequested;
      requested = false;
      arrangeRequested = false;

      try {
        // eslint-disable-next-line no-await-in-loop -- one run at a time
        await syncOnce(arrangeNow);
      } catch (error) {
        console.error('[windows] sync failed', error);
      }
    }

    running = null;
  }

  running ??= run();
  return running;
}

/** Re-place widgets when a screen is added, removed or changed. */
export function watchMonitors(): void {
  let known: string | null = null;

  async function check(): Promise<void> {
    const now = JSON.stringify(await availableMonitors());

    if (known != null && now !== known) {
      const { workspace } = settingsDoc.get();
      await syncWindows({ arrange: workspace.autoArrange });
    }

    known = now;
  }

  void check();
  window.setInterval(() => void check(), 30_000);
}

/** Opens a window, or brings it forward and tells it what to show. */
async function openWindow(
  label: string,
  { event, payload }: { event: string; payload: Record<string, string> },
  options: WindowOptions,
): Promise<void> {
  const existing = await WebviewWindow.getByLabel(label);

  if (existing) {
    await emitTo(label, event, payload);
    await existing.unminimize();
    await existing.setFocus();
    return;
  }

  const win = await createWindow(label, {
    url: appUrl(label, payload),
    center: true,
    focus: true,
    ...options,
  });
  await applyOnTop(win);
  await win.show();
  await win.setFocus();
}

export function openSettingsWindow(tab?: string): Promise<void> {
  const payload: Record<string, string> = tab ? { tab } : {};
  return openWindow(
    SETTINGS_LABEL,
    { event: OPEN_SETTINGS_EVENT, payload },
    {
      title: 'Arc settings',
      width: 760,
      height: 620,
      resizable: false,
      maximizable: false,
    },
  );
}

export function openNotesWindow(note?: string): Promise<void> {
  const payload: Record<string, string> = note ? { note } : {};
  return openWindow(
    NOTES_LABEL,
    { event: OPEN_NOTES_EVENT, payload },
    {
      title: 'Arc notes',
      width: 1040,
      height: 700,
      minWidth: 620,
      minHeight: 400,
    },
  );
}
