import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';

/** `?label=` opens a window's page in a plain browser during development. */
export const WINDOW_LABEL = isTauri()
  ? getCurrentWebviewWindow().label
  : (new URLSearchParams(window.location.search).get('label') ?? '');
