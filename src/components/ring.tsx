import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** A ring that fills clockwise from the top, with its content in the middle. */
export function Ring({
  value,
  size,
  stroke,
  className,
  children,
}: {
  /** Filled part, 0–1. */
  value: number;
  size: number;
  stroke: number;
  className?: string;
  children?: ReactNode;
}) {
  const filled = Math.max(0, Math.min(1, value));
  const circle = {
    cx: size / 2,
    cy: size / 2,
    r: (size - stroke) / 2,
    fill: 'none',
    strokeWidth: stroke,
    pathLength: 1,
  } as const;

  return (
    <div
      className={cn('relative shrink-0 text-brand', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle {...circle} className="stroke-foreground/10" />
        {filled > 0 ? (
          <circle
            {...circle}
            stroke="currentColor"
            strokeLinecap="round"
            // No transition: it repaints all day in the System widget.
            strokeDasharray={`${filled} 2`}
          />
        ) : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-foreground">
        {children}
      </div>
    </div>
  );
}
