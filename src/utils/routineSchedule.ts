import type { RepeatRule, RoutinePeriod, RoutineTask } from '../types/models';

/**
 * Pure scheduling helpers for routine tasks: times, repeats and done state.
 * Shared by the Routine screen, the routine store, reminders and the chat agent.
 */

// ─── Times ────────────────────────────────────────────────────────────────────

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

/** "2026-12-08" -> local midnight of that day. */
export function parseDateKey(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// ─── Repeats ──────────────────────────────────────────────────────────────────

export const REPEAT_OPTIONS: { id: RepeatRule | 'none'; label: string }[] = [
  { id: 'none', label: 'Never' },
  { id: 'daily', label: 'Every day' },
  { id: 'weekdays', label: 'Weekdays' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
];

/** The task's repeat rule (older tasks used `recurringDaily` for "every day"). */
export function repeatOf(task: Pick<RoutineTask, 'repeat' | 'recurringDaily'>): RepeatRule | undefined {
  return task.repeat ?? (task.recurringDaily ? 'daily' : undefined);
}

/** Whether the task appears on a day (YYYY-MM-DD). Repeats start on the task's own date. */
export function occursOn(task: RoutineTask, dateKey: string) {
  const rule = repeatOf(task);
  if (!rule) return task.date === dateKey;
  if (dateKey < task.date) return false;
  const day = parseDateKey(dateKey);
  const start = parseDateKey(task.date);
  switch (rule) {
    case 'daily':
      return true;
    case 'weekdays':
      return day.getDay() >= 1 && day.getDay() <= 5;
    case 'weekly':
      return day.getDay() === start.getDay();
    case 'monthly':
      return day.getDate() === start.getDate();
  }
}

/** Done state on a day: repeating tasks are ticked off per day. */
export function isDoneOn(task: RoutineTask, dateKey: string) {
  return repeatOf(task) ? (task.completedDates ?? []).includes(dateKey) : task.completed;
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function ordinal(n: number) {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

/** "Every day", "Weekdays", "Every Monday", "Monthly on the 15th", or '' for one-off tasks. */
export function describeRepeat(task: Pick<RoutineTask, 'repeat' | 'recurringDaily' | 'date'>) {
  const start = parseDateKey(task.date);
  switch (repeatOf(task)) {
    case 'daily':
      return 'Every day';
    case 'weekdays':
      return 'Weekdays';
    case 'weekly':
      return `Every ${WEEKDAY_NAMES[start.getDay()]}`;
    case 'monthly':
      return `Monthly on the ${ordinal(start.getDate())}`;
    default:
      return '';
  }
}

/** True while the task has a reminder still to come. */
export function hasPendingReminder(task: RoutineTask, now = Date.now()) {
  if (!task.notificationIds?.length) return false;
  if (repeatOf(task)) return Boolean(task.remind);
  return Boolean(task.reminderAt && Date.parse(task.reminderAt) > now);
}

// ─── Ordering ─────────────────────────────────────────────────────────────────

const PERIOD_START_MINUTES: Record<RoutinePeriod, number> = {
  morning: 6 * 60,
  afternoon: 12 * 60,
  evening: 18 * 60,
};

/** Open tasks first, then by time of day; untimed tasks sit at the start of their period. */
export function compareTasks(a: RoutineTask, b: RoutineTask, dateKey: string) {
  const aDone = isDoneOn(a, dateKey);
  const bDone = isDoneOn(b, dateKey);
  if (aDone !== bDone) return aDone ? 1 : -1;
  return minuteOfDay(a) - minuteOfDay(b);
}

function minuteOfDay(task: RoutineTask) {
  const parsed = parseTimeString(task.time);
  return parsed ? parsed.hours * 60 + parsed.minutes : PERIOD_START_MINUTES[task.category];
}

/** The period a time of day falls in. */
export function periodForTime(hours: number): RoutinePeriod {
  if (hours < 12) return 'morning';
  if (hours < 17) return 'afternoon';
  return 'evening';
}
