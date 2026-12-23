import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { useNow, useSettings } from '@/hooks/use-stores';
import {
  formatDate,
  formatDay,
  formatMonth,
  isSameDay,
  monthGrid,
  startOfMonth,
  stepMonth,
  weekdayLabels,
  weekInfo,
} from '@/lib/dates';
import { cn } from '@/lib/utils';

export function CalendarWidget() {
  const { mode } = useSettings().data.calendar;
  const today = useNow('minute');
  /** Null follows the current month, also past midnight. */
  const [chosen, setChosen] = useState<Date | null>(null);
  const month = startOfMonth(chosen ?? today, mode);
  const { firstDay, weekend } = weekInfo(mode);
  const direction = mode === 'gregorian' ? 'ltr' : 'rtl';

  return (
    <div className="flex h-full flex-col px-4 pb-3">
      <div className="flex items-center gap-1 pb-1" dir={direction}>
        <h2 className="flex-1 truncate text-[16px] font-semibold tracking-tight">
          {formatMonth(month, mode)}
        </h2>
        {chosen ? (
          <Button variant="ghost" size="sm" onClick={() => setChosen(null)}>
            Today
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous month"
          onClick={() => setChosen(stepMonth(month, -1, mode))}
        >
          <ChevronLeft className="rtl:-scale-x-100" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next month"
          onClick={() => setChosen(stepMonth(month, 1, mode))}
        >
          <ChevronRight className="rtl:-scale-x-100" />
        </Button>
      </div>
      <div
        className="grid flex-1 auto-rows-fr grid-cols-7 text-center text-[13px]"
        dir={direction}
      >
        {weekdayLabels(mode, firstDay).map(({ short, long }) => (
          <abbr
            key={long}
            title={long}
            className="self-center text-[11.5px] text-muted-foreground no-underline"
          >
            {short}
          </abbr>
        ))}
        {monthGrid(month, mode, firstDay).map((date, index) => {
          if (!date) return <span key={`empty-${index}`} />;
          const isToday = isSameDay(date, today);
          return (
            <span
              key={date.toDateString()}
              title={formatDate(date, 'gregorian', null)}
              aria-current={isToday ? 'date' : undefined}
              className={cn(
                'grid size-7 place-items-center place-self-center rounded-full numerals',
                weekend.includes(date.getDay()) && 'text-muted-foreground',
                isToday && 'bg-brand font-semibold text-on-brand',
              )}
            >
              {formatDay(date, mode)}
            </span>
          );
        })}
      </div>
    </div>
  );
}
