import type { ReactNode } from 'react';

import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';

const VISIBLE_MS = 7000;

interface Undo {
  message: string;
  undo: () => void;
}

/** A short-lived line that offers to take back a delete. */
export function useUndoBar(): {
  undoBar: ReactNode;
  offerUndo: (offer: Undo) => void;
} {
  const [offer, setOffer] = useState<Undo | null>(null);

  useEffect(() => {
    if (!offer) return;
    const timer = window.setTimeout(() => setOffer(null), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [offer]);

  const undoBar = offer ? (
    <div
      role="status"
      className="absolute inset-x-2 bottom-2 z-10 flex animate-in items-center justify-between gap-2 rounded-md border bg-popover py-1 ps-3 pe-1 text-[12px] shadow-md fade-in-0 slide-in-from-bottom-2"
    >
      <span className="truncate">{offer.message}</span>
      <Button
        variant="ghost"
        size="sm"
        className="text-brand hover:text-brand"
        onClick={() => {
          offer.undo();
          setOffer(null);
        }}
      >
        Undo
      </Button>
    </div>
  ) : null;

  return { undoBar, offerUndo: setOffer };
}
