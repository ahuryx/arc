import type { Editor } from '@tiptap/react';
import type { LucideIcon } from 'lucide-react';

import { isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useEditorState } from '@tiptap/react';
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link,
  List,
  ListChecks,
  ListOrdered,
  PanelLeft,
  Pin,
  Plus,
  Quote,
  Redo2,
  Strikethrough,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import type { Note } from '@/core/notesStore';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useUndoBar } from '@/components/undo-bar';
import { NOTES_LABEL, OPEN_NOTES_EVENT } from '@/core/constants';
import {
  addNote,
  deleteNoteForever,
  liveNotes,
  notesDoc,
  noteTitle,
  restoreNote,
  selectNote,
  setNotePinned,
  trashNote,
} from '@/core/notesStore';
import { useDoc } from '@/hooks/use-stores';
import { cn } from '@/lib/utils';
import { WindowFrame } from '@/shell/window-frame';

import { NoteBody } from './note-body';
import { useNoteEditor } from './use-note-editor';

interface Tool {
  label: string;
  icon: LucideIcon;
  run: (editor: Editor) => void;
  /** Node or mark that shows the button as pressed. */
  active?: [name: string, attributes?: object];
}

const TOOLS: Tool[][] = [
  [
    {
      label: 'Bold (Ctrl+B)',
      icon: Bold,
      run: (editor) => editor.chain().focus().toggleBold().run(),
      active: ['bold'],
    },
    {
      label: 'Italic (Ctrl+I)',
      icon: Italic,
      run: (editor) => editor.chain().focus().toggleItalic().run(),
      active: ['italic'],
    },
    {
      label: 'Strikethrough',
      icon: Strikethrough,
      run: (editor) => editor.chain().focus().toggleStrike().run(),
      active: ['strike'],
    },
    {
      label: 'Code',
      icon: Code,
      run: (editor) => editor.chain().focus().toggleCode().run(),
      active: ['code'],
    },
  ],
  ([1, 2, 3] as const).map((level) => ({
    label: `Heading ${level}`,
    icon: [Heading1, Heading2, Heading3][level - 1],
    run: (editor) => editor.chain().focus().toggleHeading({ level }).run(),
    active: ['heading', { level }],
  })),
  [
    {
      label: 'List',
      icon: List,
      run: (editor) => editor.chain().focus().toggleBulletList().run(),
      active: ['bulletList'],
    },
    {
      label: 'Numbered list',
      icon: ListOrdered,
      run: (editor) => editor.chain().focus().toggleOrderedList().run(),
      active: ['orderedList'],
    },
    {
      label: 'Checklist',
      icon: ListChecks,
      run: (editor) => editor.chain().focus().toggleTaskList().run(),
      active: ['taskList'],
    },
    {
      label: 'Quote',
      icon: Quote,
      run: (editor) => editor.chain().focus().toggleBlockquote().run(),
      active: ['blockquote'],
    },
  ],
  [
    {
      label: 'Undo (Ctrl+Z)',
      icon: Undo2,
      run: (editor) => editor.chain().focus().undo().run(),
    },
    {
      label: 'Redo (Ctrl+Y)',
      icon: Redo2,
      run: (editor) => editor.chain().focus().redo().run(),
    },
  ],
];

function LinkTool({ editor, active }: { editor: Editor; active: boolean }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');

  function save(): void {
    const address = url.trim();
    const href = /^[a-z][\d+\-.a-z]*:/i.test(address)
      ? address
      : `https://${address}`;
    const chain = editor.chain().focus().extendMarkRange('link');

    if (!address) chain.unsetLink().run();
    else if (active || !editor.state.selection.empty) {
      chain.setLink({ href }).run();
    } else {
      chain
        .insertContent({
          type: 'text',
          text: address,
          marks: [{ type: 'link', attrs: { href } }],
        })
        .run();
    }

    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        const { href } = editor.getAttributes('link');
        setUrl(typeof href === 'string' ? href : '');
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          title="Link"
          aria-label="Link"
          aria-pressed={active}
          className={cn(active && 'bg-accent text-foreground')}
        >
          <Link />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-2">
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <Input
            aria-label="Link address"
            placeholder="https://…"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
          />
          <Button type="submit">Save</Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => [
      ...TOOLS.flat().map((tool) =>
        tool.active ? current.isActive(...tool.active) : false,
      ),
      current.isActive('link'),
    ],
  });
  const tools = TOOLS.flat();

  return (
    <div role="toolbar" aria-label="Format" className="flex flex-wrap gap-3">
      {TOOLS.map((group, index) => (
        <div key={group[0].label} className="flex gap-0.5">
          {group.map((tool) => {
            const pressed = active[tools.indexOf(tool)];
            return (
              <Button
                key={tool.label}
                variant="ghost"
                size="icon"
                title={tool.label}
                aria-label={tool.label}
                aria-pressed={tool.active ? pressed : undefined}
                className={cn(pressed && 'bg-accent text-foreground')}
                onClick={() => tool.run(editor)}
              >
                <tool.icon />
              </Button>
            );
          })}
          {index === 0 ? (
            <LinkTool editor={editor} active={active[tools.length]} />
          ) : null}
        </div>
      ))}
    </div>
  );
}

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const SAVE_TEXT = {
  saved: 'Saved',
  saving: 'Saving…',
  failed: 'Not saved. Trying again…',
};

