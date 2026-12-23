import { Pause, Play, RotateCcw } from 'lucide-react';

import type { PomodoroPhase, PomodoroRun } from '@/core/types';

import { Ring } from '@/components/ring';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  choosePhase,
  pauseRun,
  PHASE_NAMES,
  phaseLength,
  startRun,
  timeLeft,
} from '@/core/pomodoro';
import { patchData } from '@/core/settingsStore';
import { useNow, useSettings } from '@/hooks/use-stores';

const PHASES = ['work', 'short', 'long'] as const;

function formatCountdown(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

function save(run: PomodoroRun): void {
  void patchData({ pomodoro: { run } });
}

/** Shows and controls the timer. The controller window ends the phases. */
export function PomodoroWidget() {
  const { run, ...durations } = useSettings().data.pomodoro;
  const now = useNow('second');
  const left = timeLeft(run, durations, now.getTime());
  const running = run.endsAt != null;

  return (
    <div className="flex h-full flex-col items-center justify-between px-4 pb-4">
      <ToggleGroup
        type="single"
        size="sm"
        className="w-full"
        aria-label="Phase"
        value={run.phase}
        onValueChange={(phase) => {
          if (phase) save(choosePhase(run, phase as PomodoroPhase));
        }}
      >
        {PHASES.map((phase) => (
          <ToggleGroupItem key={phase} value={phase} className="flex-1">
            {PHASE_NAMES[phase]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <Ring
        value={left / phaseLength(run.phase, durations)}
        size={156}
        stroke={6}
        className={run.phase === 'work' ? undefined : 'text-up'}
      >
        <p
          role="timer"
          className="text-[38px] leading-none font-semibold tracking-[-0.04em] numerals"
        >
          {formatCountdown(left)}
        </p>
        <p className="mt-1.5 text-[12px] text-muted-foreground">
          {run.completed === 1
            ? '1 round done'
            : `${run.completed} rounds done`}
        </p>
      </Ring>

      <div className="flex w-full gap-2">
        <Button
          className="flex-1"
          onClick={() =>
            save(
              running
                ? pauseRun(run, durations, Date.now())
                : startRun(run, durations, Date.now()),
            )
          }
        >
          {running ? <Pause /> : <Play />}
          {running ? 'Pause' : 'Start'}
        </Button>
        <Button
          variant="outline"
          onClick={() => save({ ...choosePhase(run, 'work'), completed: 0 })}
        >
          <RotateCcw />
          Reset
        </Button>
      </div>
    </div>
  );
}
