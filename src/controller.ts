import { listen } from '@tauri-apps/api/event';
import { disable, enable } from '@tauri-apps/plugin-autostart';
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';
import { exit } from '@tauri-apps/plugin-process';

import type { PomodoroPhase } from './core/types';

import {
  ARRANGE_EVENT,
  CONTROLLER_LABEL,
  OPEN_NOTES_EVENT,
  OPEN_SETTINGS_EVENT,
  QUIT_EVENT,
} from './core/constants';
import { importedNotes, notesDoc } from './core/notesStore';
import { choosePhase, nextRun } from './core/pomodoro';
import { patchData, patchWorkspace, settingsDoc } from './core/settingsStore';
import { initTray } from './core/trayController';
import {
  openNotesWindow,
  openSettingsWindow,
  syncWindows,
  watchMonitors,
} from './core/widgetManager';

/** The hidden window that owns the tray, all other windows and the timer. */

function logError(context: string) {
  return (error: unknown) => console.error(`[controller] ${context}`, error);
}

let autostart: boolean | null = null;

async function syncAutostart(): Promise<void> {
  const wanted = settingsDoc.get().workspace.startWithWindows;
  // A development build must not register itself.
  if (wanted === autostart || import.meta.env.DEV) return;
  const before = autostart;
  autostart = wanted;

  try {
    await (wanted ? enable() : disable());
  } catch (error) {
    logError('autostart')(error);
    if (before == null) return;
    autostart = before;
    await patchWorkspace({ startWithWindows: before });
  }
}

const PHASE_DONE: Record<PomodoroPhase, string> = {
  work: 'Focus round finished. Time for a break.',
  short: 'Break over. Back to focus.',
  long: 'Long break over. Back to focus.',
};

/** Two soft notes, so the end of a phase is heard without a sound file. */
function chime(): void {
  const audio = new AudioContext();

  for (const [index, frequency] of [660, 880].entries()) {
    const start = audio.currentTime + index * 0.22;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.25, start + 0.03);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 1);
  }

  window.setTimeout(() => void audio.close(), 2000);
}

async function notify(body: string): Promise<void> {
  const allowed =
    (await isPermissionGranted()) || (await requestPermission()) === 'granted';
  if (allowed) sendNotification({ title: 'Pomodoro', body });
}

let pomodoroTimer: number | undefined;

function watchPomodoro(): void {
  window.clearTimeout(pomodoroTimer);
  const { run, ...durations } = settingsDoc.get().data.pomodoro;
  if (run.endsAt == null) return;
  const left = run.endsAt - Date.now();

  if (left <= 0) {
    chime();
    notify(PHASE_DONE[run.phase]).catch(logError('notification'));
    void patchData({
      pomodoro: { run: nextRun(run, durations, Date.now()) },
    });
    return;
  }

  // Wake up now and then: a timer does not count the time asleep.
  pomodoroTimer = window.setTimeout(watchPomodoro, Math.min(left, 5000));
}

async function loadState(): Promise<void> {
  await Promise.all([settingsDoc.load(), notesDoc.load()]);

  if (notesDoc.raw() == null) {
    const notes = importedNotes(settingsDoc.raw());
    if (notes) await notesDoc.patch(notes);
  }

  const { workspace, data } = settingsDoc.get();
  autostart = workspace.initialized ? workspace.startWithWindows : null;

  if (!workspace.initialized) {
    await patchWorkspace({ ...workspace, initialized: true });
  }

  const { run } = data.pomodoro;

  // The phase ended while Arc was closed: do not announce it now.
  if (run.endsAt != null && run.endsAt < Date.now()) {
    await patchData({ pomodoro: { run: choosePhase(run, run.phase) } });
  }
}

async function boot(): Promise<void> {
  await loadState();

  function onChange(): void {
    void syncWindows();
    void syncAutostart();
    watchPomodoro();
  }

  settingsDoc.subscribe(onChange);
  onChange();
  watchMonitors();

  function quit(): void {
    void exit(0);
  }

  // Without a target it would also hear what it sends to other windows.
  const mine = { target: CONTROLLER_LABEL };

  await Promise.all([
    initTray(quit).catch(logError('tray')),
    listen<{ tab?: string } | null>(
      OPEN_SETTINGS_EVENT,
      (event) => {
        openSettingsWindow(event.payload?.tab).catch(logError('settings'));
      },
      mine,
    ),
    listen<{ note?: string } | null>(
      OPEN_NOTES_EVENT,
      (event) => {
        openNotesWindow(event.payload?.note).catch(logError('notes'));
      },
      mine,
    ),
    listen(ARRANGE_EVENT, () => void syncWindows({ arrange: true }), mine),
    listen(QUIT_EVENT, quit, mine),
  ]);
}

void boot().catch(logError('boot'));
