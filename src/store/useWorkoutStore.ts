import { create } from 'zustand';

import type { WorkoutEntry } from '../types/models';
import { seedWorkouts } from '../utils/mockData';

type WorkoutState = {
  workouts: WorkoutEntry[];
  addWorkout: (workout: WorkoutEntry) => void;
  updateWorkout: (id: string, patch: Partial<WorkoutEntry>) => void;
  deleteWorkout: (id: string) => void;
};

export const useWorkoutStore = create<WorkoutState>((set) => ({
  workouts: seedWorkouts,
  addWorkout: (workout) => set((state) => ({ workouts: [workout, ...state.workouts] })),
  updateWorkout: (id, patch) =>
    set((state) => ({
      workouts: state.workouts.map((workout) => (workout.id === id ? { ...workout, ...patch } : workout)),
    })),
  deleteWorkout: (id) => set((state) => ({ workouts: state.workouts.filter((workout) => workout.id !== id) })),
}));
