import { useRoutineStore } from '../../store/useRoutineStore';
import { useUserStore } from '../../store/useUserStore';
import type { RepeatRule, RoutineTask } from '../../types/models';
import { toLocalDateKey } from '../../utils/date';
import {
  describeRepeat,
  formatClockTime,
  hasPendingReminder,
  isDoneOn,
  occursOn,
  parseDateKey,
  parseTimeString,
  periodForTime,
  repeatOf,
} from '../../utils/routineSchedule';
import {
  deleteSleepLog,
  getDailyMetrics,
  getMealLogsByDate,
  getMeditationHistory,
  getProteinHistory,
  getTotalSleepByDate,
  insertSleepLog,
  saveUserMemories,
  updateTodayMetrics,
} from '../offlineDatabase';
import { cancelReminders, scheduleTaskReminders } from '../reminders';
import { getStepTrackerState } from '../stepTracker';

/**
 * What the chat agent can do in the app. Every tool runs on the phone against
 * local data; only its short JSON result goes back to the AI model.
 */

export type AgentActionRecord = {
  /** What the chat shows, e.g. 'Added "Drink water" · Tomorrow, 4:00 PM'. */
  summary: string;
  /** Reverses exactly this change. */
  undo: () => Promise<void>;
};

export type ToolResult = {
  /** Sent back to the model as JSON. */
  output: unknown;
  /** Present when the tool changed something. */
  action?: AgentActionRecord;
};

export type AgentTool = {
  name: string;
  description: string;
  /** JSON Schema for the arguments. Keep descriptions short: they are sent on every request. */
  parameters: Record<string, unknown>;
  /** Whether the tool changes data (counted against the per-message limit). */
  changesData: boolean;
  run: (args: Record<string, unknown>) => Promise<ToolResult>;
};

/** A problem with the model's arguments; the message goes back so it can correct itself. */
export class ToolInputError extends Error {}

// ─── Argument checks ──────────────────────────────────────────────────────────

const today = () => toLocalDateKey();

function text(args: Record<string, unknown>, key: string, max: number, required = false) {
  const value = args[key];
  if (value === undefined || value === null || value === '') {
    if (required) throw new ToolInputError(`"${key}" is required.`);
    return undefined;
  }
  if (typeof value !== 'string') throw new ToolInputError(`"${key}" must be text.`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new ToolInputError(`"${key}" is required.`);
  if (trimmed.length > max) throw new ToolInputError(`"${key}" must be at most ${max} characters.`);
  return trimmed || undefined;
}

function number(args: Record<string, unknown>, key: string, min: number, max: number, required = false) {
  const value = args[key];
  if (value === undefined || value === null || value === '') {
    if (required) throw new ToolInputError(`"${key}" is required.`);
    return undefined;
  }
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new ToolInputError(`"${key}" must be a number.`);
  if (n < min || n > max) throw new ToolInputError(`"${key}" must be between ${min} and ${max}.`);
  return n;
}

function bool(args: Record<string, unknown>, key: string) {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'boolean') throw new ToolInputError(`"${key}" must be true or false.`);
  return value;
}

function choice<T extends string>(args: Record<string, unknown>, key: string, options: readonly T[]) {
  const value = args[key];
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || !options.includes(value as T)) {
    throw new ToolInputError(`"${key}" must be one of: ${options.join(', ')}.`);
  }
  return value as T;
}

/** YYYY-MM-DD that is a real day within a year of today. */
function date(args: Record<string, unknown>, key: string) {
  const value = text(args, key, 10);
  if (!value) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || toLocalDateKey(parseDateKey(value)) !== value) {
    throw new ToolInputError(`"${key}" must be a real date as YYYY-MM-DD.`);
  }
  const days = (parseDateKey(value).getTime() - parseDateKey(today()).getTime()) / 86_400_000;
  if (Math.abs(days) > 366) throw new ToolInputError(`"${key}" must be within a year of today.`);
  return value;
}

/** "16:00" (24-hour) or "4:00 PM". */
function time(args: Record<string, unknown>, key: string) {
  const value = text(args, key, 8);
  if (!value) return undefined;
  const parsed = parseTimeString(value);
  if (!parsed) throw new ToolInputError(`"${key}" must be a time as HH:MM (24-hour).`);
  return parsed;
}

