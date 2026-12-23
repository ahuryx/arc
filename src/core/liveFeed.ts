export type FeedStatus = 'connecting' | 'error' | 'live';

export interface LiveFeedSnapshot<T> {
  data: T;
  status: FeedStatus;
  error: string | null;
  /** Time of the last good answer; 0 = none yet. */
  ts: number;
}

export interface LiveFeed<T> {
  getSnapshot: () => LiveFeedSnapshot<T>;
  /** Polls while there is a listener. */
  subscribe: (listener: () => void) => () => void;
}

interface CreatePollingFeedOptions<T> {
  intervalMs: number;
  fetch: () => Promise<T>;
  initial: T;
}

export function createPollingFeed<T>(
  options: CreatePollingFeedOptions<T>,
): LiveFeed<T> {
  const listeners = new Set<() => void>();
  let snapshot: LiveFeedSnapshot<T> = {
    data: options.initial,
    status: 'connecting',
    error: null,
    ts: 0,
  };
  let timer: number | undefined;
  let busy = false;

  async function refresh(): Promise<void> {
    if (busy) return;
    busy = true;

    try {
      const data = await options.fetch();
      snapshot = { data, status: 'live', error: null, ts: Date.now() };
    } catch (error) {
      snapshot = {
        ...snapshot,
        status: 'error',
        error: error instanceof Error ? error.message : String(error),
      };
    } finally {
      busy = false;
    }

    for (const listener of listeners) listener();
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);

      if (listeners.size === 1) {
        void refresh();
        timer = window.setInterval(() => void refresh(), options.intervalMs);
      }

      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.clearInterval(timer);
      };
    },
  };
}