function NotePage({
  note,
  onDelete,
}: {
  note: Note;
  onDelete: (note: Note) => void;
}) {
  const { editor, saveState } = useNoteEditor(note);
  const words = useEditorState({
    editor,
    selector: ({ editor: { state } }) =>
      state.doc
        .textBetween(0, state.doc.content.size, ' ')
        .split(/\s+/)
        .filter(Boolean).length,
  });

  return (
    <>
      <div className="flex items-start gap-3 px-4 pb-2">
        <div className="flex-1">
          <Toolbar editor={editor} />
        </div>
        <Button
          variant="ghost"
          size="icon"
          title={note.pinned ? 'Unpin note' : 'Pin note'}
          aria-label="Pin note"
          aria-pressed={note.pinned}
          onClick={() => void setNotePinned(note.id, !note.pinned)}
        >
          <Pin className={cn(note.pinned && 'fill-brand text-brand')} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title="Delete note"
          aria-label="Delete note"
          onClick={() => onDelete(note)}
        >
          <Trash2 />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <NoteBody
          editor={editor}
          className="mx-auto w-full max-w-176 px-8 pt-4 pb-24 text-[15px] leading-[1.7]"
        />
      </div>
      <footer className="flex h-8 shrink-0 items-center gap-4 px-4 text-[12px] text-muted-foreground">
        <span className="flex-1">Edited {dateFormat.format(note.updated)}</span>
        <span>{words === 1 ? '1 word' : `${words} words`}</span>
        <span
          role="status"
          className={cn(saveState === 'failed' && 'text-down')}
        >
          {SAVE_TEXT[saveState]}
        </span>
      </footer>
    </>
  );
}

/** Second written line, to recognise a note in the list. */
function preview(body: string): string {
  const rest = body
    .split('\n')
    .filter((line) => line.trim())
    .slice(1);
  return rest.length > 0 ? noteTitle(rest.join('\n')) : '';
}

function NoteListItem({
  note,
  active,
  onOpen,
}: {
  note: Note;
  active: boolean;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-current={active}
        onClick={onOpen}
        className={cn(
          'flex w-full flex-col rounded-md px-2.5 py-1.5 text-start hover:bg-muted',
          active && 'bg-accent hover:bg-accent',
        )}
      >
        <span className="flex w-full items-center gap-1.5">
          <span
            className="min-w-0 flex-1 truncate text-[13px] font-medium"
            dir="auto"
          >
            {noteTitle(note.body)}
          </span>
          {note.pinned ? (
            <Pin
              className="size-3 shrink-0 fill-brand text-brand"
              aria-label="Pinned"
            />
          ) : null}
        </span>
        <span
          className="w-full truncate text-[12px] text-muted-foreground"
          dir="auto"
        >
          {preview(note.body) || dateFormat.format(note.updated)}
        </span>
      </button>
    </li>
  );
}

