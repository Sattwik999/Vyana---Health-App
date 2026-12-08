import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

/**
 * The answers Vyana asks for during onboarding and in Edit Profile.
 * One list, so onboarding, the profile screens and the AI coach agree on values.
 */

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type Option<T extends string = string> = {
  id: T;
  label: string;
  desc?: string;
  icon?: IconName;
  color?: string;
};

// ─── Goal ─────────────────────────────────────────────────────────────────────

export type GoalId = 'lose_fat' | 'build_muscle' | 'stay_healthy' | 'gain_weight' | 'endurance' | 'reduce_stress';

export const GOALS: Option<GoalId>[] = [
  { id: 'lose_fat', label: 'Lose fat', desc: 'Burn fat, feel lighter', icon: 'fire', color: '#F97316' },
  { id: 'build_muscle', label: 'Build muscle', desc: 'Get stronger and leaner', icon: 'arm-flex', color: '#A78BFA' },
  { id: 'stay_healthy', label: 'Stay healthy', desc: 'Balanced everyday wellness', icon: 'heart-pulse', color: '#22C55E' },
  { id: 'gain_weight', label: 'Gain weight', desc: 'Add healthy mass', icon: 'trending-up', color: '#F59E0B' },
  { id: 'endurance', label: 'Build stamina', desc: 'Run, cycle, go longer', icon: 'run-fast', color: '#06B6D4' },
  { id: 'reduce_stress', label: 'Feel calmer', desc: 'Less stress, better sleep', icon: 'meditation', color: '#818CF8' },
];

// Values saved by older versions of the app.
const LEGACY_GOALS: Record<string, GoalId> = { muscle: 'build_muscle', maintain: 'stay_healthy' };

export function normalizeGoal(value: string | null | undefined): GoalId {
  if (value && GOALS.some((g) => g.id === value)) return value as GoalId;
  return (value && LEGACY_GOALS[value]) || 'stay_healthy';
}

// ─── Activity level ───────────────────────────────────────────────────────────

export type ActivityId = 'sedentary' | 'light' | 'moderate' | 'very_active' | 'athlete';

export const ACTIVITY_LEVELS: Option<ActivityId>[] = [
  { id: 'sedentary', label: 'Mostly sitting', desc: 'Desk job, little exercise', icon: 'sofa-outline' },
  { id: 'light', label: 'Lightly active', desc: 'Exercise 1–3 days a week', icon: 'walk' },
  { id: 'moderate', label: 'Moderately active', desc: 'Exercise 3–5 days a week', icon: 'run' },
  { id: 'very_active', label: 'Very active', desc: 'Hard exercise 6–7 days a week', icon: 'weight-lifter' },
  { id: 'athlete', label: 'Athlete', desc: 'Training twice a day', icon: 'trophy-outline' },
];

const LEGACY_ACTIVITY: Record<string, ActivityId> = { active: 'very_active' };

export function normalizeActivity(value: string | null | undefined): ActivityId {
  if (value && ACTIVITY_LEVELS.some((a) => a.id === value)) return value as ActivityId;
  return (value && LEGACY_ACTIVITY[value]) || 'moderate';
}

// ─── Gender ───────────────────────────────────────────────────────────────────

export type GenderId = 'male' | 'female' | 'other';

export const GENDERS: Option<GenderId>[] = [
  { id: 'male', label: 'Male', icon: 'gender-male' },
  { id: 'female', label: 'Female', icon: 'gender-female' },
  { id: 'other', label: 'Other', icon: 'gender-non-binary' },
];

export function labelFor<T extends string>(options: Option<T>[], id: string | null | undefined) {
  return options.find((o) => o.id === id)?.label ?? '';
}

// ─── Memory questions (shared with the AI coach) ──────────────────────────────

export type MemoryQuestion = {
  /** Key in the UserMemory table. */
  key: string;
  /** How the answer is labelled for the AI coach and in Edit Profile. */
  label: string;
  multi?: boolean;
  options: Option[];
};

export const DIET_QUESTION: MemoryQuestion = {
  key: 'diet',
  label: 'Diet',
  options: [
    { id: 'vegetarian', label: 'Vegetarian', icon: 'leaf' },
    { id: 'eggetarian', label: 'Eggetarian', icon: 'egg-outline' },
    { id: 'non_veg', label: 'Non-vegetarian', icon: 'food-drumstick-outline' },
    { id: 'vegan', label: 'Vegan', icon: 'sprout-outline' },
    { id: 'jain', label: 'Jain', icon: 'flower-outline' },
  ],
};

export const CUISINE_QUESTION: MemoryQuestion = {
  key: 'cuisines',
  label: 'Favourite cuisines',
  multi: true,
  options: [
    { id: 'bengali', label: 'Bengali' },
    { id: 'north_indian', label: 'North Indian' },
    { id: 'south_indian', label: 'South Indian' },
    { id: 'gujarati', label: 'Gujarati' },
    { id: 'maharashtrian', label: 'Maharashtrian' },
    { id: 'continental', label: 'Continental' },
    { id: 'anything', label: 'A bit of everything' },
  ],
};

export const EXPERIENCE_QUESTION: MemoryQuestion = {
  key: 'experience',
  label: 'Workout experience',
  options: [
    { id: 'new', label: 'Just starting', desc: 'New to workouts', icon: 'sprout-outline' },
    { id: 'some', label: 'Some experience', desc: 'Train now and then', icon: 'dumbbell' },
    { id: 'experienced', label: 'Experienced', desc: 'Train regularly', icon: 'medal-outline' },
  ],
};

export const WORKOUT_PLACE_QUESTION: MemoryQuestion = {
  key: 'workoutPlace',
  label: 'Usually works out',
  options: [
    { id: 'home_none', label: 'At home, no equipment', icon: 'home-outline' },
    { id: 'home_equipment', label: 'At home with equipment', icon: 'home-plus-outline' },
    { id: 'gym', label: 'At a gym', icon: 'dumbbell' },
    { id: 'outdoors', label: 'Outdoors', icon: 'pine-tree' },
  ],
};

export const WAKE_QUESTION: MemoryQuestion = {
  key: 'wakeTime',
  label: 'Usually wakes up',
  options: [
    { id: 'before_6', label: 'Before 6 AM' },
    { id: '6_7', label: '6–7 AM' },
    { id: '7_8', label: '7–8 AM' },
    { id: 'after_8', label: 'After 8 AM' },
  ],
};

export const BED_QUESTION: MemoryQuestion = {
  key: 'bedTime',
  label: 'Usually goes to bed',
  options: [
    { id: 'before_10', label: 'Before 10 PM' },
    { id: '10_11', label: '10–11 PM' },
    { id: '11_12', label: '11 PM–12 AM' },
    { id: 'after_12', label: 'After midnight' },
  ],
};

export const MEMORY_QUESTIONS = [
  DIET_QUESTION,
  CUISINE_QUESTION,
  EXPERIENCE_QUESTION,
  WORKOUT_PLACE_QUESTION,
  WAKE_QUESTION,
  BED_QUESTION,
];

export const HEALTH_NOTES = { key: 'healthNotes', label: 'Health notes' };

/** Answers are stored as their labels ("Bengali, South Indian") so the AI coach reads them as written. */
export function answerToMemoryValue(question: MemoryQuestion, ids: string[]) {
  return question.options
    .filter((o) => ids.includes(o.id))
    .map((o) => o.label)
    .join(', ');
}

export function memoryValueToAnswer(question: MemoryQuestion, value: string | undefined) {
  if (!value) return [];
  const labels = value.split(', ');
  return question.options.filter((o) => labels.includes(o.label)).map((o) => o.id);
}
