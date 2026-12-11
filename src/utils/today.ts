import type { RoutineTask } from '../types/models';
import { isDoneOn, occursOn, parseTimeString } from './routineSchedule';

/**
 * What the Home screen shows for today: the next task, and each meal as logged, due or later.
 * Pure, so it can be tested.
 */

/** A glass is 250 ml; 8 glasses is about 2 litres. */
export const WATER_GOAL_GLASSES = 8;

const minutesOf = (task: RoutineTask) => {
  const time = parseTimeString(task.time);
  return time ? time.hours * 60 + time.minutes : null;
};

export type TodayTasks = {
  /** The task to do next: the first one still to come, else the latest one overdue, else one with no time. */
  next: { task: RoutineTask; overdue: boolean } | null;
  done: number;
  total: number;
  /** Not done yet, the next one included. */
  open: number;
};

export function todayTasks(tasks: RoutineTask[], todayKey: string, now: Date): TodayTasks {
  const today = tasks.filter((task) => occursOn(task, todayKey));
  const open = today.filter((task) => !isDoneOn(task, todayKey));
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const timed = open.filter((task) => minutesOf(task) !== null).sort((a, b) => minutesOf(a)! - minutesOf(b)!);
  const upcoming = timed.find((task) => minutesOf(task)! >= nowMinutes);
  const overdue = [...timed].reverse().find((task) => minutesOf(task)! < nowMinutes);
  const untimed = open.find((task) => minutesOf(task) === null);

  let next: TodayTasks['next'] = null;
  if (upcoming) next = { task: upcoming, overdue: false };
  else if (overdue) next = { task: overdue, overdue: true };
  else if (untimed) next = { task: untimed, overdue: false };
  return { next, done: today.length - open.length, total: today.length, open: open.length };
}

type LoggedMeal = { meal_name: string; meal_type?: string | null; calories?: number | null; protein_grams: number };

export type MealSlot = {
  type: 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'other';
  label: string;
  /** Short names of what was eaten: "White rice, Roti". */
  items: string[];
  kcal: number;
  protein: number;
  /** Logged; time for it and nothing logged; or not time yet. */
  state: 'logged' | 'due' | 'later';
};

/** From this hour, an empty meal says "Log lunch" instead of waiting. */
const SLOTS: { type: Exclude<MealSlot['type'], 'other'>; label: string; dueFrom: number | null }[] = [
  { type: 'breakfast', label: 'Breakfast', dueFrom: 6 },
  { type: 'lunch', label: 'Lunch', dueFrom: 12 },
  // Snacks are optional, so they only show once something is logged.
  { type: 'snack', label: 'Snacks', dueFrom: null },
  { type: 'dinner', label: 'Dinner', dueFrom: 19 },
];

/** "White rice (250 g)" → "White rice"; "Roti, whole wheat (2 pieces, 80 g)" → "Roti". */
export function shortMealName(name: string) {
  return name.split(/ \(|,/)[0].trim() || name;
}

export function mealSlots(meals: LoggedMeal[], now: Date): MealSlot[] {
  const slot = (type: MealSlot['type'], label: string, logged: LoggedMeal[], dueFrom: number | null): MealSlot | null => {
    if (logged.length === 0 && dueFrom === null) return null;
    return {
      type,
      label,
      items: [...new Set(logged.map((meal) => shortMealName(meal.meal_name)))],
      kcal: Math.round(logged.reduce((sum, meal) => sum + (meal.calories ?? 0), 0)),
      protein: Math.round(logged.reduce((sum, meal) => sum + meal.protein_grams, 0) * 10) / 10,
      state: logged.length > 0 ? 'logged' : now.getHours() >= (dueFrom ?? 24) ? 'due' : 'later',
    };
  };
  const known = new Set<string>(SLOTS.map((s) => s.type));
  const slots = SLOTS.map((s) => slot(s.type, s.label, meals.filter((meal) => meal.meal_type === s.type), s.dueFrom));
  // Protein added by hand from the Protein card has no meal.
  slots.push(slot('other', 'Other', meals.filter((meal) => !meal.meal_type || !known.has(meal.meal_type)), null));
  return slots.filter((s): s is MealSlot => s !== null);
}
