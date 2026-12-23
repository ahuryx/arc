import type { ReactNode } from 'react';

import { ArrowDown, ArrowUp, X } from 'lucide-react';

import { Button } from '@/components/ui/button';

/** Rows that can be moved and removed. */
export function SortableList<T>({
  items,
  itemKey,
  itemName,
  onChange,
  children,
}: {
  items: T[];
  itemKey: (item: T) => string;
  itemName: (item: T) => string;
  onChange: (items: T[]) => void;
  children: (item: T, index: number) => ReactNode;
}) {
  function move(index: number, step: -1 | 1): void {
    const next = [...items];
    next.splice(index + step, 0, ...next.splice(index, 1));
    onChange(next);
  }

  return (
    <ul className="divide-y">
      {items.map((item, index) => (
        <li key={itemKey(item)} className="flex min-h-11 items-center gap-1">
          {children(item, index)}
          <Button
            variant="ghost"
            size="icon"
            disabled={index === 0}
            aria-label={`Move ${itemName(item)} up`}
            onClick={() => move(index, -1)}
          >
            <ArrowUp />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={index === items.length - 1}
            aria-label={`Move ${itemName(item)} down`}
            onClick={() => move(index, 1)}
          >
            <ArrowDown />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Remove ${itemName(item)}`}
            onClick={() => onChange(items.filter((other) => other !== item))}
          >
            <X />
          </Button>
        </li>
      ))}
    </ul>
  );
}