// ─── Describing things back to the user ───────────────────────────────────────

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function dayLabel(dateKey: string) {
  const offset = Math.round((parseDateKey(dateKey).getTime() - parseDateKey(today()).getTime()) / 86_400_000);
  if (offset === 0) return 'Today';
  if (offset === 1) return 'Tomorrow';
  if (offset === -1) return 'Yesterday';
  const d = parseDateKey(dateKey);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "Tomorrow, 4:00 PM" or "Every Monday at 7:00 AM". */
export function describeWhen(task: Pick<RoutineTask, 'date' | 'time' | 'repeat' | 'recurringDaily'>) {
  const repeat = describeRepeat(task);
  if (repeat) return task.time ? `${repeat} at ${task.time}` : repeat;
  return task.time ? `${dayLabel(task.date)}, ${task.time}` : dayLabel(task.date);
}

function taskForModel(task: RoutineTask, dateKey: string) {
  return {
    id: task.id,
    title: task.title,
    time: task.time || null,
    done: isDoneOn(task, dateKey),
    repeat: describeRepeat(task) || null,
    reminder: hasPendingReminder(task),
  };
}

// ─── Finding a task ───────────────────────────────────────────────────────────

function findTask(reference: string, onDate: string): RoutineTask {
  const tasks = useRoutineStore.getState().tasks;
  const byId = tasks.find((t) => t.id === reference);
  if (byId) return byId;

  const sameDay = tasks.filter((t) => occursOn(t, onDate));
  const wanted = reference.toLowerCase();
  const exact = sameDay.filter((t) => t.title.toLowerCase() === wanted);
  const partial = sameDay.filter((t) => t.title.toLowerCase().includes(wanted) || wanted.includes(t.title.toLowerCase()));
  const matches = exact.length > 0 ? exact : partial;

  if (matches.length === 1) return matches[0];
  const listed = sameDay.map((t) => `"${t.title}" (${t.id})`).join(', ') || 'none';
  if (matches.length === 0) {
    throw new ToolInputError(`No task matching "${reference}" on ${onDate}. Tasks that day: ${listed}.`);
  }
  throw new ToolInputError(`More than one task matches "${reference}"; use its id. Tasks that day: ${listed}.`);
}

// ─── Tools ────────────────────────────────────────────────────────────────────

const REPEATS = ['none', 'daily', 'weekdays', 'weekly', 'monthly'] as const;

const getDay: AgentTool = {
  name: 'get_day',
  description: "Read a day's to-do list, meals, protein, sleep, steps and goals. Use it to answer questions or to find a task before changing it.",
  parameters: {
    type: 'object',
    properties: { date: { type: 'string', description: 'YYYY-MM-DD; default today' } },
  },
  changesData: false,
  run: async (args) => {
    const day = date(args, 'date') ?? today();
    const tasks = useRoutineStore
      .getState()
      .tasks.filter((t) => occursOn(t, day))
      .map((t) => taskForModel(t, day));
    const [meals, sleepHours, saved] = await Promise.all([
      getMealLogsByDate(day),
      getTotalSleepByDate(day),
      getDailyMetrics(day),
    ]);
    const tracker = getStepTrackerState();
    const live = day === today() && tracker.connected;
    const user = useUserStore.getState().user;

    return {
      output: {
        date: day,
        day: dayLabel(day),
        tasks,
        meals: meals.map((m) => ({ name: m.meal_name, protein_g: m.protein_grams })),
        protein_g: Math.round(meals.reduce((sum, m) => sum + m.protein_grams, 0) * 10) / 10,
        sleep_hours: sleepHours,
        steps: live ? tracker.steps : (saved?.steps ?? null),
        calories_burned: live ? tracker.calories : (saved?.calories_burnt ?? null),
        goals: {
          steps: user?.stepGoal || null,
          calories_burned: user?.calorieGoal || null,
          protein_g: user?.proteinGoal || null,
          sleep_hours: user?.sleepGoal || null,
        },
      },
    };
  },
};

const HISTORY_METRICS = ['steps', 'protein_g', 'sleep_hours', 'calories_burned', 'meditation_minutes'] as const;

const getHistory: AgentTool = {
  name: 'get_history',
  description: 'Read one metric per day for recent days, to answer questions like "how did I sleep this week?".',
  parameters: {
    type: 'object',
    properties: {
      metric: { type: 'string', enum: [...HISTORY_METRICS] },
      days: { type: 'integer', description: '2-31, default 7' },
    },
    required: ['metric'],
  },
  changesData: false,
  run: async (args) => {
    const metric = choice(args, 'metric', HISTORY_METRICS);
    if (!metric) throw new ToolInputError('"metric" is required.');
    const days = Math.round(number(args, 'days', 2, 31) ?? 7);
    const now = new Date();
    const keys = Array.from({ length: days }, (_, i) =>
      toLocalDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1 - i))),
    );

    let values: (number | null)[];
    if (metric === 'protein_g') {
      const history = await getProteinHistory(days);
      const byDate = new Map(history.map((h) => [h.date, Math.round(h.totalGrams * 10) / 10]));
      values = keys.map((k) => byDate.get(k) ?? 0);
    } else if (metric === 'sleep_hours') {
      values = await Promise.all(keys.map((k) => getTotalSleepByDate(k)));
    } else if (metric === 'meditation_minutes') {
      const logs = await getMeditationHistory(days);
      values = keys.map((k) => logs.filter((l) => l.date === k).reduce((sum, l) => sum + l.duration_minutes, 0));
    } else {
      const tracker = getStepTrackerState();
      values = await Promise.all(
        keys.map(async (k) => {
          if (k === today() && tracker.connected) return metric === 'steps' ? tracker.steps : tracker.calories;
          const saved = await getDailyMetrics(k);
          if (!saved) return null;
          return metric === 'steps' ? saved.steps : saved.calories_burnt;
        }),
      );
    }

    const known = values.filter((v): v is number => v !== null);
    return {
      output: {
        metric,
        days: keys.map((k, i) => ({ date: k, value: values[i] })),
        average: known.length ? Math.round((known.reduce((a, b) => a + b, 0) / known.length) * 10) / 10 : null,
      },
    };
  },
};

