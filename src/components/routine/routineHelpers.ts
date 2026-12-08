import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors } from '../../constants/theme';
import type { RoutinePeriod, RoutineTask } from '../../types/models';
import { toLocalDateKey } from '../../utils/date';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const PERIODS: { key: RoutinePeriod; label: string; icon: IconName; tint: string }[] = [
  { key: 'morning', label: 'Morning', icon: 'weather-sunny', tint: colors.warning },
  { key: 'afternoon', label: 'Afternoon', icon: 'weather-partly-cloudy', tint: colors.primary },
  { key: 'evening', label: 'Evening', icon: 'weather-night', tint: '#818CF8' },
];

export function getPeriod(key: RoutinePeriod) {
  return PERIODS.find((p) => p.key === key) ?? PERIODS[0];
}

/** The period of the day right now, used as the default for new tasks. */
export function currentPeriod(): RoutinePeriod {
  const hour = new Date().getHours();
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const toDateKey = (date: Date) => toLocalDateKey(date);

export function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** "Sat 18 October 2024" */
export function formatLongDate(date: Date) {
  return `${WEEKDAYS_SHORT[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatMonthYear(date: Date) {
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * Whole weeks (Sunday to Saturday) covering the month, including the
 * trailing days of the previous month and leading days of the next.
 */
export function buildCalendarWeeks(month: Date): Date[][] {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const lastDate = new Date(year, monthIndex + 1, 0);
  const totalDays = firstWeekday + lastDate.getDate() + (6 - lastDate.getDay());

  const weeks: Date[][] = [];
  for (let i = 0; i < totalDays; i += 1) {
    if (i % 7 === 0) weeks.push([]);
    weeks[weeks.length - 1].push(new Date(year, monthIndex, 1 - firstWeekday + i));
  }
  return weeks;
}

/** Parses "9:00 AM", "9:00am" or "14:30" into hours and minutes. */
export function parseTimeString(value: string): { hours: number; minutes: number } | null {
  const text = value.trim();

  const ampm = text.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampm) {
    let hours = parseInt(ampm[1], 10);
    const minutes = parseInt(ampm[2], 10);
    if (hours < 1 || hours > 12 || minutes > 59) return null;
    const period = ampm[3].toUpperCase();
    if (period === 'PM' && hours !== 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
    return { hours, minutes };
  }

  const h24 = text.match(/^(\d{1,2}):(\d{2})$/);
  if (h24) {
    const hours = parseInt(h24[1], 10);
    const minutes = parseInt(h24[2], 10);
    if (hours < 24 && minutes < 60) return { hours, minutes };
  }

  return null;
}

/** "7:05 AM" */
export function formatClockTime({ hours, minutes }: { hours: number; minutes: number }) {
  const suffix = hours >= 12 ? 'PM' : 'AM';
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

/** True while the task has a reminder that has not fired yet. */
export function hasPendingReminder(task: RoutineTask, now = Date.now()) {
  return Boolean(task.notificationId && task.reminderAt && Date.parse(task.reminderAt) > now);
}

const PERIOD_START_MINUTES: Record<RoutinePeriod, number> = {
  morning: 6 * 60,
  afternoon: 12 * 60,
  evening: 18 * 60,
};

/** Open tasks first, then by time of day; untimed tasks sit at the start of their period. */
export function compareTasks(a: RoutineTask, b: RoutineTask) {
  if (a.completed !== b.completed) return a.completed ? 1 : -1;
  return minuteOfDay(a) - minuteOfDay(b);
}

function minuteOfDay(task: RoutineTask) {
  const parsed = parseTimeString(task.time);
  return parsed ? parsed.hours * 60 + parsed.minutes : PERIOD_START_MINUTES[task.category];
}
