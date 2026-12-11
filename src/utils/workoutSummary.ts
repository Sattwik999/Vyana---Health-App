import type { SavedWorkoutSession, WorkoutEntry } from '../types/models';
import { normalizeExerciseName } from './workoutStart';

/**
 * What a finished workout added up to, and how each exercise compares with before.
 * Pure, so it can be tested; the Gym's finish screen shows it.
 */

export type SummaryExerciseInput = {
  name: string;
  sets: { weight: string; reps: string; completed: boolean }[];
};

export type SetResult = { weight: number; reps: number };

export type ExerciseResult = {
  name: string;
  setsDone: number;
  /** Heaviest set today (most reps if equal). Null when no set was done. */
  best: SetResult | null;
  /** Last time's logged set. */
  lastTime: SetResult | null;
  change: 'up' | 'same' | 'down' | 'first' | null;
  /** Heavier than ever before. */
  record: boolean;
};

export type WorkoutSummaryData = {
  setsDone: number;
  /** kg lifted: weight × reps over done sets. */
  volume: number;
  exercises: ExerciseResult[];
};

const better = (a: SetResult, b: SetResult) => (a.weight !== b.weight ? a.weight > b.weight : a.reps > b.reps);

/**
 * Sets that count as done: the ticked ones. If nothing in the whole workout was ticked, the
 * user wasn't using ticks, so every set with reps counts.
 */
export function doneSets(exercises: SummaryExerciseInput[]): SetResult[][] {
  const anyTicked = exercises.some((exercise) => exercise.sets.some((set) => set.completed));
  return exercises.map((exercise) =>
    exercise.sets
      .filter((set) => (anyTicked ? set.completed : (Number(set.reps) || 0) > 0))
      .map((set) => ({ weight: Number(set.weight) || 0, reps: Number(set.reps) || 0 })),
  );
}

/** `history` is the user's history before this workout (newest first). */
export function summarizeWorkout(
  exercises: SummaryExerciseInput[],
  history: { workouts: WorkoutEntry[]; sessions: SavedWorkoutSession[] },
): WorkoutSummaryData {
  const done = doneSets(exercises);
  let setsDone = 0;
  let volume = 0;

  const results = exercises.map((exercise, index) => {
    const sets = done[index];
    setsDone += sets.length;
    volume += sets.reduce((sum, set) => sum + set.weight * set.reps, 0);
    const best = sets.reduce<SetResult | null>((top, set) => (!top || better(set, top) ? set : top), null);

    const key = normalizeExerciseName(exercise.name);
    const past = history.workouts.filter((w) => normalizeExerciseName(w.exerciseName) === key);
    const lastTime = past[0] ? { weight: past[0].weight, reps: past[0].reps } : null;
    const pastWeights = [
      ...past.map((w) => w.weight),
      ...history.sessions.flatMap((s) =>
        s.exercises.filter((e) => normalizeExerciseName(e.name) === key).flatMap((e) => (e.setLog ?? []).filter((set) => set.completed).map((set) => set.weight)),
      ),
    ];
    const previousBest = pastWeights.length ? Math.max(...pastWeights) : 0;

    let change: ExerciseResult['change'] = null;
    if (best && !lastTime) change = 'first';
    else if (best && lastTime) change = better(best, lastTime) ? 'up' : better(lastTime, best) ? 'down' : 'same';

    return {
      name: exercise.name,
      setsDone: sets.length,
      best,
      lastTime,
      change,
      record: Boolean(best && previousBest > 0 && best.weight > previousBest),
    };
  });

  return { setsDone, volume: Math.round(volume), exercises: results };
}
