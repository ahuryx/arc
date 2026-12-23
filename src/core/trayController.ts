import { defaultWindowIcon } from '@tauri-apps/api/app';
import { Menu } from '@tauri-apps/api/menu';
import { TrayIcon } from '@tauri-apps/api/tray';

import { addNote } from './notesStore';
import { patchWidget, patchWorkspace, settingsDoc } from './settingsStore';
import { WIDGET_CATALOG } from './widgetCatalog';
import {
  openNotesWindow,
  openSettingsWindow,
  syncWindows,
} from './widgetManager';

const TRAY_ID = 'arc-tray';

function buildMenu(quit: () => void): Promise<Menu> {
  const { workspace } = settingsDoc.get();

  return Menu.new({
    items: [
      {
        text: 'Widgets',
        items: WIDGET_CATALOG.map(({ id, title }) => ({
          text: title,
          checked: workspace.widgets[id].visible,
          action: () =>
            void patchWidget(id, {
              visible: !settingsDoc.get().workspace.widgets[id].visible,
            }),
        })),
      },
      { text: 'Notes', action: () => void openNotesWindow() },
      { text: 'New note', action: () => void openNotesWindow(addNote()) },
      { item: 'Separator' },
      {
        text: 'Lock widgets',
        checked: workspace.locked,
        action: () => void patchWorkspace({ locked: !workspace.locked }),
      },
      {
        text: 'Keep on top',
        checked: workspace.keepOnTop,
        action: () => void patchWorkspace({ keepOnTop: !workspace.keepOnTop }),
      },
      {
        text: 'Arrange now',
        action: () => void syncWindows({ arrange: true }),
      },
      { item: 'Separator' },
      { text: 'Settings…', action: () => void openSettingsWindow() },
      { text: 'Quit Arc', action: quit },
    ],
  });
}

/** Shows the tray icon and keeps the check marks in its menu up to date. */
export async function initTray(quit: () => void): Promise<void> {
  // A reload in development leaves the old icon behind.
  await TrayIcon.removeById(TRAY_ID).catch(() => null);

  let menu = await buildMenu(quit);
  let shown = '';
  const tray = await TrayIcon.new({
    id: TRAY_ID,
    menu,
    showMenuOnLeftClick: false,
    tooltip: 'Arc',
    icon: (await defaultWindowIcon()) ?? undefined,
    action: (event) => {
      if (
        event.type === 'Click' &&
        event.button === 'Left' &&
        event.buttonState === 'Up'
      ) {
        void openSettingsWindow();
      }
    },
  });

  async function refresh(): Promise<void> {
    const { workspace } = settingsDoc.get();
    const checks = JSON.stringify([
      workspace.locked,
      workspace.keepOnTop,
      WIDGET_CATALOG.map(({ id }) => workspace.widgets[id].visible),
    ]);
    if (checks === shown) return;
    shown = checks;

    const old = menu;
    menu = await buildMenu(quit);
    await tray.setMenu(menu);
    await old.close();
  }

  let queue = refresh();
  settingsDoc.subscribe(() => {
    queue = queue.then(refresh).catch((error: unknown) => {
      console.error('[tray] refresh failed', error);
    });
  });
}
