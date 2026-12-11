import type { WorkoutPlan } from '../data/workoutPlans';
import type { SavedExerciseEntry, SavedWorkoutSession, WorkoutEntry } from '../types/models';
import { toLocalDateKey } from './date';
import { normalizeExerciseName } from './workoutStart';

/**
 * Progress over time: an exercise's history and records, this week's training, the next day
 * of the user's plan, and their most trained lifts. Pure, so it can be tested.
 * `sessions` and `workouts` are newest first, as the workout store keeps them.
 */

export type LoggedSet = { weight: number; reps: number };

export type HistoryEntry = {
  date: string;
  sets: LoggedSet[];
  /** Heaviest set (most reps if equal). */
  best: LoggedSet;
  /** Best estimated one-rep max across the sets. */
  oneRepMax: number;
  /** kg lifted: weight × reps. */
  volume: number;
};

/** Estimated one-rep max (Epley). Reps above 12 are counted as 12, where the estimate stops being useful. */
export function estimatedOneRepMax(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + Math.min(reps, 12) / 30) * 10) / 10;
}

const heavier = (a: LoggedSet, b: LoggedSet) => (a.weight !== b.weight ? a.weight > b.weight : a.reps > b.reps);

/** Sets done in one exercise of a finished workout. Older workouts kept only the last set. */
export function setsOf(exercise: SavedExerciseEntry): LoggedSet[] {
  if (exercise.setLog?.length) {
    const ticked = exercise.setLog.filter((set) => set.completed);
    const sets = ticked.length > 0 ? ticked : exercise.setLog.filter((set) => set.reps > 0);
    return sets.map(({ weight, reps }) => ({ weight, reps }));
  }
  const reps = Number(exercise.reps) || 0;
  return reps > 0 ? [{ weight: Number(exercise.weight) || 0, reps }] : [];
}

function entryFor(date: string, sets: LoggedSet[]): HistoryEntry {
  return {
    date,
    sets,
    best: sets.reduce((top, set) => (heavier(set, top) ? set : top), sets[0]),
    oneRepMax: Math.max(...sets.map((set) => estimatedOneRepMax(set.weight, set.reps))),
    volume: Math.round(sets.reduce((sum, set) => sum + set.weight * set.reps, 0)),
  };
}

/**
 * Every time this exercise was done, oldest first. Finished workouts are the main record;
 * the per-exercise log also has workouts from before full history was kept, so its entries
 * fill in the days the finished workouts don't cover.
 */
export function exerciseHistory(name: string, sessions: SavedWorkoutSession[], workouts: WorkoutEntry[]): HistoryEntry[] {
  const key = normalizeExerciseName(name);
  const entries: HistoryEntry[] = [];
  const coveredDates = new Set<string>();
  for (const session of [...sessions].reverse()) {
    for (const exercise of session.exercises) {
      if (normalizeExerciseName(exercise.name) !== key) continue;
      const sets = setsOf(exercise);
      if (sets.length === 0) continue;
      entries.push(entryFor(session.date, sets));
      coveredDates.add(session.date);
    }
  }
  for (const workout of [...workouts].reverse()) {
    if (normalizeExerciseName(workout.exerciseName) !== key || coveredDates.has(workout.date) || workout.reps <= 0) continue;
    entries.push(entryFor(workout.date, [{ weight: workout.weight, reps: workout.reps }]));
  }
  // Stable: same-day entries keep the order they were done in.
  return entries.map((entry, index) => ({ entry, index })).sort((a, b) => a.entry.date.localeCompare(b.entry.date) || a.index - b.index).map(({ entry }) => entry);
}

export type ExerciseRecords = {
  heaviest: (LoggedSet & { date: string }) | null;
  bestOneRepMax: { value: number; date: string } | null;
  bestVolume: { value: number; date: string } | null;
  times: number;
};

export function exerciseRecords(history: HistoryEntry[]): ExerciseRecords {
  let heaviest: ExerciseRecords['heaviest'] = null;
  let bestOneRepMax: ExerciseRecords['bestOneRepMax'] = null;
  let bestVolume: ExerciseRecords['bestVolume'] = null;
  for (const entry of history) {
    if (!heaviest || heavier(entry.best, heaviest)) heaviest = { ...entry.best, date: entry.date };
    if (!bestOneRepMax || entry.oneRepMax > bestOneRepMax.value) bestOneRepMax = { value: entry.oneRepMax, date: entry.date };
    if (!bestVolume || entry.volume > bestVolume.value) bestVolume = { value: entry.volume, date: entry.date };
  }
  return { heaviest, bestOneRepMax, bestVolume, times: history.length };
}

