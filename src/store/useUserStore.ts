import { create } from 'zustand';

import { saveUserGoals } from '../services/offlineDatabase';
import type { UserProfile } from '../types/models';

/** The parts of the saved SQLite profile the app shows everywhere (greeting, avatar, goals). */
export type SavedProfileSummary = {
  name: string;
  imageUri?: string | null;
  stepGoal: number;
  calorieGoal: number;
  proteinGoal: number;
  sleepGoal: number;
};

type UserState = {
  /** Null until the saved profile has loaded (or before onboarding). */
  user: UserProfile | null;
  setUser: (user: UserProfile | null) => void;
  /** Copies the saved profile into the store. Call after loading or saving it. */
  setFromProfile: (profile: SavedProfileSummary) => void;
  /** Changes daily goals on screen straight away and saves them to SQLite. */
  updateGoals: (goals: Partial<Pick<UserProfile, 'stepGoal' | 'calorieGoal' | 'proteinGoal' | 'waterGoal' | 'sleepGoal'>>) => void;
};

// Goal changes are saved in the background, one at a time and in the order they
// were made, so two quick edits of the same goal can't land the wrong way round.
let pendingGoalSave: Promise<void> = Promise.resolve();

const emptyUser: UserProfile = {
  id: 'local-user',
  displayName: '',
  email: '',
  stepGoal: 0,
  calorieGoal: 0,
  proteinGoal: 0,
  waterGoal: 0,
  sleepGoal: 0,
};

export const useUserStore = create<UserState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  setFromProfile: (profile) =>
    set((state) => ({
      user: {
        ...(state.user ?? emptyUser),
        displayName: profile.name.trim(),
        photoURL: profile.imageUri ?? undefined,
        stepGoal: profile.stepGoal,
        calorieGoal: profile.calorieGoal,
        proteinGoal: profile.proteinGoal,
        sleepGoal: profile.sleepGoal,
      },
    })),
  updateGoals: (goals) => {
    set((state) => ({
      user: { ...(state.user ?? emptyUser), ...goals },
    }));
    // Without this, goals changed from the Dashboard reset on the next launch.
    // (waterGoal has no column in SQLite, so it stays in memory only.)
    pendingGoalSave = pendingGoalSave
      .then(() => saveUserGoals(goals))
      .catch((error) => {
        console.warn('Could not save goals', error);
      });
  },
}));

/** "Shirley Rao" -> "Shirley"; empty when no name is saved. */
export function firstNameOf(user: UserProfile | null) {
  return user?.displayName.trim().split(/\s+/)[0] ?? '';
}
