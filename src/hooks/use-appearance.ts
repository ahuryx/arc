import { useEffect, useSyncExternalStore } from 'react';

import { PLATFORM } from '@/core/constants';

import { useSettings } from './use-stores';

const osDark = window.matchMedia('(prefers-color-scheme: dark)');

function subscribe(listener: () => void): () => void {
  osDark.addEventListener('change', listener);
  return () => osDark.removeEventListener('change', listener);
}

/** Puts the saved theme on the page; index.css does the rest. */
export function useAppearance(): void {
  const { theme, surface, accent } = useSettings().workspace;
  const systemIsDark = useSyncExternalStore(subscribe, () => osDark.matches);
  const dark = theme === 'system' ? systemIsDark : theme === 'dark';

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', dark);
    root.dataset.surface = surface;
    root.dataset.accent = accent;
    root.dataset.platform = PLATFORM;
  }, [dark, surface, accent]);
}
