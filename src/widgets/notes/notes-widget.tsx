import { Maximize2, Plus, Trash2 } from 'lucide-react';

import type { Note } from '@/core/notesStore';

import { Button } from '@/components/ui/button';
import { useUndoBar } from '@/components/undo-bar';
import { openNotes } from '@/core/actions';
import {
  addNote,
  liveNotes,
  notesDoc,
  noteTitle,
  restoreNote,
  selectNote,
  trashNote,
} from '@/core/notesStore';
import { useDoc } from '@/hooks/use-stores';
import { cn } from '@/lib/utils';
import { NoteBody } from '@/notes/note-body';
import { useNoteEditor } from '@/notes/use-note-editor';

function ActiveNote({ note }: { note: Note }) {
  const { editor, saveState } = useNoteEditor(note);

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <NoteBody
          editor={editor}
          className="px-4 pt-1 pb-3 text-[13px] leading-relaxed"
        />
      </div>
      {saveState === 'failed' ? (
        <p role="alert" className="px-4 pb-2 text-[12px] text-down">
          Not saved. Trying again…
        </p>
      ) : null}
    </>
  );
}

function showChip(chip: HTMLElement | null): void {
  chip?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}

export function NotesWidget() {
  const state = useDoc(notesDoc);
  const notes = liveNotes(state).sort(
    (a, b) => Number(b.pinned) - Number(a.pinned),
  );
  const active = notes.find((note) => note.id === state.active) ?? notes.at(0);
  const { undoBar, offerUndo } = useUndoBar();

  function remove({ id }: Note): void {
    void trashNote(id);
    offerUndo({ message: 'Note deleted', undo: () => void restoreNote(id) });
  }

  return (
    <div className="relative flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-0.5 ps-2.5 pe-1.5 pb-1">
        <div
          className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto"
          style={{ scrollbarWidth: 'none' }}
          onWheel={(event) => {
            event.currentTarget.scrollLeft += event.deltaY;
          }}
        >
          {notes.map((note) => (
            <button
              key={note.id}
              ref={note === active ? showChip : undefined}
              type="button"
              dir="auto"
              aria-pressed={note === active}
              title={noteTitle(note.body)}
              onClick={() => void selectNote(note.id)}
              className={cn(
                'max-w-28 shrink-0 truncate rounded-md px-1.5 py-1 text-[12px] text-muted-foreground hover:text-foreground',
                note === active && 'bg-accent text-foreground',
              )}
            >
              {noteTitle(note.body)}
            </button>
          ))}
        </div>
        {active ? (
          <Button
            variant="ghost"
            size="icon"
            title="Delete this note"
            aria-label="Delete this note"
            onClick={() => remove(active)}
          >
            <Trash2 />
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          title="New note"
          aria-label="New note"
          onClick={addNote}
        >
          <Plus />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title="Open the notes window"
          aria-label="Open the notes window"
          onClick={() => openNotes(active?.id)}
        >
          <Maximize2 />
        </Button>
      </div>
      {active ? (
        <ActiveNote key={active.id} note={active} />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 pb-8">
          <p className="text-[13px] text-muted-foreground">No notes yet.</p>
          <Button size="sm" onClick={addNote}>
            New note
          </Button>
        </div>
      )}
      {undoBar}
    </div>
  );
}
