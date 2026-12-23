import type { ReactNode } from 'react';

import { Settings, X } from 'lucide-react';

import type { WidgetMeta } from '@/core/widgetCatalog';

import { Button } from '@/components/ui/button';
import { openSettings } from '@/core/actions';
import { patchWidget } from '@/core/settingsStore';
import { useWidgetPosition } from '@/hooks/use-widget-position';
import { cn } from '@/lib/utils';

import { WIDGET_ICONS } from './widget-icons';

export function WidgetShell({
  widget,
  children,
}: {
  widget: WidgetMeta;
  children: ReactNode;
}) {
  const locked = useWidgetPosition(widget.id);
  const Icon = WIDGET_ICONS[widget.id];
  const untitled = widget.id === 'clock';

  return (
    <div className="group/widget relative flex size-full flex-col overflow-hidden window-surface">
      <header
        className={cn(
          'flex h-10 shrink-0 items-center gap-2 ps-4 pe-2',
          untitled && 'absolute inset-x-0 top-0 z-10',
        )}
        data-tauri-drag-region={locked ? undefined : true}
      >
        <h1
          className={cn(
            'pointer-events-none flex min-w-0 flex-1 items-center gap-2 text-[13px] font-semibold',
            untitled && 'opacity-0',
          )}
        >
          <Icon className="size-3.5 text-muted-foreground" aria-hidden />
          <span className="truncate">{widget.title}</span>
        </h1>
        <div className="flex opacity-0 transition-opacity group-focus-within/widget:opacity-100 group-hover/widget:opacity-100">
          <Button
            variant="ghost"
            size="icon"
            title={`${widget.title} settings`}
            aria-label={`${widget.title} settings`}
            onClick={() => openSettings(widget.id)}
          >
            <Settings />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="Hide widget"
            aria-label="Hide widget"
            onClick={() => void patchWidget(widget.id, { visible: false })}
          >
            <X />
          </Button>
        </div>
      </header>
      <main className="min-h-0 flex-1">{children}</main>
    </div>
  );
}
