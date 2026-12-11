import { create } from 'zustand';

import type { WorkoutStartRequest } from '../utils/workoutStart';

/**
 * Hands a workout to the Gym from another screen (a plan day, a past workout). The Gym
 * picks it up when it's shown, then clears it.
 */
type WorkoutStartState = {
  request: WorkoutStartRequest | null;
  start: (request: WorkoutStartRequest) => void;
  clear: () => void;
};

export const useWorkoutStartStore = create<WorkoutStartState>((set) => ({
  request: null,
  start: (request) => set({ request }),
  clear: () => set({ request: null }),
}));
