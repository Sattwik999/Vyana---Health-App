import { create } from 'zustand';

import type { DailyStats, MeditationEntry } from '../types/models';
import { seedMeditation } from '../utils/mockData';

type WellnessState = {
  dailyStats: DailyStats;
  meditationSessions: MeditationEntry[];
  setSteps: (steps: number, distanceKm: number) => void;
  setCaloriesBurned: (caloriesBurned: number) => void;
  setWaterGlasses: (waterGlasses: number) => void;
  completeWorkout: (completed: boolean) => void;
  completeMeditation: (completed: boolean) => void;
  logMeditation: (session: MeditationEntry) => void;
};

const today = new Date().toISOString().slice(0, 10);

const defaultDailyStats: DailyStats = {
  date: today,
  steps: 9800,
  caloriesEaten: 2250,
  caloriesBurned: 440,
  protein: 158,
  waterGlasses: 6,
  workoutCompleted: true,
  meditationCompleted: true,
  distanceKm: 7.4,
};

export const useWellnessStore = create<WellnessState>((set) => ({
  dailyStats: defaultDailyStats,
  meditationSessions: seedMeditation,
  setSteps: (steps, distanceKm) =>
    set((state) => ({ dailyStats: { ...state.dailyStats, steps, distanceKm } })),
  setCaloriesBurned: (caloriesBurned) =>
    set((state) => ({ dailyStats: { ...state.dailyStats, caloriesBurned } })),
  setWaterGlasses: (waterGlasses) =>
    set((state) => ({ dailyStats: { ...state.dailyStats, waterGlasses } })),
  completeWorkout: (completed) =>
    set((state) => ({ dailyStats: { ...state.dailyStats, workoutCompleted: completed } })),
  completeMeditation: (completed) =>
    set((state) => ({ dailyStats: { ...state.dailyStats, meditationCompleted: completed } })),
  logMeditation: (session) =>
    set((state) => ({ meditationSessions: [session, ...state.meditationSessions] })),
}));
