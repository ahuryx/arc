import { use, useEffect, useState, useSyncExternalStore } from 'react';

import type { Doc } from '@/core/docs';
import type { LiveFeed, LiveFeedSnapshot } from '@/core/liveFeed';
import type { AppState } from '@/core/types';

import { settingsDoc } from '@/core/settingsStore';

export function useLiveFeed<T>(feed: LiveFeed<T>): LiveFeedSnapshot<T> {
  return useSyncExternalStore(feed.subscribe, feed.getSnapshot);
}

/** A saved document, re-rendered on changes from any window. Suspends. */
export function useDoc<T>(doc: Doc<T>): T {
  use(doc.load());
  return useSyncExternalStore(doc.subscribe, doc.get);
}

export function useSettings(): AppState {
  return useDoc(settingsDoc);
}

/** Current time, updated on every full second or minute. */
export function useNow(every: 'minute' | 'second'): Date {
  const [now, setNow] = useState(() => new Date());
  const step = every === 'second' ? 1000 : 60_000;

  useEffect(() => {
    let timer: number;

    function tick(): void {
      setNow(new Date());
      timer = window.setTimeout(tick, step - (Date.now() % step));
    }

    tick();
    return () => window.clearTimeout(timer);
  }, [step]);

  return now;
}
