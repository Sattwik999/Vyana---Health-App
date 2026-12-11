import type { WorkoutDay, WorkoutPlan } from '../data/workoutPlans';
import type { SavedWorkoutSession, WorkoutSetRecord } from '../types/models';
import { allExercises, workoutCategories, type ExerciseTemplate, type WorkoutCategory } from './exerciseCatalog';

/**
 * Turns a plan day or a past workout into exercises the Gym can start with. Pure, so it can
 * be tested; the Gym screen adds last time's numbers when it builds the sets.
 */

export type PlannedExercise = {
  template: ExerciseTemplate;
  /** Number of sets to start with. */
  sets: number;
  /** The plan's target, as written ("8-12"). */
  targetReps?: string;
  /** Exact sets to repeat (weight and reps), from a past workout. */
  setLog?: WorkoutSetRecord[];
  /** The plan's rest between sets. */
  restSeconds?: number;
};

export type WorkoutStartRequest = {
  /** Shown while training and used as the workout's name in history. */
  title: string;
  exercises: PlannedExercise[];
  /** The plan day this is, so the next workout can offer the following day. */
  plan?: { id: string; day: number };
};

export const normalizeExerciseName = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const catalogByName = new Map(allExercises.map((exercise) => [normalizeExerciseName(exercise.name), exercise]));

/** The catalog's muscle group for a label like "Quads & Glutes", "Lats" or "Rear Delts". */
export function categoryFor(label: string): WorkoutCategory {
  if ((workoutCategories as readonly string[]).includes(label)) return label as WorkoutCategory;
  const text = label.toLowerCase();
  if (/chest|pec/.test(text)) return 'Chest';
  if (/bicep/.test(text)) return 'Biceps';
  if (/tricep/.test(text)) return 'Triceps';
  if (/delt|shoulder/.test(text)) return 'Shoulders';
  if (/\blats?\b|back|trap|posterior/.test(text)) return 'Back';
  if (/core|\babs\b|oblique/.test(text)) return 'Abs';
  return 'Legs'; // quads, hamstrings, glutes, calves, full body
}

/** The catalog exercise with this name, or one made from the plan's details. */
export function templateFor(name: string, muscleGroup: string, equipment = ''): ExerciseTemplate {
  const known = catalogByName.get(normalizeExerciseName(name));
  if (known) return known;
  return {
    id: `plan-${normalizeExerciseName(name).replace(/ /g, '-')}`,
    name,
    category: categoryFor(muscleGroup),
    focus: muscleGroup,
    equipment,
  };
}

/** The first number in "8-12" or "10 each side": what to start a set's reps at. */
export function firstNumber(text: string | undefined): number | null {
  const match = text?.match(/\d+/);
  return match ? Number(match[0]) : null;
}

export function fromPlanDay(plan: WorkoutPlan, day: WorkoutDay): WorkoutStartRequest {
  return {
    title: `${plan.name} · ${day.dayName}`,
    plan: { id: plan.id, day: Math.max(0, plan.days.indexOf(day)) },
    exercises: day.exercises.map((exercise) => ({
      template: templateFor(exercise.name, exercise.muscleGroup, exercise.equipment),
      sets: Math.max(1, exercise.sets),
      targetReps: exercise.reps,
      restSeconds: exercise.restSeconds > 0 ? exercise.restSeconds : undefined,
    })),
  };
}

/** A past workout, set for set. Older workouts saved only the last set; it is repeated. */
export function fromSession(session: SavedWorkoutSession): WorkoutStartRequest {
  return {
    title: session.name,
    exercises: session.exercises.map((exercise) => {
      const count = Math.max(1, exercise.setLog?.length || exercise.sets);
      const setLog = exercise.setLog?.length
        ? exercise.setLog
        : Array.from({ length: count }, () => ({ weight: Number(exercise.weight) || 0, reps: Number(exercise.reps) || 0, completed: false }));
      return { template: templateFor(exercise.name, exercise.category), sets: count, setLog };
    }),
  };
}

/** The sets of this exercise in the most recent workout that has them, newest first in `sessions`. */
export function lastSetsFor(name: string, sessions: SavedWorkoutSession[]): WorkoutSetRecord[] | null {
  const key = normalizeExerciseName(name);
  for (const session of sessions) {
    const match = session.exercises.find((e) => normalizeExerciseName(e.name) === key && e.setLog?.length);
    if (match?.setLog) {
      const done = match.setLog.filter((set) => set.completed);
      return done.length > 0 ? done : match.setLog;
    }
  }
  return null;
}
