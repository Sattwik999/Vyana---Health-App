import { create } from 'zustand';

import { curatedWorkoutPlans, type WorkoutPlan } from '../data/workoutPlans';

type WorkoutPlanState = {
  customPlans: WorkoutPlan[];
  savedPlanIds: string[]; // IDs of curated plans user has saved
  addCustomPlan: (plan: WorkoutPlan) => void;
  updateCustomPlan: (id: string, patch: Partial<WorkoutPlan>) => void;
  deleteCustomPlan: (id: string) => void;
  saveCuratedPlan: (id: string) => void;
  unsaveCuratedPlan: (id: string) => void;
  getMyRoutines: () => WorkoutPlan[];
};

export const useWorkoutPlanStore = create<WorkoutPlanState>((set, get) => ({
  customPlans: [],
  savedPlanIds: [],
  addCustomPlan: (plan) =>
    set((state) => ({ customPlans: [plan, ...state.customPlans] })),
  updateCustomPlan: (id, patch) =>
    set((state) => ({
      customPlans: state.customPlans.map((p) =>
        p.id === id ? { ...p, ...patch } : p
      ),
    })),
  deleteCustomPlan: (id) =>
    set((state) => ({
      customPlans: state.customPlans.filter((p) => p.id !== id),
    })),
  saveCuratedPlan: (id) =>
    set((state) => ({
      savedPlanIds: [...state.savedPlanIds, id],
    })),
  unsaveCuratedPlan: (id) =>
    set((state) => ({
      savedPlanIds: state.savedPlanIds.filter((pid) => pid !== id),
    })),
  getMyRoutines: () => {
    const state = get();
    const savedCurated = curatedWorkoutPlans.filter((p) =>
      state.savedPlanIds.includes(p.id)
    );
    return [...state.customPlans, ...savedCurated];
  },
}));
