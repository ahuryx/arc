import type { ReactNode } from 'react';

import { useEffect, useId, useState } from 'react';

import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface PickerItem {
  key: string;
  label: string;
  detail?: string;
}

interface SearchPickerProps<T extends PickerItem> {
  /** The button that opens the list. */
  trigger: ReactNode;
  placeholder: string;
  /** Matching items; may ask a server. */
  search: (query: string) => Promise<T[]> | T[];
  onPick: (item: T) => void;
}

const DEBOUNCE_MS = 250;

function PickerList<T extends PickerItem>({
  placeholder,
  search,
  onPick,
}: Omit<SearchPickerProps<T>, 'trigger'>) {
  const listId = useId();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<T[]>([]);
  /** The query that `items` belongs to. */
  const [listed, setListed] = useState('');
  const [active, setActive] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let current = true;

    async function run(): Promise<void> {
      try {
        const found = await search(query);
        if (!current) return;
        setItems(found);
        setListed(query);
        setMessage(
          found.length > 0 || !query.trim()
            ? null
            : 'Nothing found. Check the spelling.',
        );
      } catch {
        if (!current) return;
        setItems([]);
        setMessage('Search failed. Check your connection.');
      }

      setActive(0);
    }

    const timer = window.setTimeout(() => void run(), query ? DEBOUNCE_MS : 0);

    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [query, search]);

  async function pickActive(): Promise<void> {
    // Enter came before the list caught up with the typing.
    const item =
      listed === query ? items.at(active) : (await search(query)).at(0);
    if (item) onPick(item);
  }

  return (
    <>
      <Input
        role="combobox"
        aria-expanded
        aria-controls={listId}
        aria-activedescendant={
          items.length > 0 ? `${listId}-${active}` : undefined
        }
        aria-label={placeholder}
        placeholder={placeholder}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];

          if (step && items.length > 0) {
            event.preventDefault();
            const next = (active + step + items.length) % items.length;
            setActive(next);
            document
              .getElementById(`${listId}-${next}`)
              ?.scrollIntoView({ block: 'nearest' });
          } else if (event.key === 'Enter') {
            event.preventDefault();
            // The list itself says when a search fails.
            pickActive().catch(() => undefined);
          }
        }}
      />
      <div id={listId} role="listbox" className="max-h-56 overflow-y-auto">
        {items.map((item, index) => (
          <button
            key={item.key}
            type="button"
            tabIndex={-1}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            className={cn(
              'flex w-full items-baseline justify-between gap-3 rounded-sm px-2 py-1.5 text-[13px]',
              index === active && 'bg-accent',
            )}
            onPointerMove={() => setActive(index)}
            onClick={() => onPick(item)}
          >
            <span className="shrink-0">{item.label}</span>
            <span className="truncate text-[12px] text-muted-foreground">
              {item.detail}
            </span>
          </button>
        ))}
        {message ? (
          <p className="px-2 py-1.5 text-[12px] text-muted-foreground">
            {message}
          </p>
        ) : null}
      </div>
    </>
  );
}

/** A button that opens a searchable list. */
export function SearchPicker<T extends PickerItem>({
  trigger,
  onPick,
  ...list
}: SearchPickerProps<T>) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent className="flex w-72 flex-col gap-1.5 p-1.5">
        <PickerList
          {...list}
          onPick={(item) => {
            onPick(item);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
