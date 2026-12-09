import { create } from 'zustand';

import { deleteSavedWorkout, getSavedWorkouts, insertSavedWorkout } from '../services/offlineDatabase';
import type { SavedWorkoutSession } from '../types/models';
import { createWriteQueue } from './writeQueue';

export type { SavedExerciseEntry, SavedWorkoutSession } from '../types/models';

type SavedWorkoutState = {
  savedWorkouts: SavedWorkoutSession[];
  /** Loads saved workouts from SQLite. Called once at startup. */
  loadSavedWorkouts: () => Promise<void>;
  addSavedWorkout: (workout: SavedWorkoutSession) => void;
  deleteSavedWorkout: (id: string) => void;
};

export const savedWorkoutWrites = createWriteQueue('saved workout');

export const useSavedWorkoutStore = create<SavedWorkoutState>((set) => ({
  savedWorkouts: [],
  loadSavedWorkouts: async () => {
    try {
      const saved = await getSavedWorkouts();
      set((state) => {
        const ids = new Set(saved.map((w) => w.id));
        return { savedWorkouts: [...state.savedWorkouts.filter((w) => !ids.has(w.id)), ...saved] };
      });
    } catch (error) {
      console.warn('Could not load saved workouts', error);
    }
  },
  addSavedWorkout: (workout) => {
    set((state) => ({ savedWorkouts: [workout, ...state.savedWorkouts] }));
    savedWorkoutWrites.run(() => insertSavedWorkout(workout));
  },
  deleteSavedWorkout: (id) => {
    set((state) => ({ savedWorkouts: state.savedWorkouts.filter((w) => w.id !== id) }));
    savedWorkoutWrites.run(() => deleteSavedWorkout(id));
  },
}));
