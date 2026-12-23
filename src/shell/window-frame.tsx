import type { ReactNode } from 'react';

import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Minus, Square, X } from 'lucide-react';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { notesDoc } from '@/core/notesStore';
import { useAppearance } from '@/hooks/use-appearance';

/** Title bar and body of the Settings and Notes windows. */
export function WindowFrame({
  title,
  resizable = false,
  start,
  children,
}: {
  title: string;
  resizable?: boolean;
  /** Extra control before the title. */
  start?: ReactNode;
  children: ReactNode;
}) {
  useAppearance();

  useEffect(() => {
    if (!isTauri()) return;
    const closing = getCurrentWindow().onCloseRequested(async () => {
      // Leaving the editor saves the note; wait until it is on disk.
      (document.activeElement as HTMLElement | null)?.blur();
      await notesDoc.settled();
    });
    return () => void closing.then((stop) => stop());
  }, []);

  return (
    <div
      data-window
      className="flex size-full flex-col overflow-hidden window-surface"
    >
      <header
        data-tauri-drag-region
        className="flex h-10 shrink-0 items-center gap-0.5 px-1.5"
      >
        {start}
        <h1 className="pointer-events-none flex-1 ps-2 text-[13px] font-semibold">
          {title}
        </h1>
        {resizable ? (
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Minimize"
              onClick={() => void getCurrentWindow().minimize()}
            >
              <Minus />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Maximize"
              onClick={() => void getCurrentWindow().toggleMaximize()}
            >
              <Square className="size-3!" />
            </Button>
          </>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close"
          onClick={() => void getCurrentWindow().close()}
        >
          <X />
        </Button>
      </header>
      {children}
    </div>
  );
}
