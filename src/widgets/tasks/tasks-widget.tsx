import { Plus, X } from 'lucide-react';
import { useState } from 'react';

import type { Task } from '@/core/tasksStore';

import { Ring } from '@/components/ring';
import { Button } from '@/components/ui/button';
import { useUndoBar } from '@/components/undo-bar';
import {
  addTask,
  deleteTasks,
  patchTask,
  restoreTasks,
  tasksDoc,
} from '@/core/tasksStore';
import { useDoc } from '@/hooks/use-stores';
import { cn, textDirection } from '@/lib/utils';

function NewTask() {
  const [text, setText] = useState('');

  return (
    <form
      className="flex items-center gap-2.5 border-b px-4 pb-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!text.trim()) return;
        void addTask(text.trim());
        setText('');
      }}
    >
      <Plus className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <input
        dir="auto"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Add a task"
        aria-label="Add a task"
        className="h-7 min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
      />
    </form>
  );
}

function TaskRow({
  task,
  onDelete,
}: {
  task: Task;
  onDelete: (task: Task) => void;
}) {
  const done = task.done != null;

  return (
    <li
      dir={textDirection(task.text)}
      className="group flex items-start gap-2.5 rounded-md px-2 py-1 hover:bg-muted"
    >
      <input
        type="checkbox"
        checked={done}
        aria-label={`Done: ${task.text}`}
        className="mt-[3px] size-3.5 shrink-0 cursor-default accent-brand"
        onChange={() =>
          void patchTask(task.id, { done: done ? null : Date.now() })
        }
      />
      {/* Remounts when another window edits the text. */}
      <textarea
        key={task.text}
        dir="auto"
        rows={1}
        defaultValue={task.text}
        aria-label="Task"
        className={cn(
          'field-sizing-content min-w-0 flex-1 resize-none bg-transparent text-[13px]/5 outline-none',
          done && 'text-muted-foreground line-through',
        )}
        onKeyDown={(event) => {
          if (event.key === 'Escape') event.currentTarget.value = task.text;
          if (event.key !== 'Escape' && event.key !== 'Enter') return;
          event.preventDefault();
          event.currentTarget.blur();
        }}
        onBlur={(event) => {
          const text = event.currentTarget.value.trim();
          if (!text) onDelete(task);
          else if (text !== task.text) void patchTask(task.id, { text });
        }}
      />
      <Button
        variant="ghost"
        size="icon"
        className="-my-0.5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        title="Delete task"
        aria-label={`Delete: ${task.text}`}
        onClick={() => onDelete(task)}
      >
        <X />
      </Button>
    </li>
  );
}

export function TasksWidget() {
  const tasks = useDoc(tasksDoc);
  const done = tasks.filter((task) => task.done != null);
  const { undoBar, offerUndo } = useUndoBar();

  function remove(removed: Task[], message: string): void {
    void deleteTasks(removed);
    offerUndo({ message, undo: () => void restoreTasks(removed) });
  }

  return (
    <div className="relative flex h-full flex-col">
      <NewTask />
      <ul className="min-h-0 flex-1 overflow-y-auto px-2 py-1.5">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            onDelete={(removed) => remove([removed], 'Task deleted')}
          />
        ))}
      </ul>
      {tasks.length > 0 ? (
        <div className="flex h-9 shrink-0 items-center gap-2 ps-4 pe-2 text-[12px] text-muted-foreground">
          <Ring value={done.length / tasks.length} size={16} stroke={3} />
          <span className="flex-1">
            {done.length} of {tasks.length} done
          </span>
          {done.length > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => remove(done, 'Finished tasks deleted')}
            >
              Clear done
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="px-6 pb-24 text-center text-[13px] text-muted-foreground">
          Nothing to do. Type a task above and press Enter.
        </p>
      )}
      {undoBar}
    </div>
  );
}