function TrashPage({ notes }: { notes: Note[] }) {
  return (
    <div className="mx-auto flex w-full max-w-176 flex-1 flex-col gap-3 overflow-y-auto px-8 py-4">
      <h2 className="text-[20px] font-semibold">Trash</h2>
      {notes.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          The trash is empty. Deleted notes stay here until you remove them.
        </p>
      ) : null}
      <ul className="divide-y">
        {notes.map((note) => (
          <li key={note.id} className="flex items-center gap-2 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium" dir="auto">
                {noteTitle(note.body)}
              </p>
              <p className="text-[12px] text-muted-foreground">
                Deleted {dateFormat.format(note.deleted ?? 0)}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void restoreNote(note.id)}
            >
              Restore
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-down hover:text-down"
              onClick={() => void deleteNoteForever(note.id)}
            >
              Delete forever
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The big notes window: list and search on the left, one note on the right. */
export default function NotesApp() {
  const state = useDoc(notesDoc);
  const [query, setQuery] = useState('');
  const [sidebar, setSidebar] = useState(true);
  const [trashOpen, setTrashOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const { undoBar, offerUndo } = useUndoBar();

  const live = liveNotes(state).sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.updated - a.updated,
  );
  const trash = state.notes
    .filter((note) => note.deleted != null)
    .sort((a, b) => (b.deleted ?? 0) - (a.deleted ?? 0));
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = live.filter((note) => {
    const text = note.body.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const active = live.find((note) => note.id === state.active) ?? live.at(0);

  const create = useCallback(() => {
    setQuery('');
    setTrashOpen(false);
    addNote();
  }, []);

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('note');
    if (wanted) void selectNote(wanted);
    if (!isTauri()) return;

    const opened = listen<{ note?: string }>(
      OPEN_NOTES_EVENT,
      (event) => {
        if (!event.payload.note) return;
        setTrashOpen(false);
        void selectNote(event.payload.note);
      },
      { target: NOTES_LABEL },
    );
    return () => void opened.then((stop) => stop());
  }, []);

  useEffect(() => {
    async function toggleFullscreen(): Promise<void> {
      const win = getCurrentWindow();
      await win.setFullscreen(!(await win.isFullscreen()));
    }

    function onKeyDown(event: KeyboardEvent): void {
      const key = event.key.toLowerCase();
      const command = event.ctrlKey || event.metaKey;

      if (command && key === 'n') {
        create();
      } else if (command && key === 'f') {
        // The field may only appear with this change.
        flushSync(() => setSidebar(true));
        searchRef.current?.select();
      } else if (command && key === 'w') {
        void getCurrentWindow().close();
      } else if (key === 'f11') {
        void toggleFullscreen();
      } else {
        return;
      }

      event.preventDefault();
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [create]);

  return (
    <WindowFrame
      title="Notes"
      resizable
      start={
        <Button
          variant="ghost"
          size="icon"
          title="Show or hide the list"
          aria-label="Show or hide the list"
          aria-pressed={sidebar}
          onClick={() => setSidebar(!sidebar)}
        >
          <PanelLeft />
        </Button>
      }
    >
      <div className="relative flex min-h-0 flex-1">
        {sidebar ? (
          <aside className="flex w-60 shrink-0 flex-col gap-2 border-e px-2.5 pb-2">
            <div className="flex gap-1.5">
              <Input
                ref={searchRef}
                type="search"
                dir="auto"
                value={query}
                placeholder="Search notes"
                aria-label="Search notes"
                onChange={(event) => setQuery(event.target.value)}
              />
              <Button
                title="New note (Ctrl+N)"
                aria-label="New note"
                className="w-8 shrink-0 px-0"
                onClick={create}
              >
                <Plus />
              </Button>
            </div>
            <ul
              aria-label="Notes"
              className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto"
            >
              {found.map((note) => (
                <NoteListItem
                  key={note.id}
                  note={note}
                  active={note === active && !trashOpen}
                  onOpen={() => {
                    setTrashOpen(false);
                    void selectNote(note.id);
                  }}
                />
              ))}
              {query && found.length === 0 ? (
                <li className="px-2.5 py-1.5 text-[12px] text-muted-foreground">
                  No note contains “{query}”.
                </li>
              ) : null}
            </ul>
            <Button
              variant="ghost"
              className={cn(
                'justify-start px-2.5',
                trashOpen && 'bg-accent text-foreground',
              )}
              aria-pressed={trashOpen}
              onClick={() => setTrashOpen(!trashOpen)}
            >
              <Trash2 />
              Trash{trash.length > 0 ? ` (${trash.length})` : ''}
            </Button>
          </aside>
        ) : null}
        <main className="relative flex min-w-0 flex-1 flex-col">
          {trashOpen ? (
            <TrashPage notes={trash} />
          ) : active ? (
            <NotePage
              key={active.id}
              note={active}
              onDelete={({ id }) => {
                void trashNote(id);
                offerUndo({
                  message: 'Note moved to the trash',
                  undo: () => void restoreNote(id),
                });
              }}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 pb-16">
              <p className="text-[14px] text-muted-foreground">
                Write down your first note.
              </p>
              <Button onClick={create}>New note</Button>
            </div>
          )}
          {undoBar}
        </main>
      </div>
    </WindowFrame>
  );
}
