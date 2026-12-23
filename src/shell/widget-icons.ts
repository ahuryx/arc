import type { LucideIcon } from 'lucide-react';

import {
  CalendarDays,
  Clock,
  CloudSun,
  Cpu,
  Globe,
  ListTodo,
  NotebookPen,
  Timer,
  TrendingUp,
} from 'lucide-react';

import type { WidgetId } from '@/core/types';

export const WIDGET_ICONS: Record<WidgetId, LucideIcon> = {
  clock: Clock,
  calendar: CalendarDays,
  prices: TrendingUp,
  worldClock: Globe,
  weather: CloudSun,
  tasks: ListTodo,
  notes: NotebookPen,
  pomodoro: Timer,
  system: Cpu,
};
