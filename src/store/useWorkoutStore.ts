import { create } from 'zustand';

import { deleteWorkoutLog, getWorkoutLogs, upsertWorkoutLog } from '../services/offlineDatabase';
import type { WorkoutEntry } from '../types/models';
import { createWriteQueue } from './writeQueue';

/** Workout history: one entry per exercise in a finished workout, newest first. */
type WorkoutState = {
  workouts: WorkoutEntry[];
  /** Loads the history from SQLite. Called once at startup. */
  loadWorkouts: () => Promise<void>;
  addWorkout: (workout: WorkoutEntry) => void;
  updateWorkout: (id: string, patch: Partial<WorkoutEntry>) => void;
  deleteWorkout: (id: string) => void;
};

export const workoutWrites = createWriteQueue('workout history');

export const useWorkoutStore = create<WorkoutState>((set, get) => ({
  workouts: [],
  loadWorkouts: async () => {
    try {
      const saved = await getWorkoutLogs();
      set((state) => {
        const ids = new Set(saved.map((w) => w.id));
        return { workouts: [...state.workouts.filter((w) => !ids.has(w.id)), ...saved] };
      });
    } catch (error) {
      console.warn('Could not load workout history', error);
    }
  },
  addWorkout: (workout) => {
    set((state) => ({ workouts: [workout, ...state.workouts] }));
    workoutWrites.run(() => upsertWorkoutLog(workout));
  },
  updateWorkout: (id, patch) => {
    set((state) => ({
      workouts: state.workouts.map((workout) => (workout.id === id ? { ...workout, ...patch } : workout)),
    }));
    const updated = get().workouts.find((w) => w.id === id);
    if (updated) workoutWrites.run(() => upsertWorkoutLog(updated));
  },
  deleteWorkout: (id) => {
    set((state) => ({ workouts: state.workouts.filter((workout) => workout.id !== id) }));
    workoutWrites.run(() => deleteWorkoutLog(id));
  },
}));
