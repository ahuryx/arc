import { isRecord } from '@/lib/utils';

import { createDoc } from './docs';

export interface Note {
  id: string;
  /** Markdown. The first line is the title. */
  body: string;
  created: number;
  updated: number;
  pinned: boolean;
  /** When it was moved to the trash; null = not deleted. */
  deleted: number | null;
}

export interface NotesState {
  notes: Note[];
  /** Note shown in the widget. */
  active: string | null;
}

function normalizeNotes(raw: unknown): NotesState {
  const file = isRecord(raw) ? raw : {};
  const entries = Object.entries(isRecord(file.notes) ? file.notes : {});
  const notes = entries.flatMap(([id, value]): Note[] => {
    if (!isRecord(value)) return [];
    return [
      {
        id,
        body: typeof value.body === 'string' ? value.body : '',
        created: Number(value.created) || 0,
        updated: Number(value.updated) || 0,
        pinned: value.pinned === true,
        deleted: Number(value.deleted) || null,
      },
    ];
  });

  return {
    notes: notes.sort((a, b) => a.created - b.created),
    active: typeof file.active === 'string' ? file.active : null,
  };
}

export const notesDoc = createDoc('notes', normalizeNotes);

function patchNote(id: string, note: Partial<Note> | null): Promise<void> {
  return notesDoc.patch({ notes: { [id]: note } });
}

export function saveNoteBody(id: string, body: string): Promise<void> {
  return patchNote(id, { body, updated: Date.now() });
}

export function setNotePinned(id: string, pinned: boolean): Promise<void> {
  return patchNote(id, { pinned });
}

export function trashNote(id: string): Promise<void> {
  return patchNote(id, { deleted: Date.now() });
}

export function restoreNote(id: string): Promise<void> {
  return patchNote(id, { deleted: null });
}

export function deleteNoteForever(id: string): Promise<void> {
  return patchNote(id, null);
}

export function selectNote(id: string): Promise<void> {
  return notesDoc.patch({ active: id });
}

/** Creates an empty note and shows it in the widget. */
export function addNote(): string {
  const id = crypto.randomUUID();
  const now = Date.now();
  void notesDoc.patch({
    active: id,
    notes: { [id]: { body: '', created: now, updated: now } },
  });
  return id;
}

export function liveNotes(state: NotesState): Note[] {
  return state.notes.filter((note) => note.deleted == null);
}

/** First written line without its markdown marks. */
export function noteTitle(body: string): string {
  const line = body
    .split('\n')
    .map((part) =>
      part
        .replaceAll('\\', '')
        .replace(/^\s*(?:#{1,6}|[*+\->]|\d+\.)\s+/, '')
        .replace(/^\[[ x]\]\s*/i, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/[*\\_`~]/g, '')
        .trim(),
    )
    .find(Boolean);
  return line ?? 'New note';
}

/**
 * Versions before 1.0 kept notes inside settings.json. Copy them once; the old
 * copy stays there, so going back to an older version loses nothing.
 */
export function importedNotes(settingsFile: unknown): object | null {
  const app = isRecord(settingsFile) ? settingsFile.app : null;
  const data = isRecord(app) ? app.data : null;
  const old = isRecord(data) ? data.notes : null;
  const tabs = isRecord(old) && Array.isArray(old.tabs) ? old.tabs : [];
  const now = Date.now();
  const notes = tabs
    .filter(isRecord)
    .filter((tab) => typeof tab.body === 'string' && tab.body.trim() !== '')
    .map((tab, index) => [
      typeof tab.id === 'string' && tab.id ? tab.id : `tab-${index + 1}`,
      { body: tab.body, created: now + index, updated: now },
    ]);

  if (notes.length === 0) return null;
  return {
    notes: Object.fromEntries(notes) as object,
    active: isRecord(old) ? old.active : null,
  };
}
