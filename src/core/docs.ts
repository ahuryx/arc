import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

import { isRecord } from '@/lib/utils';

export type DocName = 'notes' | 'settings' | 'tasks';

interface Snapshot {
  rev: number;
  value: unknown;
}

export interface Doc<T> {
  get: () => T;
  load: () => Promise<void>;
  /** JSON merge patch: null deletes a key, arrays are replaced whole. */
  patch: (patch: object) => Promise<void>;
  /** The saved file as is; null = there is none yet. */
  raw: () => unknown;
  /** Resolves when every patch so far has been written or has failed. */
  settled: () => Promise<unknown>;
  subscribe: (listener: () => void) => () => void;
}

/** RFC 7396. Mirrors `merge` in src-tauri/src/docs.rs. */
export function mergePatch(target: unknown, patch: unknown): unknown {
  if (!isRecord(patch)) return patch;
  const result = new Map(Object.entries(isRecord(target) ? target : {}));

  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    if (value === null) result.delete(key);
    else result.set(key, mergePatch(result.get(key), value));
  }

  return Object.fromEntries(result);
}

/**
 * A saved document shared by all windows. Rust owns the file and merges the
 * patches; this window shows its own unsaved patches on top right away.
 */
export function createDoc<T>(
  name: DocName,
  normalize: (raw: unknown) => T,
): Doc<T> {
  const listeners = new Set<() => void>();
  let saved: Snapshot = { rev: -1, value: null };
  let pending: object[] = [];
  let current = normalize(null);
  let loading: Promise<void> | null = null;
  /** Patches go out one by one, so a later one is never applied first. */
  let writes: Promise<unknown> = Promise.resolve();

  function update(next?: Snapshot): void {
    if (next && next.rev > saved.rev) saved = next;
    current = normalize(pending.reduce<unknown>(mergePatch, saved.value));
    for (const listener of listeners) listener();
  }

  async function read(): Promise<void> {
    // Plain browser (`pnpm dev`): nothing is saved.
    if (!isTauri()) {
      update({ rev: 0, value: null });
      return;
    }

    await listen<Snapshot>(`doc:${name}`, (event) => update(event.payload));
    update(await invoke<Snapshot>('doc_read', { name }));
  }

  return {
    get: () => current,
    load() {
      loading ??= read();
      return loading;
    },
    async patch(patch) {
      if (!isTauri()) {
        update({ rev: saved.rev + 1, value: mergePatch(saved.value, patch) });
        return;
      }

      pending = [...pending, patch];
      update();
      const write = writes.then(() =>
        invoke<Snapshot>('doc_patch', { name, patch }),
      );
      writes = write.catch(() => null);
      let next: Snapshot | undefined;

      try {
        next = await write;
      } finally {
        pending = pending.filter((item) => item !== patch);
        update(next);
      }
    },
    raw: () => saved.value,
    settled: () => writes,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
