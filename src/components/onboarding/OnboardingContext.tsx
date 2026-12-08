import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ActivityId, GenderId, GoalId } from '../../constants/profileOptions';

export type TargetAnswers = { steps: string; calories: string; protein: string; sleep: string };

export type OnboardingAnswers = {
  goal: GoalId | null;
  name: string;
  gender: GenderId | null;
  age: string;
  height: string;
  weight: string;
  activity: ActivityId | null;
  /** Memory answers, as option ids (single-choice questions hold one id). */
  diet: string[];
  cuisines: string[];
  experience: string[];
  workoutPlace: string[];
  wakeTime: string[];
  bedTime: string[];
  healthNotes: string;
  /** Filled with recommendations the first time the targets step opens. */
  targets: TargetAnswers | null;
  /** The profile the current targets were recommended for, to refresh them if it changes. */
  targetsBasis: string;
};

export const EMPTY_ANSWERS: OnboardingAnswers = {
  goal: null,
  name: '',
  gender: null,
  age: '',
  height: '',
  weight: '',
  activity: null,
  diet: [],
  cuisines: [],
  experience: [],
  workoutPlace: [],
  wakeTime: [],
  bedTime: [],
  healthNotes: '',
  targets: null,
  targetsBasis: '',
};

type OnboardingContextValue = {
  answers: OnboardingAnswers;
  update: (patch: Partial<OnboardingAnswers>) => void;
  stepIndex: number;
  setStepIndex: (index: number) => void;
  /** False until a saved draft (if any) has been restored. */
  restored: boolean;
  clearDraft: () => Promise<void>;
};

const DRAFT_KEY = 'vyana_onboarding_draft';

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

/**
 * Holds onboarding answers for every step, and keeps a draft in AsyncStorage so
 * closing the app halfway through resumes where the user left off.
 */
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [answers, setAnswers] = useState<OnboardingAnswers>(EMPTY_ANSWERS);
  const [stepIndex, setStepIndex] = useState(0);
  const [restored, setRestored] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Once the profile is saved the draft is deleted and must not come back.
  const draftClosed = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(DRAFT_KEY)
      .then((raw) => {
        if (!raw) return;
        const draft = JSON.parse(raw) as { answers?: Partial<OnboardingAnswers>; stepIndex?: number };
        setAnswers({ ...EMPTY_ANSWERS, ...draft.answers });
        if (typeof draft.stepIndex === 'number') setStepIndex(draft.stepIndex);
      })
      .catch(() => {
        // A broken draft just means starting fresh.
      })
      .finally(() => setRestored(true));
  }, []);

  // Save the draft shortly after changes settle, rather than on every keystroke.
  useEffect(() => {
    if (!restored || draftClosed.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(DRAFT_KEY, JSON.stringify({ answers, stepIndex })).catch(() => {});
    }, 400);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [answers, stepIndex, restored]);

  const value = useMemo<OnboardingContextValue>(
    () => ({
      answers,
      update: (patch) => setAnswers((current) => ({ ...current, ...patch })),
      stepIndex,
      setStepIndex,
      restored,
      clearDraft: async () => {
        draftClosed.current = true;
        if (saveTimer.current) clearTimeout(saveTimer.current);
        await AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
      },
    }),
    [answers, stepIndex, restored],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) throw new Error('useOnboarding must be used inside OnboardingProvider');
  return context;
}
