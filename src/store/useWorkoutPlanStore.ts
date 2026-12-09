import { create } from 'zustand';

import { curatedWorkoutPlans, type WorkoutPlan } from '../data/workoutPlans';
import {
  deleteCustomWorkoutPlan,
  getCustomWorkoutPlans,
  getSavedPlanIds,
  setPlanSaved,
  upsertCustomWorkoutPlan,
} from '../services/offlineDatabase';
import { createWriteQueue } from './writeQueue';

type WorkoutPlanState = {
  customPlans: WorkoutPlan[];
  savedPlanIds: string[]; // IDs of curated plans user has saved
  /** Loads custom plans and saved plan ids from SQLite. Called once at startup. */
  loadPlans: () => Promise<void>;
  addCustomPlan: (plan: WorkoutPlan) => void;
  updateCustomPlan: (id: string, patch: Partial<WorkoutPlan>) => void;
  deleteCustomPlan: (id: string) => void;
  saveCuratedPlan: (id: string) => void;
  unsaveCuratedPlan: (id: string) => void;
  getMyRoutines: () => WorkoutPlan[];
};

export const workoutPlanWrites = createWriteQueue('workout plan');

export const useWorkoutPlanStore = create<WorkoutPlanState>((set, get) => ({
  customPlans: [],
  savedPlanIds: [],
  loadPlans: async () => {
    try {
      const [plans, ids] = await Promise.all([getCustomWorkoutPlans(), getSavedPlanIds()]);
      set((state) => {
        const planIds = new Set(plans.map((p) => p.id));
        return {
          customPlans: [...state.customPlans.filter((p) => !planIds.has(p.id)), ...plans],
          savedPlanIds: [...new Set([...ids, ...state.savedPlanIds])],
        };
      });
    } catch (error) {
      console.warn('Could not load workout plans', error);
    }
  },
  addCustomPlan: (plan) => {
    set((state) => ({ customPlans: [plan, ...state.customPlans] }));
    workoutPlanWrites.run(() => upsertCustomWorkoutPlan(plan));
  },
  updateCustomPlan: (id, patch) => {
    set((state) => ({
      customPlans: state.customPlans.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
    const updated = get().customPlans.find((p) => p.id === id);
    if (updated) workoutPlanWrites.run(() => upsertCustomWorkoutPlan(updated));
  },
  deleteCustomPlan: (id) => {
    set((state) => ({ customPlans: state.customPlans.filter((p) => p.id !== id) }));
    workoutPlanWrites.run(() => deleteCustomWorkoutPlan(id));
  },
  saveCuratedPlan: (id) => {
    set((state) => ({
      savedPlanIds: state.savedPlanIds.includes(id) ? state.savedPlanIds : [...state.savedPlanIds, id],
    }));
    workoutPlanWrites.run(() => setPlanSaved(id, true));
  },
  unsaveCuratedPlan: (id) => {
    set((state) => ({ savedPlanIds: state.savedPlanIds.filter((pid) => pid !== id) }));
    workoutPlanWrites.run(() => setPlanSaved(id, false));
  },
  getMyRoutines: () => {
    const state = get();
    const savedCurated = curatedWorkoutPlans.filter((p) =>
      state.savedPlanIds.includes(p.id)
    );
    return [...state.customPlans, ...savedCurated];
  },
}));
