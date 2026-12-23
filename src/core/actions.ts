import { emitTo } from '@tauri-apps/api/event';

import {
  ARRANGE_EVENT,
  CONTROLLER_LABEL,
  OPEN_NOTES_EVENT,
  OPEN_SETTINGS_EVENT,
  QUIT_EVENT,
} from './constants';

/** Requests any window can send to the controller. */

export function openSettings(tab?: string): void {
  void emitTo(CONTROLLER_LABEL, OPEN_SETTINGS_EVENT, { tab });
}

export function openNotes(note?: string): void {
  void emitTo(CONTROLLER_LABEL, OPEN_NOTES_EVENT, { note });
}

export function arrangeWidgets(): void {
  void emitTo(CONTROLLER_LABEL, ARRANGE_EVENT);
}

export function quitApp(): void {
  void emitTo(CONTROLLER_LABEL, QUIT_EVENT);
}
