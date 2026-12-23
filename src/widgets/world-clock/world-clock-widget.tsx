import { Moon, Sun } from 'lucide-react';

import { EmptyState } from '@/components/empty-state';
import { useNow, useSettings } from '@/hooks/use-stores';
import { isDaytime, timeParts, zoneDifference } from '@/lib/dates';
import { cn } from '@/lib/utils';

const DAY_NAMES: Partial<Record<number, string>> = {
  [-1]: 'Yesterday',
  1: 'Tomorrow',
};

function describeDifference(now: Date, timeZone: string): string {
  const { hours, days } = zoneDifference(now, timeZone);
  const whole = Math.trunc(Math.abs(hours));
  const minutes = (Math.abs(hours) % 1) * 60;
  const amount = [whole ? `${whole} h` : '', minutes ? `${minutes} min` : '']
    .filter(Boolean)
    .join(' ');
  const shift = amount
    ? `${amount} ${hours > 0 ? 'ahead' : 'behind'}`
    : 'Same time as here';
  return [DAY_NAMES[days], shift].filter(Boolean).join(', ');
}

export function WorldClockWidget() {
  const { clock, worldClock } = useSettings().data;
  const now = useNow('minute');

  if (worldClock.cities.length === 0) {
    return (
      <EmptyState settings="worldClock" action="Add cities">
        Follow the time in other cities.
      </EmptyState>
    );
  }

  return (
    <ul className="h-full overflow-y-auto px-4">
      {worldClock.cities.map(({ name, timeZone }) => {
        const { time, period } = timeParts(now, clock.timeFormat, timeZone);
        const day = isDaytime(now, timeZone);
        const Icon = day ? Sun : Moon;
        return (
          <li
            key={`${name}/${timeZone}`}
            className="flex h-[52px] items-center gap-3"
          >
            <span
              className={cn(
                'grid size-8 shrink-0 place-items-center rounded-full',
                day ? 'bg-sun/15 text-sun' : 'bg-accent text-moon',
              )}
            >
              <Icon
                className="size-4"
                aria-label={day ? 'Day' : 'Night'}
                role="img"
              />
            </span>
            <div className="min-w-0 flex-1 leading-snug">
              <p className="truncate text-[13px] font-medium">{name}</p>
              <p className="truncate text-[12px] text-muted-foreground">
                {describeDifference(now, timeZone)}
              </p>
            </div>
            <p className="text-[22px] font-semibold tracking-tight numerals">
              {time}
              {period ? (
                <span className="ps-1 text-[12px] font-medium tracking-normal text-muted-foreground">
                  {period}
                </span>
              ) : null}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
