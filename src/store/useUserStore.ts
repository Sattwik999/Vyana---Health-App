import { create } from 'zustand';

import type { UserProfile } from '../types/models';

type UserState = {
  user: UserProfile | null;
  setUser: (user: UserProfile | null) => void;

  updateGoals: (goals: Partial<Pick<UserProfile, 'stepGoal' | 'calorieGoal' | 'proteinGoal' | 'waterGoal' | 'sleepGoal'>>) => void;
};

const defaultUser: UserProfile = {
  id: 'user-sattwik-sarkar',
  displayName: 'Sattwik Sarkar',
  email: 'sattwik.sarkar@routineos.app',
  stepGoal: 0,
  calorieGoal: 0,
  proteinGoal: 0,
  waterGoal: 0,
  sleepGoal: 0,
};

export const useUserStore = create<UserState>((set) => ({
  user: defaultUser,
  setUser: (user) => set({ user }),
  updateGoals: (goals) =>
    set((state) => ({
      user: state.user ? { ...state.user, ...goals } : { ...defaultUser, ...goals },
    })),
}));
