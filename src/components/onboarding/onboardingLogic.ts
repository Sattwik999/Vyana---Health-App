import {
  HEALTH_NOTES,
  MEMORY_QUESTIONS,
  answerToMemoryValue,
  type MemoryQuestion,
} from '../../constants/profileOptions';
import { recommendTargets } from '../../utils/targets';
import type { OnboardingAnswers, TargetAnswers } from './OnboardingContext';

export type StepKey = 'welcome' | 'goal' | 'profile' | 'activity' | 'food' | 'training' | 'rhythm' | 'targets' | 'done';

export const STEPS: StepKey[] = ['welcome', 'goal', 'profile', 'activity', 'food', 'training', 'rhythm', 'targets', 'done'];

/** Steps that count towards "Step N of M". */
export const FORM_STEPS: StepKey[] = STEPS.filter((s) => s !== 'welcome' && s !== 'done');

const RANGES = {
  age: { min: 13, max: 100, message: 'Enter an age between 13 and 100.' },
  height: { min: 100, max: 250, message: 'Enter a height between 100 and 250 cm.' },
  weight: { min: 25, max: 300, message: 'Enter a weight between 25 and 300 kg.' },
};

const TARGET_RANGES: Record<keyof TargetAnswers, { min: number; max: number }> = {
  steps: { min: 1000, max: 50000 },
  calories: { min: 1000, max: 6000 },
  protein: { min: 20, max: 400 },
  sleep: { min: 4, max: 12 },
};

function inRange(value: string, { min, max }: { min: number; max: number }) {
  const number = Number(value);
  return value.trim() !== '' && Number.isFinite(number) && number >= min && number <= max;
}

/** Field errors for the profile step; a field shows no error until something is typed in it. */
export function profileErrors(answers: OnboardingAnswers) {
  const errors: Partial<Record<'name' | 'age' | 'height' | 'weight', string>> = {};
  if (answers.name.trim().length === 1) errors.name = 'Enter at least 2 letters.';
  if (answers.age && !(inRange(answers.age, RANGES.age) && Number.isInteger(Number(answers.age)))) {
    errors.age = RANGES.age.message;
  }
  if (answers.height && !inRange(answers.height, RANGES.height)) errors.height = RANGES.height.message;
  if (answers.weight && !inRange(answers.weight, RANGES.weight)) errors.weight = RANGES.weight.message;
  return errors;
}

export function isStepValid(step: StepKey, answers: OnboardingAnswers): boolean {
  switch (step) {
    case 'goal':
      return answers.goal !== null;
    case 'profile':
      return (
        answers.name.trim().length >= 2 &&
        answers.gender !== null &&
        answers.age !== '' &&
        answers.height !== '' &&
        answers.weight !== '' &&
        Object.keys(profileErrors(answers)).length === 0
      );
    case 'activity':
      return answers.activity !== null;
    case 'food':
      return answers.diet.length === 1;
    case 'training':
      return answers.experience.length === 1 && answers.workoutPlace.length === 1;
    case 'targets':
      return (
        answers.targets !== null &&
        (Object.keys(TARGET_RANGES) as (keyof TargetAnswers)[]).every((key) =>
          inRange(answers.targets![key], TARGET_RANGES[key]),
        )
      );
    default:
      // welcome, rhythm (all optional) and done
      return true;
  }
}

/** The profile values targets depend on; when they change, targets are recommended again. */
export function targetsBasis(answers: OnboardingAnswers) {
  return [answers.gender, answers.age, answers.height, answers.weight, answers.activity, answers.goal].join('|');
}

export function recommendedTargetAnswers(answers: OnboardingAnswers): TargetAnswers {
  const targets = recommendTargets({
    gender: answers.gender ?? 'other',
    age: Number(answers.age),
    heightCm: Number(answers.height),
    weightKg: Number(answers.weight),
    activity: answers.activity ?? 'moderate',
    goal: answers.goal ?? 'stay_healthy',
  });
  return {
    steps: String(targets.steps),
    calories: String(targets.calories),
    protein: String(targets.proteinGrams),
    sleep: String(targets.sleepHours),
  };
}

/** What saveUserProfile needs, from the answers. */
export function buildProfileInput(answers: OnboardingAnswers) {
  const targets = answers.targets ?? recommendedTargetAnswers(answers);
  return {
    name: answers.name.trim(),
    age: Number(answers.age),
    gender: answers.gender ?? 'other',
    unitSystem: 'metric',
    height: Number(answers.height),
    weight: Number(answers.weight),
    activityLevel: answers.activity ?? 'moderate',
    goal: answers.goal ?? 'stay_healthy',
    imageUri: null,
    stepGoal: Math.round(Number(targets.steps)),
    calorieGoal: Math.round(Number(targets.calories)),
    proteinGoal: Math.round(Number(targets.protein)),
    sleepGoal: Number(targets.sleep),
    isProfileComplete: true,
  };
}

const MEMORY_ANSWER_KEYS: Record<string, keyof OnboardingAnswers> = {
  diet: 'diet',
  cuisines: 'cuisines',
  experience: 'experience',
  workoutPlace: 'workoutPlace',
  wakeTime: 'wakeTime',
  bedTime: 'bedTime',
};

function answerIds(answers: OnboardingAnswers, question: MemoryQuestion) {
  const value = answers[MEMORY_ANSWER_KEYS[question.key]];
  return Array.isArray(value) ? value : [];
}

/** The memories the AI coach reads. Unanswered questions produce empty values, which are not stored. */
export function buildMemories(answers: OnboardingAnswers) {
  return [
    ...MEMORY_QUESTIONS.map((question) => ({
      key: question.key,
      label: question.label,
      value: answerToMemoryValue(question, answerIds(answers, question)),
    })),
    { key: HEALTH_NOTES.key, label: HEALTH_NOTES.label, value: answers.healthNotes.trim() },
  ];
}
