export type RoutinePeriod = 'morning' | 'afternoon' | 'evening';
export type MealCategory = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export type WorkoutFocus = 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full body';
export type MoodType = 'great' | 'good' | 'okay' | 'low';

/** How a task repeats after its first day. */
export type RepeatRule = 'daily' | 'weekdays' | 'weekly' | 'monthly';

export interface RoutineTask {
  id: string;
  title: string;
  category: RoutinePeriod;
  /** Done state of a one-off task. Repeating tasks use `completedDates`. */
  completed: boolean;
  /** Display time such as "7:30 AM", or empty. */
  time: string;
  /** Older flag for "every day"; `repeat` replaces it. */
  recurringDaily: boolean;
  /** First (or only) day of the task, YYYY-MM-DD. */
  date: string;
  notes?: string;
  repeat?: RepeatRule;
  /** Days a repeating task was ticked off (YYYY-MM-DD). */
  completedDates?: string[];
  /** Remind at the task's time (on every repeat, for repeating tasks). */
  remind?: boolean;
  /** Scheduled reminders, cancelled when the task is edited or deleted. */
  notificationIds?: string[];
  /** When a one-off reminder fires (ISO time); once past, it is no longer shown. */
  reminderAt?: string;
}

/** One set as it was done. */
export type WorkoutSetRecord = {
  weight: number;
  reps: number;
  completed: boolean;
};

/** One exercise in a saved workout session. */
export type SavedExerciseEntry = {
  name: string;
  category: string;
  sets: number;
  /** Reps and weight of the last set. */
  reps: string;
  weight: string;
  /** Every set, for workouts finished after set-by-set saving was added. */
  setLog?: WorkoutSetRecord[];
  notes?: string;
};

/** A finished workout: kept in history, and in Saved Workouts when the user saves it. */
export type SavedWorkoutSession = {
  id: string;
  name: string;
  exercises: SavedExerciseEntry[];
  durationSeconds: number;
  date: string;
  totalVolume: number;
  /** Set when the workout was a plan's day, so the Gym can offer the next day. */
  planId?: string;
  planDay?: number;
};

export interface WorkoutEntry {
  id: string;
  workoutType: WorkoutFocus | string;
  exerciseName: string;
  sets: number;
  reps: number;
  weight: number;
  notes: string;
  date: string;
}

export interface MealEntry {
  id: string;
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  quantity: string;
  mealCategory: MealCategory;
  favorite: boolean;
  date: string;
}

export interface MeditationEntry {
  id: string;
  minutesCompleted: number;
  mood: MoodType;
  date: string;
}

export interface DailyStats {
  date: string;
  steps: number;
  caloriesEaten: number;
  caloriesBurned: number;
  protein: number;
  waterGlasses: number;
  workoutCompleted: boolean;
  meditationCompleted: boolean;
  distanceKm: number;
}

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  photoURL?: string;
  stepGoal: number;
  calorieGoal: number;
  proteinGoal: number;
  waterGoal: number;
  sleepGoal: number;
}

export interface GoogleFitSnapshot {
  steps: number;
  caloriesBurned: number;
  distanceKm: number;
}
