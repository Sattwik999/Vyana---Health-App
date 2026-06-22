import { create } from 'zustand';

export type SavedExerciseEntry = {
  name: string;
  category: string;
  sets: number;
  reps: string;
  weight: string;
};

export type SavedWorkoutSession = {
  id: string;
  name: string;
  exercises: SavedExerciseEntry[];
  durationSeconds: number;
  date: string;
  totalVolume: number;
};

type SavedWorkoutState = {
  savedWorkouts: SavedWorkoutSession[];
  addSavedWorkout: (workout: SavedWorkoutSession) => void;
  deleteSavedWorkout: (id: string) => void;
};

export const useSavedWorkoutStore = create<SavedWorkoutState>((set) => ({
  savedWorkouts: [],
  addSavedWorkout: (workout) =>
    set((state) => ({ savedWorkouts: [workout, ...state.savedWorkouts] })),
  deleteSavedWorkout: (id) =>
    set((state) => ({
      savedWorkouts: state.savedWorkouts.filter((w) => w.id !== id),
    })),
}));
