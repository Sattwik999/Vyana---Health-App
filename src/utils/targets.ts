import type { ActivityId, GenderId, GoalId } from '../constants/profileOptions';

export type TargetInput = {
  gender: GenderId;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityId;
  goal: GoalId;
};

export type DailyTargets = {
  steps: number;
  /** Total calories burned in a day, resting included (what Health Connect reports). */
  calories: number;
  proteinGrams: number;
  sleepHours: number;
};

const ACTIVITY_FACTOR: Record<ActivityId, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very_active: 1.725,
  athlete: 1.9,
};

const BASE_STEPS: Record<ActivityId, number> = {
  sedentary: 6000,
  light: 7000,
  moderate: 8000,
  very_active: 10000,
  athlete: 12000,
};

const PROTEIN_PER_KG: Record<GoalId, number> = {
  lose_fat: 1.8,
  build_muscle: 2.0,
  gain_weight: 1.8,
  endurance: 1.4,
  stay_healthy: 1.2,
  reduce_stress: 1.0,
};

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

/**
 * Starting targets from the profile. Calories use the Mifflin-St Jeor resting
 * rate times an activity factor; people can change any of these afterwards.
 */
export function recommendTargets({ gender, age, heightCm, weightKg, activity, goal }: TargetInput): DailyTargets {
  const sexOffset = gender === 'male' ? 5 : gender === 'female' ? -161 : -78;
  const restingCalories = 10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset;
  const dailyBurn = restingCalories * ACTIVITY_FACTOR[activity];

  const extraSteps = goal === 'lose_fat' || goal === 'endurance' ? 2000 : 0;

  return {
    steps: Math.min(15000, BASE_STEPS[activity] + extraSteps),
    calories: roundTo(goal === 'lose_fat' ? dailyBurn + 250 : dailyBurn, 50),
    proteinGrams: roundTo(weightKg * PROTEIN_PER_KG[goal], 5),
    sleepHours: age < 18 ? 9 : age >= 65 ? 7.5 : 8,
  };
}
