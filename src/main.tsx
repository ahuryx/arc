import type { ComponentType } from 'react';

import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';

import {
  CONTROLLER_LABEL,
  NOTES_LABEL,
  SETTINGS_LABEL,
} from './core/constants';
import { WINDOW_LABEL } from './core/windowLabel';
import './index.css';

function showError(error: unknown): void {
  console.error('[boot]', error);
  const root = document.getElementById('root');
  if (!root) return;
  root.className = 'window-surface p-3 text-xs select-text';
  root.textContent = `Arc could not start this window. ${String(error)}`;
}

async function render(
  page: Promise<{ default: ComponentType }>,
): Promise<void> {
  const { default: Page } = await page;
  const root = document.getElementById('root');
  if (!root) throw new Error('#root is missing');
  createRoot(root, { onUncaughtError: showError }).render(
    <StrictMode>
      <Suspense>
        <Page />
      </Suspense>
    </StrictMode>,
  );
}

/** The browser menu (Refresh, Save as…) only makes sense where text is edited. */
document.addEventListener('contextmenu', (event) => {
  const target = event.target as Element | null;

  if (!target?.closest('input, textarea, [contenteditable="true"]')) {
    event.preventDefault();
  }
});

async function start(): Promise<void> {
  switch (WINDOW_LABEL) {
    case CONTROLLER_LABEL:
      await import('./controller');
      break;

    case SETTINGS_LABEL:
      await render(import('./settings/settings-app'));
      break;

    case NOTES_LABEL:
      await render(import('./notes/notes-app'));
      break;

    default:
      await render(import('./App'));
  }
}

void start().catch(showError);
