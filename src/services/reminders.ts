import * as Notifications from 'expo-notifications';

import type { RoutineTask } from '../types/models';
import { parseDateKey, parseTimeString, repeatOf } from '../utils/routineSchedule';

/** What to store on the task after scheduling. Empty when nothing was scheduled. */
export type ReminderResult = { notificationIds?: string[]; reminderAt?: string };

const content = (title: string) => ({ title: '📋 Task Reminder', body: title, sound: true });

/**
 * Reminds at the task's time: once for a one-off task (only if that time is
 * still ahead), or on every repeat. Repeating reminders begin at their next
 * matching time, even if that falls before the task's first day.
 */
export async function scheduleTaskReminders(
  task: Pick<RoutineTask, 'title' | 'date' | 'time' | 'repeat' | 'recurringDaily'>,
): Promise<ReminderResult> {
  const time = parseTimeString(task.time);
  if (!time) return {};
  const { hours: hour, minutes: minute } = time;
  const start = parseDateKey(task.date);
  const rule = repeatOf(task);
  const T = Notifications.SchedulableTriggerInputTypes;

  if (!rule) {
    const when = new Date(start.getFullYear(), start.getMonth(), start.getDate(), hour, minute);
    if (when.getTime() <= Date.now()) return {};
    const id = await schedule(task.title, { type: T.DATE, date: when });
    return id ? { notificationIds: [id], reminderAt: when.toISOString() } : {};
  }

  const triggers: Notifications.NotificationTriggerInput[] =
    rule === 'daily'
      ? [{ type: T.DAILY, hour, minute }]
      : rule === 'weekdays'
        ? // Expo numbers weekdays 1 (Sunday) to 7 (Saturday): Monday–Friday is 2–6.
          [2, 3, 4, 5, 6].map((weekday) => ({ type: T.WEEKLY, weekday, hour, minute }))
        : rule === 'weekly'
          ? [{ type: T.WEEKLY, weekday: start.getDay() + 1, hour, minute }]
          : [{ type: T.MONTHLY, day: start.getDate(), hour, minute }];

  const ids: string[] = [];
  for (const trigger of triggers) {
    const id = await schedule(task.title, trigger);
    if (!id) {
      // All or nothing: don't leave half a weekday schedule behind.
      await cancelReminders(ids);
      return {};
    }
    ids.push(id);
  }
  return { notificationIds: ids };
}

/** A one-time nudge N minutes from now (for tasks without a time). */
export async function scheduleReminderIn(title: string, minutes: number): Promise<ReminderResult> {
  const seconds = Math.round(minutes * 60);
  const id = await schedule(title, { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds });
  return id ? { notificationIds: [id], reminderAt: new Date(Date.now() + seconds * 1000).toISOString() } : {};
}

/**
 * "Rest is over" alert for the Gym rest timer, shown if the phone is in a pocket when the rest
 * ends. Returns the id to cancel it (when the user skips or comes back), or null.
 */
export async function scheduleRestTimerAlert(seconds: number, exerciseName: string): Promise<string | null> {
  if (seconds < 1) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title: '⏱️ Rest is over', body: `Time for your next set of ${exerciseName}.`, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.round(seconds) },
    });
  } catch {
    // Notification permission may not be granted.
    return null;
  }
}

export async function cancelReminders(ids?: string[]) {
  for (const id of ids ?? []) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // Already delivered or cancelled.
    }
  }
}

async function schedule(title: string, trigger: Notifications.NotificationTriggerInput) {
  try {
    return await Notifications.scheduleNotificationAsync({ content: content(title), trigger });
  } catch {
    // Notification permission may not be granted.
    return null;
  }
}
