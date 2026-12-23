import type { Editor } from '@tiptap/react';

import { openUrl } from '@tauri-apps/plugin-opener';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import Placeholder from '@tiptap/extension-placeholder';
import { Extension, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Markdown } from 'tiptap-markdown';

import type { Note } from '@/core/notesStore';

import { saveNoteBody } from '@/core/notesStore';

const SAVE_DELAY_MS = 400;
const RETRY_DELAY_MS = 3000;

/** Bullets on the right for Persian lists. Lines are done in index.css. */
const AutoDirection = Extension.create({
  name: 'autoDirection',
  addGlobalAttributes: () => [
    {
      types: ['bulletList', 'orderedList', 'taskList', 'blockquote'],
      attributes: {
        dir: { default: 'auto', renderHTML: () => ({ dir: 'auto' }) },
      },
    },
  ],
});

const EXTENSIONS = [
  AutoDirection,
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false, autolink: true },
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Placeholder.configure({ placeholder: 'Write a note…' }),
  Markdown.configure({
    html: false,
    transformPastedText: true,
    transformCopiedText: true,
  }),
];

function markdownOf(editor: Editor): string {
  const { markdown } = editor.storage as unknown as {
    markdown: { getMarkdown: () => string };
  };
  return markdown.getMarkdown();
}

export type SaveState = 'failed' | 'saved' | 'saving';

/**
 * An editor for one note. Give the component that calls it `key={note.id}`:
 * each note then has its own undo history.
 */
export function useNoteEditor(note: Note): {
  editor: Editor;
  saveState: SaveState;
} {
  const { id, body } = note;
  const [saveState, setSaveState] = useState<SaveState>('saved');
  /** Body that the file and the editor agreed on last. */
  const syncedRef = useRef(body);
  /** The same text as this editor writes it, null when a save failed. */
  const savedRef = useRef<string | null>(null);
  const editedRef = useRef(false);
  const timerRef = useRef<number | undefined>(undefined);

  const save = useCallback(
    async (editor: Editor): Promise<void> => {
      window.clearTimeout(timerRef.current);
      if (!editedRef.current) return;
      editedRef.current = false;
      const markdown = markdownOf(editor);

      // The editor also reports its own tidying up, e.g. on the first click.
      // Do not rewrite a note that nobody changed.
      if (markdown === savedRef.current) {
        setSaveState('saved');
        return;
      }

      syncedRef.current = markdown;
      savedRef.current = markdown;

      try {
        await saveNoteBody(id, markdown);
        if (!editedRef.current) setSaveState('saved');
      } catch (error) {
        console.error('[notes] save failed', error);
        editedRef.current = true;
        savedRef.current = null;
        setSaveState('failed');
        timerRef.current = window.setTimeout(
          () => void save(editor),
          RETRY_DELAY_MS,
        );
      }
    },
    [id],
  );

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: body,
    editorProps: {
      attributes: { 'aria-label': 'Note', spellcheck: 'false' },
      handleClick(_view, _position, event) {
        const link = (event.target as Element | null)?.closest('a');
        if (!link) return false;
        void openUrl(link.href);
        return true;
      },
    },
    onCreate({ editor: current }) {
      savedRef.current = markdownOf(current);
    },
    onUpdate({ editor: current }) {
      editedRef.current = true;
      setSaveState('saving');
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(
        () => void save(current),
        SAVE_DELAY_MS,
      );
    },
    // Hiding the widget, quitting and switching notes all take the focus.
    onBlur: ({ editor: current }) => void save(current),
  });

  // The note was changed in another window. Unsaved typing here wins.
  useEffect(() => {
    if (body === syncedRef.current || editedRef.current) return;
    syncedRef.current = body;
    editor.commands.setContent(body, { emitUpdate: false });
    savedRef.current = markdownOf(editor);
  }, [body, editor]);

  useEffect(() => () => void save(editor), [editor, save]);

  return { editor, saveState };
}
