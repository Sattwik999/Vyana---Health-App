export type RoutinePeriod = 'morning' | 'afternoon' | 'evening';
export type MealCategory = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export type WorkoutFocus = 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full body';
export type MoodType = 'great' | 'good' | 'okay' | 'low';

export interface RoutineTask {
  id: string;
  title: string;
  category: RoutinePeriod;
  completed: boolean;
  time: string;
  recurringDaily: boolean;
}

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
