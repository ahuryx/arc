import type { ComponentType } from 'react';

import type { WidgetId } from './core/types';

import { WIDGET_CATALOG, widgetLabel } from './core/widgetCatalog';
import { WINDOW_LABEL } from './core/windowLabel';
import { useAppearance } from './hooks/use-appearance';
import { WidgetShell } from './shell/widget-shell';
import { CalendarWidget } from './widgets/calendar/calendar-widget';
import { ClockWidget } from './widgets/clock/clock-widget';
import { NotesWidget } from './widgets/notes/notes-widget';
import { PomodoroWidget } from './widgets/pomodoro/pomodoro-widget';
import { PricesWidget } from './widgets/prices/prices-widget';
import { SystemWidget } from './widgets/system/system-widget';
import { TasksWidget } from './widgets/tasks/tasks-widget';
import { WeatherWidget } from './widgets/weather/weather-widget';
import { WorldClockWidget } from './widgets/world-clock/world-clock-widget';

const COMPONENTS: Record<WidgetId, ComponentType> = {
  clock: ClockWidget,
  calendar: CalendarWidget,
  prices: PricesWidget,
  worldClock: WorldClockWidget,
  weather: WeatherWidget,
  tasks: TasksWidget,
  notes: NotesWidget,
  pomodoro: PomodoroWidget,
  system: SystemWidget,
};

const widget = WIDGET_CATALOG.find(
  ({ id }) => widgetLabel(id) === WINDOW_LABEL,
);

export default function App() {
  useAppearance();
  if (!widget)
    return <p className="p-4 text-sm">Unknown widget: {WINDOW_LABEL}</p>;
  const Widget = COMPONENTS[widget.id];

  return (
    <WidgetShell widget={widget}>
      <Widget />
    </WidgetShell>
  );
}
