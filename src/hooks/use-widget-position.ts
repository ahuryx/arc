import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useEffect } from 'react';

import type { WidgetId } from '@/core/types';

import { patchWidget, settingsDoc } from '@/core/settingsStore';

import { useSettings } from './use-stores';

const SETTLE_MS = 300;

/** Saves where the user drags this widget. Returns whether it is locked. */
export function useWidgetPosition(id: WidgetId): boolean {
  useEffect(() => {
    if (!isTauri()) return;
    let timer: number | undefined;

    const moved = getCurrentWindow().onMoved(({ payload: { x, y } }) => {
      window.clearTimeout(timer);
      // While locked, only the controller moves widgets, and it saves that.
      if (settingsDoc.get().workspace.locked) return;
      timer = window.setTimeout(
        () => void patchWidget(id, { x, y }),
        SETTLE_MS,
      );
    });

    // Alt+F4 hides the widget instead of leaving it switched on but gone.
    const closing = getCurrentWindow().onCloseRequested((event) => {
      event.preventDefault();
      void patchWidget(id, { visible: false });
    });

    return () => {
      window.clearTimeout(timer);
      void moved.then((stop) => stop());
      void closing.then((stop) => stop());
    };
  }, [id]);

  return useSettings().workspace.locked;
}
