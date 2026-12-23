import type { Editor } from '@tiptap/react';

import { EditorContent } from '@tiptap/react';

import { cn } from '@/lib/utils';

export function NoteBody({
  editor,
  className,
}: {
  editor: Editor;
  className?: string;
}) {
  return (
    <EditorContent
      editor={editor}
      className={cn('note-body flex flex-1 flex-col', className)}
    />
  );
}