// ── This week ──

const parseKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** The Monday that starts the week of `date`, as a YYYY-MM-DD key. */
export function weekStartKey(date: Date): string {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return toLocalDateKey(monday);
}

export type WeekSummary = {
  /** Monday to Sunday: was there a workout that day. */
  days: boolean[];
  workouts: number;
  setsDone: number;
  volume: number;
  lastWeekVolume: number;
  /** Sets per muscle group this week, most first. */
  setsByMuscle: { muscle: string; sets: number }[];
  /** Weeks in a row with at least one workout, counting this week once it has one. */
  streakWeeks: number;
};

export function weekSummary(sessions: SavedWorkoutSession[], today: Date = new Date()): WeekSummary {
  const thisWeek = weekStartKey(today);
  const lastWeekDate = parseKey(thisWeek);
  lastWeekDate.setDate(lastWeekDate.getDate() - 7);
  const lastWeek = toLocalDateKey(lastWeekDate);

  const days = [false, false, false, false, false, false, false];
  const muscles = new Map<string, number>();
  let workouts = 0;
  let setsDone = 0;
  let volume = 0;
  let lastWeekVolume = 0;
  const weeksTrained = new Set<string>();

  for (const session of sessions) {
    const date = parseKey(session.date);
    const week = weekStartKey(date);
    weeksTrained.add(week);
    if (week === lastWeek) lastWeekVolume += session.totalVolume;
    if (week !== thisWeek) continue;
    workouts += 1;
    volume += session.totalVolume;
    days[(date.getDay() + 6) % 7] = true;
    for (const exercise of session.exercises) {
      const sets = exercise.setLog?.length ? setsOf(exercise).length : exercise.sets;
      setsDone += sets;
      muscles.set(exercise.category, (muscles.get(exercise.category) ?? 0) + sets);
    }
  }

  // Count back from this week; if this week has no workout yet, the streak is still alive from last week.
  let streakWeeks = 0;
  const cursor = parseKey(weeksTrained.has(thisWeek) ? thisWeek : lastWeek);
  while (weeksTrained.has(toLocalDateKey(cursor))) {
    streakWeeks += 1;
    cursor.setDate(cursor.getDate() - 7);
  }

  return {
    days,
    workouts,
    setsDone,
    volume: Math.round(volume),
    lastWeekVolume: Math.round(lastWeekVolume),
    setsByMuscle: [...muscles.entries()].map(([muscle, sets]) => ({ muscle, sets })).filter((m) => m.sets > 0).sort((a, b) => b.sets - a.sets),
    streakWeeks,
  };
}

// ── Plans and lifts ──

/** The day after the user's most recent plan workout, if that plan still exists. */
export function nextPlanDay(
  sessions: SavedWorkoutSession[],
  plans: WorkoutPlan[],
): { plan: WorkoutPlan; dayIndex: number; lastDate: string } | null {
  for (const session of sessions) {
    if (!session.planId) continue;
    const plan = plans.find((p) => p.id === session.planId);
    if (!plan || plan.days.length === 0) continue;
    return { plan, dayIndex: ((session.planDay ?? 0) + 1) % plan.days.length, lastDate: session.date };
  }
  return null;
}

export type LiftSummary = {
  name: string;
  category: string;
  times: number;
  latest: LoggedSet;
  change: 'up' | 'down' | 'same' | null;
  lastDate: string;
};

/** The exercises done most often (latest first among equals), with how the last time compares. */
export function topLifts(sessions: SavedWorkoutSession[], workouts: WorkoutEntry[], limit = 4): LiftSummary[] {
  const seen = new Map<string, { name: string; category: string; count: number; order: number }>();
  sessions.forEach((session, order) => {
    for (const exercise of session.exercises) {
      if (setsOf(exercise).length === 0) continue;
      const key = normalizeExerciseName(exercise.name);
      const known = seen.get(key);
      if (known) known.count += 1;
      else seen.set(key, { name: exercise.name, category: exercise.category, count: 1, order });
    }
  });
  return [...seen.values()]
    .sort((a, b) => b.count - a.count || a.order - b.order)
    .slice(0, limit)
    .map(({ name, category }) => {
      const history = exerciseHistory(name, sessions, workouts);
      const latest = history[history.length - 1];
      const before = history[history.length - 2];
      const change = !before ? null : heavier(latest.best, before.best) ? 'up' : heavier(before.best, latest.best) ? 'down' : 'same';
      return { name, category, times: history.length, latest: latest.best, change, lastDate: latest.date };
    });
}