const WEEKDAY_IDS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

/** The first date on or after `fromKey` that falls on the weekday. */
function nextWeekday(fromKey: string, weekday: (typeof WEEKDAY_IDS)[number]) {
  const from = parseDateKey(fromKey);
  const offset = (WEEKDAY_IDS.indexOf(weekday) - from.getDay() + 7) % 7;
  return toLocalDateKey(new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset));
}

const REPEAT_HELP = "'weekdays' = Monday to Friday; 'weekly' = once a week on the given weekday; 'monthly' = same day each month as date";

const addTask: AgentTool = {
  name: 'add_task',
  description:
    'Add a NEW to-do or scheduled item, with an optional reminder and repeat. Only set time or reminder if the user gave a time or asked to be reminded. To move or change an existing task use update_task.',
  parameters: {
    type: 'object',
    properties: {
      title: { type: 'string' },
      date: { type: 'string', description: 'YYYY-MM-DD; default today' },
      time: { type: 'string', description: 'HH:MM 24-hour; only if the user said a time' },
      in_minutes: { type: 'integer', description: 'Instead of date/time, for "in 20 minutes"' },
      repeat: { type: 'string', enum: [...REPEATS], description: REPEAT_HELP },
      weekday: { type: 'string', enum: [...WEEKDAY_IDS], description: "Day for 'weekly', e.g. monday" },
      reminder: { type: 'boolean', description: 'Default: true when there is a time' },
      notes: { type: 'string' },
    },
    required: ['title'],
  },
  changesData: true,
  run: async (args) => {
    const title = text(args, 'title', 80, true)!;
    const notes = text(args, 'notes', 300);
    const inMinutes = number(args, 'in_minutes', 1, 7 * 24 * 60);
    let day = date(args, 'date') ?? today();
    let at = time(args, 'time');
    if (inMinutes !== undefined) {
      const when = new Date(Date.now() + Math.round(inMinutes) * 60_000);
      day = toLocalDateKey(when);
      at = { hours: when.getHours(), minutes: when.getMinutes() };
    }
    const rule = choice(args, 'repeat', REPEATS);
    const repeat: RepeatRule | undefined = rule && rule !== 'none' ? rule : undefined;
    const weekday = choice(args, 'weekday', WEEKDAY_IDS);
    // A weekly task repeats on its first day's weekday, so start on the next such day.
    if (weekday) day = nextWeekday(day, weekday);

    // "Move my study session to 9" must not leave two study sessions.
    const duplicate = useRoutineStore
      .getState()
      .tasks.find((t) => occursOn(t, day) && t.title.trim().toLowerCase() === title.toLowerCase());
    if (duplicate) {
      throw new ToolInputError(
        `"${duplicate.title}" is already on ${day} (id ${duplicate.id}). To move or change it, call update_task; to add another, use a different title.`,
      );
    }
    const remind = bool(args, 'reminder') ?? Boolean(at);
    if (remind && !at) throw new ToolInputError('A reminder needs a "time" or "in_minutes".');

    const task: RoutineTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      notes,
      category: periodForTime(at ? at.hours : new Date().getHours()),
      time: at ? formatClockTime(at) : '',
      completed: false,
      recurringDaily: false,
      date: day,
      repeat,
      remind,
    };
    const reminder = remind ? await scheduleTaskReminders(task) : {};
    useRoutineStore.getState().addTask({ ...task, ...reminder });

    const reminderSet = Boolean(reminder.notificationIds?.length);
    const note =
      remind && !reminderSet
        ? !repeat && at && parseDateKey(day).setHours(at.hours, at.minutes) <= Date.now()
          ? 'That time has already passed, so no reminder was set.'
          : 'Notifications are off on this phone, so no reminder was set.'
        : undefined;

    return {
      output: { added: taskForModel({ ...task, ...reminder }, day), date: day, note },
      action: {
        summary: `Added "${title}" · ${describeWhen(task)}${reminderSet ? ' · reminder on' : ''}`,
        undo: async () => {
          await cancelReminders(reminder.notificationIds);
          useRoutineStore.getState().deleteTask(task.id);
        },
      },
    };
  },
};

