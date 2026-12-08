import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors } from '../../constants/theme';
import type { RoutinePeriod } from '../../types/models';
import { toLocalDateKey } from '../../utils/date';
import { periodForTime } from '../../utils/routineSchedule';

// Times, repeats and done state live in utils/routineSchedule (no UI dependencies).
export * from '../../utils/routineSchedule';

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
  return periodForTime(new Date().getHours());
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
