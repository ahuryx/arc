import type { PomodoroDurations, PomodoroPhase, PomodoroRun } from './types';

const MINUTE = 60_000;
const ROUNDS_BEFORE_LONG_BREAK = 4;

export const PHASE_NAMES: Record<PomodoroPhase, string> = {
  work: 'Focus',
  short: 'Short break',
  long: 'Long break',
};

export function phaseLength(
  phase: PomodoroPhase,
  durations: PomodoroDurations,
): number {
  return durations[phase] * MINUTE;
}

/** Milliseconds left, from the wall clock so that sleep does not matter. */
export function timeLeft(
  run: PomodoroRun,
  durations: PomodoroDurations,
  now: number,
): number {
  const full = phaseLength(run.phase, durations);
  if (run.endsAt == null) return Math.min(run.remaining ?? full, full);
  return Math.min(full, Math.max(0, run.endsAt - now));
}

export function startRun(
  run: PomodoroRun,
  durations: PomodoroDurations,
  now: number,
): PomodoroRun {
  return {
    ...run,
    endsAt: now + timeLeft(run, durations, now),
    remaining: null,
  };
}

export function pauseRun(
  run: PomodoroRun,
  durations: PomodoroDurations,
  now: number,
): PomodoroRun {
  return { ...run, endsAt: null, remaining: timeLeft(run, durations, now) };
}

export function choosePhase(
  run: PomodoroRun,
  phase: PomodoroPhase,
): PomodoroRun {
  return { ...run, phase, endsAt: null, remaining: null };
}

/** The phase after a finished one, already running. */
export function nextRun(
  run: PomodoroRun,
  durations: PomodoroDurations,
  now: number,
): PomodoroRun {
  const completed = run.completed + (run.phase === 'work' ? 1 : 0);
  const pause = completed % ROUNDS_BEFORE_LONG_BREAK === 0 ? 'long' : 'short';
  const phase = run.phase === 'work' ? pause : 'work';
  return {
    phase,
    completed,
    endsAt: now + phaseLength(phase, durations),
    remaining: null,
  };
}
