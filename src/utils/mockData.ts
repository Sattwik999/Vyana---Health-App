import { MealEntry, MeditationEntry, RoutineTask, WorkoutEntry } from '../types/models';

export const motivationalQuotes = [
  'Consistency beats intensity when you show up every day.',
  'Small healthy choices compound into a strong life.',
  'Progress is built by the routines you can repeat.',
  'Discipline makes the hard days lighter.',
];

export const weeklySteps = {
  labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  datasets: [
    {
      data: [6800, 8200, 7500, 9100, 10400, 12300, 9800],
    },
  ],
};

export const weeklyCalories = {
  labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  datasets: [
    {
      data: [2100, 1950, 2200, 2050, 2300, 2400, 2250],
    },
  ],
};

export const weeklyProtein = {
  labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  datasets: [
    {
      data: [140, 128, 155, 150, 162, 170, 158],
    },
  ],
};

export const seedRoutineTasks: RoutineTask[] = [
  {
    id: 'routine-1',
    title: 'Morning stretch and water',
    category: 'morning',
    completed: true,
    time: '07:00',
    recurringDaily: true,
  },
  {
    id: 'routine-2',
    title: 'Walk after lunch',
    category: 'afternoon',
    completed: false,
    time: '13:15',
    recurringDaily: true,
  },
  {
    id: 'routine-3',
    title: 'Evening reflection',
    category: 'evening',
    completed: false,
    time: '20:30',
    recurringDaily: true,
  },
];

export const seedWorkouts: WorkoutEntry[] = [
  {
    id: 'workout-1',
    workoutType: 'push',
    exerciseName: 'Bench Press',
    sets: 3,
    reps: 8,
    weight: 70,
    notes: 'Controlled tempo, focus on full range.',
    date: '2026-05-27',
  },
  {
    id: 'workout-2',
    workoutType: 'push',
    exerciseName: 'Incline Dumbbell Press',
    sets: 3,
    reps: 10,
    weight: 26,
    notes: 'Keep shoulders packed.',
    date: '2026-05-25',
  },
];

export const seedMeals: MealEntry[] = [
  {
    id: 'meal-1',
    foodName: 'Greek yogurt bowl',
    calories: 380,
    protein: 32,
    carbs: 35,
    fats: 10,
    quantity: '1 bowl',
    mealCategory: 'breakfast',
    favorite: true,
    date: '2026-05-27',
  },
  {
    id: 'meal-2',
    foodName: 'Chicken rice bowl',
    calories: 620,
    protein: 46,
    carbs: 58,
    fats: 18,
    quantity: '1 serving',
    mealCategory: 'lunch',
    favorite: false,
    date: '2026-05-27',
  },
];

export const seedMeditation: MeditationEntry[] = [
  {
    id: 'med-1',
    minutesCompleted: 12,
    mood: 'good',
    date: '2026-05-27',
  },
];
