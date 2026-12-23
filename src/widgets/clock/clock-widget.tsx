import { useNow, useSettings } from '@/hooks/use-stores';
import { formatDate, timeParts, timeZoneLabel } from '@/lib/dates';

export function ClockWidget() {
  const { clock, calendar } = useSettings().data;
  const { timeFormat, timeZone } = clock;
  const now = useNow('second');
  const { time, seconds, period } = timeParts(now, timeFormat, timeZone);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-2.5">
      <time
        dateTime={now.toISOString()}
        className="flex items-end leading-none numerals"
      >
        <span className="bg-linear-to-b from-foreground to-foreground/70 bg-clip-text pe-1 text-[70px] leading-[0.95] font-semibold tracking-[-0.055em] text-transparent">
          {time}
        </span>
        <span className="flex flex-col gap-1 pb-2 text-[15px] font-medium">
          <span className="text-muted-foreground">{period}</span>
          <span className="text-brand">{seconds}</span>
        </span>
      </time>
      <p className="text-[13px] font-medium text-muted-foreground">
        <bdi>{formatDate(now, calendar.mode, timeZone)}</bdi>
        {timeZone ? `, ${timeZoneLabel(timeZone)}` : null}
      </p>
    </div>
  );
}