const updateTask: AgentTool = {
  name: 'update_task',
  description: 'Change, reschedule or tick off an existing task. Find it by id or title.',
  parameters: {
    type: 'object',
    properties: {
      task: { type: 'string', description: 'Task id from get_day, or its title' },
      on_date: { type: 'string', description: 'YYYY-MM-DD the task appears on; default today' },
      done: { type: 'boolean' },
      title: { type: 'string', description: 'New title' },
      date: { type: 'string', description: 'New YYYY-MM-DD' },
      time: { type: 'string', description: 'New HH:MM 24-hour' },
      repeat: { type: 'string', enum: [...REPEATS], description: REPEAT_HELP },
      weekday: { type: 'string', enum: [...WEEKDAY_IDS], description: "New day for 'weekly'" },
      reminder: { type: 'boolean' },
      notes: { type: 'string' },
    },
    required: ['task'],
  },
  changesData: true,
  run: async (args) => {
    const onDate = date(args, 'on_date') ?? today();
    const before = findTask(text(args, 'task', 120, true)!, onDate);
    const done = bool(args, 'done');
    const newTitle = text(args, 'title', 80);
    const newDate = date(args, 'date');
    const newTime = time(args, 'time');
    const rule = choice(args, 'repeat', REPEATS);
    const weekday = choice(args, 'weekday', WEEKDAY_IDS);
    const remindArg = bool(args, 'reminder');
    const notes = text(args, 'notes', 300);

    const next: RoutineTask = { ...before };
    const changes: string[] = [];
    if (newTitle) {
      next.title = newTitle;
      changes.push(`renamed to "${newTitle}"`);
    }
    if (notes !== undefined) next.notes = notes;
    if (newDate) next.date = newDate;
    if (weekday) next.date = nextWeekday(newDate ?? today(), weekday);
    if (newTime) {
      next.time = formatClockTime(newTime);
      next.category = periodForTime(newTime.hours);
    }
    if (rule) {
      next.repeat = rule === 'none' ? undefined : rule;
      next.recurringDaily = false;
    }
    if (newDate || newTime || rule || weekday) changes.push(`now ${describeWhen(next)}`);
    if (remindArg !== undefined) next.remind = remindArg;

    if (done !== undefined) {
      if (repeatOf(next)) {
        const dates = new Set(next.completedDates ?? []);
        if (done) dates.add(onDate);
        else dates.delete(onDate);
        next.completedDates = [...dates];
      } else {
        next.completed = done;
      }
      changes.push(done ? 'marked done' : 'marked not done');
    }
    if (changes.length === 0 && remindArg === undefined && notes === undefined) {
      throw new ToolInputError('Nothing to change: give done, title, date, time, repeat, reminder or notes.');
    }
    if (next.remind && !next.time) throw new ToolInputError('A reminder needs the task to have a time.');

    // Reschedule only if something the reminder depends on changed.
    const reschedule =
      next.time !== before.time ||
      next.date !== before.date ||
      repeatOf(next) !== repeatOf(before) ||
      Boolean(next.remind) !== Boolean(before.remind) ||
      next.title !== before.title;
    if (reschedule) {
      await cancelReminders(before.notificationIds);
      next.notificationIds = undefined;
      next.reminderAt = undefined;
      if (next.remind) Object.assign(next, await scheduleTaskReminders(next));
    }
    if (remindArg !== undefined) changes.push(next.notificationIds?.length ? 'reminder on' : 'reminder off');
    // The store merges patches. Explicitly clear newly introduced fields on
    // undo and leave unrelated edits made since this action intact.
    const undoPatch: Partial<RoutineTask> = Object.fromEntries(
      (Object.keys(next) as (keyof RoutineTask)[])
        .filter((key) => next[key] !== before[key])
        .map((key) => [key, before[key]]),
    );
    useRoutineStore.getState().updateTask(before.id, next);

    return {
      output: { updated: taskForModel(next, onDate) },
      action: {
        summary: `"${before.title}" ${changes.join(', ') || 'updated'}`,
        undo: async () => {
          if (!reschedule) {
            useRoutineStore.getState().updateTask(before.id, undoPatch);
            return;
          }
          // The old reminders were cancelled; put them back as they were.
          await cancelReminders(next.notificationIds);
          const restored: Partial<RoutineTask> = { ...undoPatch, notificationIds: undefined, reminderAt: undefined };
          if (before.notificationIds?.length && before.remind) Object.assign(restored, await scheduleTaskReminders(before));
          useRoutineStore.getState().updateTask(before.id, restored);
        },
      },
    };
  },
};

