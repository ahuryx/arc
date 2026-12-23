import type { ReactNode } from 'react';

import type { WidgetId } from '@/core/types';

import { Button } from '@/components/ui/button';
import { openSettings } from '@/core/actions';

/** An empty widget with the way to fill it. */
export function EmptyState({
  children,
  settings,
  action,
}: {
  children: ReactNode;
  settings: WidgetId;
  action: string;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 pb-4 text-center">
      <p className="text-[13px] text-muted-foreground">{children}</p>
      <Button size="sm" onClick={() => openSettings(settings)}>
        {action}
      </Button>
    </div>
  );
}
