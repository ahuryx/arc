import { isRecord } from '@/lib/utils';

import { createDoc } from './docs';

export interface Task {
  id: string;
  text: string;
  created: number;
  /** When it was finished; null = still open. */
  done: number | null;
}

/** Open tasks in the order they were added, then finished ones, newest first. */
function normalizeTasks(raw: unknown): Task[] {
  const entries = isRecord(raw) && isRecord(raw.tasks) ? raw.tasks : {};
  const tasks = Object.entries(entries).flatMap(([id, value]): Task[] =>
    isRecord(value) && typeof value.text === 'string'
      ? [
          {
            id,
            text: value.text,
            created: Number(value.created) || 0,
            done: Number(value.done) || null,
          },
        ]
      : [],
  );
  const open = tasks.filter((task) => task.done == null);
  const done = tasks.filter((task) => task.done != null);
  return [
    ...open.sort((a, b) => a.created - b.created),
    ...done.sort((a, b) => (b.done ?? 0) - (a.done ?? 0)),
  ];
}

export const tasksDoc = createDoc('tasks', normalizeTasks);

export function addTask(text: string): Promise<void> {
  return tasksDoc.patch({
    tasks: { [crypto.randomUUID()]: { text, created: Date.now() } },
  });
}

export function patchTask(
  id: string,
  task: Partial<Omit<Task, 'id'>>,
): Promise<void> {
  return tasksDoc.patch({ tasks: { [id]: task } });
}

export function deleteTasks(tasks: Task[]): Promise<void> {
  return tasksDoc.patch({
    tasks: Object.fromEntries(tasks.map((task) => [task.id, null])),
  });
}

export function restoreTasks(tasks: Task[]): Promise<void> {
  return tasksDoc.patch({
    tasks: Object.fromEntries(tasks.map(({ id, ...task }) => [id, task])),
  });
}