const logSleep: AgentTool = {
  name: 'log_sleep',
  description: 'Log hours slept. Last night counts for today.',
  parameters: {
    type: 'object',
    properties: {
      hours: { type: 'number', description: '0.5-16' },
      date: { type: 'string', description: 'YYYY-MM-DD; default today' },
    },
    required: ['hours'],
  },
  changesData: true,
  run: async (args) => {
    const hours = Math.round(number(args, 'hours', 0.5, 16, true)! * 10) / 10;
    const day = date(args, 'date') ?? today();
    const id = await insertSleepLog(hours, day);
    await updateTodayMetrics({ date: day, sleep_hours: await getTotalSleepByDate(day) });
    return {
      output: { logged_hours: hours, date: day, total_hours_that_day: await getTotalSleepByDate(day) },
      action: {
        summary: `Logged ${hours} h of sleep${day === today() ? '' : ` for ${dayLabel(day)}`}`,
        undo: async () => {
          await deleteSleepLog(id);
          await updateTodayMetrics({ date: day, sleep_hours: await getTotalSleepByDate(day) });
        },
      },
    };
  },
};

const GOALS = {
  steps: { key: 'stepGoal', label: 'step', unit: 'steps', min: 1000, max: 50000 },
  calories_burned: { key: 'calorieGoal', label: 'calorie burn', unit: 'kcal', min: 1000, max: 6000 },
  protein_g: { key: 'proteinGoal', label: 'protein', unit: 'g', min: 20, max: 400 },
  sleep_hours: { key: 'sleepGoal', label: 'sleep', unit: 'h', min: 4, max: 12 },
} as const;

const setGoal: AgentTool = {
  name: 'set_goal',
  description: 'Change a daily goal.',
  parameters: {
    type: 'object',
    properties: {
      goal: { type: 'string', enum: Object.keys(GOALS) },
      value: { type: 'number' },
    },
    required: ['goal', 'value'],
  },
  changesData: true,
  run: async (args) => {
    const name = choice(args, 'goal', Object.keys(GOALS) as (keyof typeof GOALS)[]);
    if (!name) throw new ToolInputError('"goal" is required.');
    const goal = GOALS[name];
    const raw = number(args, 'value', goal.min, goal.max, true)!;
    const value = name === 'sleep_hours' ? Math.round(raw * 2) / 2 : Math.round(raw);
    const store = useUserStore.getState();
    const previous = store.user?.[goal.key] ?? 0;
    store.updateGoals({ [goal.key]: value });
    return {
      output: { goal: name, value, previous: previous || null },
      action: {
        summary: `Daily ${goal.label} goal set to ${value.toLocaleString('en-IN')} ${goal.unit}`,
        undo: async () => useUserStore.getState().updateGoals({ [goal.key]: previous }),
      },
    };
  },
};

const remember: AgentTool = {
  name: 'remember',
  description: 'Save a lasting fact about the user (diet, allergy, injury, preference) for future advice.',
  parameters: {
    type: 'object',
    properties: { fact: { type: 'string', description: 'One short sentence' } },
    required: ['fact'],
  },
  changesData: true,
  run: async (args) => {
    const fact = text(args, 'fact', 200, true)!;
    const memory = { key: `chat_${Date.now()}`, label: 'Told the coach', value: fact };
    await saveUserMemories([memory]);
    return {
      output: { remembered: fact },
      action: {
        summary: `Remembered: ${fact}`,
        undo: () => saveUserMemories([{ ...memory, value: '' }]),
      },
    };
  },
};

export const AGENT_TOOLS: AgentTool[] = [getDay, getHistory, addTask, updateTask, logSleep, setGoal, remember];
