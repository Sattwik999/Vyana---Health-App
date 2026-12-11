// import * as SQLite from 'expo-sqlite';

// export type UserProfileRow = {
//   id: number;
//   name: string;
//   age: number;
//   height: number;
//   weight: number;
//   isProfileComplete: number;
// };

// export type DailyMetricsRow = {
//   date: string;
//   steps: number;
//   calories_burnt: number;
//   protein_grams: number;
//   sleep_hours: number;
// };

// export type DailyMetrics = {
//   date: string;
//   steps: number;
//   caloriesBurnt: number;
//   proteinGrams: number;
//   sleepHours: number;
// };

// export type UserProfileInput = {
//   name: string;
//   age: number;
//   height: number;
//   weight: number;
//   isProfileComplete?: boolean;
// };

// export type DailyMetricsInput = DailyMetricsRow;

// const DATABASE_NAME = 'vyana-health.db';

// let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

// async function getDatabase() {
//   if (!databasePromise) {
//     databasePromise = SQLite.openDatabaseAsync(DATABASE_NAME);
//   }

//   return databasePromise;
// }

// function toBoolean(value: number | null | undefined) {
//   return value === 1;
// }

// function getTodayDateKey(date = new Date()) {
//   return date.toISOString().slice(0, 10);
// }

// function mapDailyMetricsRow(row: DailyMetricsRow | null | undefined): DailyMetrics | null {
//   if (!row) {
//     return null;
//   }

//   return {
//     date: row.date,
//     steps: row.steps,
//     caloriesBurnt: row.calories_burnt,
//     proteinGrams: row.protein_grams,
//     sleepHours: row.sleep_hours,
//   };
// }

// export async function initializeDatabase() {
//   const database = await getDatabase();

//   await database.execAsync(`
//     PRAGMA journal_mode = WAL;

//     CREATE TABLE IF NOT EXISTS UserProfile (
//       id INTEGER PRIMARY KEY NOT NULL,
//       name TEXT NOT NULL DEFAULT '',
//       age INTEGER NOT NULL DEFAULT 0,
//       height REAL NOT NULL DEFAULT 0,
//       weight REAL NOT NULL DEFAULT 0,
//       isProfileComplete INTEGER NOT NULL DEFAULT 0
//     );

//     CREATE TABLE IF NOT EXISTS DailyMetrics (
//       date TEXT PRIMARY KEY NOT NULL,
//       steps INTEGER NOT NULL DEFAULT 0,
//       calories_burnt INTEGER NOT NULL DEFAULT 0,
//       protein_grams REAL NOT NULL DEFAULT 0,
//       sleep_hours REAL NOT NULL DEFAULT 0
//     );
//   `);

//   const existingProfile = await database.getFirstAsync<{ id: number }>('SELECT id FROM UserProfile WHERE id = 1 LIMIT 1');

//   if (!existingProfile) {
//     await database.runAsync(
//       `INSERT INTO UserProfile (id, name, age, height, weight, isProfileComplete)
//        VALUES (1, '', 0, 0, 0, 0)`,
//     );
//   }

//   return database;
// }

// export async function getUserProfile() {
//   const database = await initializeDatabase();
//   const profile = await database.getFirstAsync<UserProfileRow>('SELECT * FROM UserProfile WHERE id = 1 LIMIT 1');

//   if (!profile) {
//     return null;
//   }

//   return {
//     id: profile.id,
//     name: profile.name,
//     age: profile.age,
//     height: profile.height,
//     weight: profile.weight,
//     isProfileComplete: toBoolean(profile.isProfileComplete),
//   };
// }

// export async function isProfileComplete() {
//   const profile = await getUserProfile();
//   return Boolean(profile?.isProfileComplete);
// }

// export async function saveUserProfile(input: UserProfileInput) {
//   const database = await initializeDatabase();
//   await database.runAsync(
//     `INSERT INTO UserProfile (id, name, age, height, weight, isProfileComplete)
//      VALUES (1, ?, ?, ?, ?, ?)
//      ON CONFLICT(id) DO UPDATE SET
//        name = excluded.name,
//        age = excluded.age,
//        height = excluded.height,
//        weight = excluded.weight,
//        isProfileComplete = excluded.isProfileComplete`,
//     [input.name, input.age, input.height, input.weight, input.isProfileComplete === false ? 0 : 1],
//   );
// }

// export async function saveDailyMetrics(input: DailyMetricsInput) {
//   const database = await initializeDatabase();

//   await database.runAsync(
//     `INSERT INTO DailyMetrics (date, steps, calories_burnt, protein_grams, sleep_hours)
//      VALUES (?, ?, ?, ?, ?)
//      ON CONFLICT(date) DO UPDATE SET
//        steps = excluded.steps,
//        calories_burnt = excluded.calories_burnt,
//        protein_grams = excluded.protein_grams,
//        sleep_hours = excluded.sleep_hours`,
//     [input.date, input.steps, input.calories_burnt, input.protein_grams, input.sleep_hours],
//   );
// }

// export async function getOrCreateTodayMetrics(date = getTodayDateKey()) {
//   const existing = await getDailyMetrics(date);

//   if (existing) {
//     return mapDailyMetricsRow(existing);
//   }

//   const emptyRow: DailyMetricsInput = {
//     date,
//     steps: 0,
//     calories_burnt: 0,
//     protein_grams: 0,
//     sleep_hours: 0,
//   };

//   await saveDailyMetrics(emptyRow);

//   return mapDailyMetricsRow(emptyRow);
// }

// export async function updateTodayMetrics(patch: Partial<Omit<DailyMetricsInput, 'date'>> & { date?: string }) {
//   const date = patch.date ?? getTodayDateKey();
//   const current = (await getDailyMetrics(date)) ?? {
//     date,
//     steps: 0,
//     calories_burnt: 0,
//     protein_grams: 0,
//     sleep_hours: 0,
//   };

//   const nextMetrics: DailyMetricsInput = {
//     date,
//     steps: patch.steps ?? current.steps,
//     calories_burnt: patch.calories_burnt ?? current.calories_burnt,
//     protein_grams: patch.protein_grams ?? current.protein_grams,
//     sleep_hours: patch.sleep_hours ?? current.sleep_hours,
//   };

//   await saveDailyMetrics(nextMetrics);

//   return mapDailyMetricsRow(nextMetrics);
// }

// export async function getDailyMetrics(date: string) {
//   const database = await initializeDatabase();
//   return database.getFirstAsync<DailyMetricsRow>('SELECT * FROM DailyMetrics WHERE date = ? LIMIT 1', [date]);
// }

// export async function getLatestDailyMetrics() {
//   const database = await initializeDatabase();
//   return database.getFirstAsync<DailyMetricsRow>('SELECT * FROM DailyMetrics ORDER BY date DESC LIMIT 1');
// }

// export async function getLatestDailyMetricsView() {
//   const row = await getLatestDailyMetrics();
//   return mapDailyMetricsRow(row);
// }
// export async function getWeeklyMetrics() {
//   const database = await initializeDatabase();
//   // Fetch the last 7 entries, ordered by date descending (newest first)
//   const rows = await database.getAllAsync<DailyMetricsRow>(
//     'SELECT * FROM DailyMetrics ORDER BY date DESC LIMIT 7'
//   );
  
//   // Map the DB rows to our JS object, then reverse it so the graph displays left-to-right (oldest to newest)
//   return rows.map(mapDailyMetricsRow).reverse();
// }

import * as SQLite from 'expo-sqlite';

import { normalizeActivity, normalizeGoal } from '../constants/profileOptions';
import type { WorkoutPlan } from '../data/workoutPlans';
import type {
  RepeatRule,
  RoutinePeriod,
  RoutineTask,
  SavedExerciseEntry,
  SavedWorkoutSession,
  WorkoutEntry,
} from '../types/models';
import { toLocalDateKey } from '../utils/date';

export type UserProfileRow = {
  id: number;
  name: string;
  age: number;
  gender: string;
  unitSystem: string;
  height: number;
  weight: number;
  activityLevel: string;
  goal: string;
  imageUri: string | null;
  stepGoal: number;
  calorieGoal: number;
  proteinGoal: number;
  sleepGoal: number;
  isProfileComplete: number;
};

export type DailyMetricsRow = {
  date: string;
  steps: number;
  calories_burnt: number;
  protein_grams: number;
  sleep_hours: number;
};

export type DailyMetrics = {
  date: string;
  steps: number;
  caloriesBurnt: number;
  proteinGrams: number;
  sleepHours: number;
};

export type UserProfileInput = {
  name: string;
  age: number;
  gender: string;
  unitSystem: string;
  height: number;
  weight: number;
  activityLevel: string;
  goal: string;
  imageUri?: string | null;
  stepGoal?: number;
  calorieGoal?: number;
  proteinGoal?: number;
  sleepGoal?: number;
  isProfileComplete?: boolean;
};

export type DailyMetricsInput = DailyMetricsRow;

const DATABASE_NAME = 'vyana-health-v2.db';

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDatabase() {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(DATABASE_NAME);
  }

  return databasePromise;
}

function toBoolean(value: number | null | undefined) {
  return value === 1;
}

function getTodayDateKey(date = new Date()) {
  return toLocalDateKey(date);
}

function mapDailyMetricsRow(row: DailyMetricsRow | null | undefined): DailyMetrics | null {
  if (!row) {
    return null;
  }

  return {
    date: row.date,
    steps: row.steps,
    caloriesBurnt: row.calories_burnt,
    proteinGrams: row.protein_grams,
    sleepHours: row.sleep_hours,
  };
}

export async function initializeDatabase() {
  const database = await getDatabase();

  await database.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS UserProfile (
      id INTEGER PRIMARY KEY NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      age INTEGER NOT NULL DEFAULT 0,
      gender TEXT NOT NULL DEFAULT 'male',
      unitSystem TEXT NOT NULL DEFAULT 'metric',
      height REAL NOT NULL DEFAULT 0,
      weight REAL NOT NULL DEFAULT 0,
      activityLevel TEXT NOT NULL DEFAULT 'moderate',
      goal TEXT NOT NULL DEFAULT 'muscle',
      imageUri TEXT,
      stepGoal INTEGER NOT NULL DEFAULT 0,
      calorieGoal INTEGER NOT NULL DEFAULT 0,
      proteinGoal INTEGER NOT NULL DEFAULT 0,
      sleepGoal INTEGER NOT NULL DEFAULT 0,
      isProfileComplete INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS DailyMetrics (
      date TEXT PRIMARY KEY NOT NULL,
      steps INTEGER NOT NULL DEFAULT 0,
      calories_burnt INTEGER NOT NULL DEFAULT 0,
      protein_grams REAL NOT NULL DEFAULT 0,
      sleep_hours REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS MealLog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      meal_name TEXT NOT NULL,
      protein_grams REAL NOT NULL,
      logged_at TEXT NOT NULL,
      date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS SleepLog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sleep_hours REAL NOT NULL,
      date TEXT NOT NULL,
      logged_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS MeditationLog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      duration_minutes INTEGER NOT NULL,
      mood TEXT NOT NULL DEFAULT 'good',
      date TEXT NOT NULL,
      completed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS RoutineTask (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'morning',
      completed INTEGER NOT NULL DEFAULT 0,
      time TEXT NOT NULL DEFAULT '',
      recurring_daily INTEGER NOT NULL DEFAULT 0,
      date TEXT NOT NULL,
      notes TEXT,
      notification_id TEXT,
      reminder_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS UserMemory (
      key TEXT PRIMARY KEY NOT NULL,
      label TEXT NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- One row per exercise in a finished workout; the Gym shows the last one as "previous".
    CREATE TABLE IF NOT EXISTS WorkoutLog (
      id TEXT PRIMARY KEY NOT NULL,
      workout_type TEXT NOT NULL,
      exercise_name TEXT NOT NULL,
      sets INTEGER NOT NULL,
      reps REAL NOT NULL,
      weight REAL NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS SavedWorkout (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      date TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL,
      total_volume REAL NOT NULL,
      exercises TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- Every finished workout (Saved Workouts holds only the ones the user chose to keep).
    CREATE TABLE IF NOT EXISTS WorkoutSession (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      date TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL,
      total_volume REAL NOT NULL,
      exercises TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- Plans the user made, stored whole as JSON (days and exercises nest).
    CREATE TABLE IF NOT EXISTS CustomWorkoutPlan (
      id TEXT PRIMARY KEY NOT NULL,
      plan TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Ready-made plans the user saved to My Routines.
    CREATE TABLE IF NOT EXISTS SavedWorkoutPlan (
      plan_id TEXT PRIMARY KEY NOT NULL,
      saved_at TEXT NOT NULL
    );

    -- Small app state saved as JSON: the workout in progress, Gym settings.
    CREATE TABLE IF NOT EXISTS KeyValue (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS WaterLog (
      date TEXT PRIMARY KEY NOT NULL,
      glasses INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
  `);

  // Migration: add goal columns for users upgrading from older schema
  const goalColumns = ['stepGoal', 'calorieGoal', 'proteinGoal', 'sleepGoal'];
  for (const col of goalColumns) {
    try {
      await database.runAsync(
        `ALTER TABLE UserProfile ADD COLUMN ${col} INTEGER NOT NULL DEFAULT 0`
      );
    } catch {
      // Column already exists — safe to ignore
    }
  }

  // Migration: repeating tasks and reminders (tasks saved before these existed keep working).
  const routineColumns = ['repeat TEXT', 'completed_dates TEXT', 'remind INTEGER NOT NULL DEFAULT 0'];
  for (const column of routineColumns) {
    try {
      await database.runAsync(`ALTER TABLE RoutineTask ADD COLUMN ${column}`);
    } catch {
      // Column already exists — safe to ignore
    }
  }

  // Migration: full nutrition for meals logged from chat (older entries hold name + protein only).
  const mealColumns = [
    'grams REAL',
    'calories REAL',
    'carbs_grams REAL',
    'fat_grams REAL',
    'fibre_grams REAL',
    'meal_type TEXT',
    'source TEXT',
  ];
  for (const column of mealColumns) {
    try {
      await database.runAsync(`ALTER TABLE MealLog ADD COLUMN ${column}`);
    } catch {
      // Column already exists — safe to ignore
    }
  }

  // Migration: which plan day a workout was, for "Continue: Day 2" in the Gym.
  for (const table of ['WorkoutSession', 'SavedWorkout']) {
    for (const column of ['plan_id TEXT', 'plan_day INTEGER']) {
      try {
        await database.runAsync(`ALTER TABLE ${table} ADD COLUMN ${column}`);
      } catch {
        // Column already exists — safe to ignore
      }
    }
  }

  // Migration: workout history started as Saved Workouts only. Copy those in once, so
  // history and stats keep the workouts finished before WorkoutSession existed.
  const historyCopied = await database.getFirstAsync<{ key: string }>(`SELECT key FROM KeyValue WHERE key = 'migration.workoutSessions'`);
  if (!historyCopied) {
    await database.runAsync(
      `INSERT OR IGNORE INTO WorkoutSession (id, name, date, duration_seconds, total_volume, exercises, created_at)
       SELECT id, name, date, duration_seconds, total_volume, exercises, created_at FROM SavedWorkout`,
    );
    await database.runAsync(
      `INSERT OR REPLACE INTO KeyValue (key, value, updated_at) VALUES ('migration.workoutSessions', 'true', ?)`,
      [new Date().toISOString()],
    );
  }

  const existingProfile = await database.getFirstAsync<{ id: number }>('SELECT id FROM UserProfile WHERE id = 1 LIMIT 1');

  if (!existingProfile) {
    await database.runAsync(
      `INSERT INTO UserProfile (id, name, age, gender, unitSystem, height, weight, activityLevel, goal, imageUri, stepGoal, calorieGoal, proteinGoal, sleepGoal, isProfileComplete)
       VALUES (1, '', 0, 'male', 'metric', 0, 0, 'moderate', 'muscle', NULL, 0, 0, 0, 0, 0)`,
    );
  }

  return database;
}

export async function getUserProfile() {
  const database = await initializeDatabase();
  const profile = await database.getFirstAsync<UserProfileRow>('SELECT * FROM UserProfile WHERE id = 1 LIMIT 1');

  if (!profile) {
    return null;
  }

  return {
    id: profile.id,
    name: profile.name,
    age: profile.age,
    gender: profile.gender,
    unitSystem: profile.unitSystem,
    height: profile.height,
    weight: profile.weight,
    activityLevel: normalizeActivity(profile.activityLevel),
    goal: normalizeGoal(profile.goal),
    imageUri: profile.imageUri,
    stepGoal: profile.stepGoal ?? 0,
    calorieGoal: profile.calorieGoal ?? 0,
    proteinGoal: profile.proteinGoal ?? 0,
    sleepGoal: profile.sleepGoal ?? 0,
    isProfileComplete: toBoolean(profile.isProfileComplete),
  };
}

export async function isProfileComplete() {
  const profile = await getUserProfile();
  return Boolean(profile?.isProfileComplete);
}

export async function saveUserProfile(input: UserProfileInput) {
  const database = await initializeDatabase();
  await database.runAsync(
    `INSERT INTO UserProfile (id, name, age, gender, unitSystem, height, weight, activityLevel, goal, imageUri, stepGoal, calorieGoal, proteinGoal, sleepGoal, isProfileComplete)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       age = excluded.age,
       gender = excluded.gender,
       unitSystem = excluded.unitSystem,
       height = excluded.height,
       weight = excluded.weight,
       activityLevel = excluded.activityLevel,
       goal = excluded.goal,
       imageUri = excluded.imageUri,
       stepGoal = excluded.stepGoal,
       calorieGoal = excluded.calorieGoal,
       proteinGoal = excluded.proteinGoal,
       sleepGoal = excluded.sleepGoal,
       isProfileComplete = excluded.isProfileComplete`,
    [
      input.name, 
      input.age, 
      input.gender, 
      input.unitSystem, 
      input.height, 
      input.weight, 
      input.activityLevel, 
      input.goal, 
      input.imageUri ?? null,
      input.stepGoal ?? 0,
      input.calorieGoal ?? 0,
      input.proteinGoal ?? 0,
      input.sleepGoal ?? 0,
      input.isProfileComplete === false ? 0 : 1
    ],
  );
}

export type GoalPatch = Partial<Record<'stepGoal' | 'calorieGoal' | 'proteinGoal' | 'sleepGoal', number>>;

const GOAL_COLUMNS = ['stepGoal', 'calorieGoal', 'proteinGoal', 'sleepGoal'] as const;

/** Saves only the daily goals given, leaving the rest of the profile as it is. */
export async function saveUserGoals(goals: GoalPatch): Promise<void> {
  const columns = GOAL_COLUMNS.filter((column) => Number.isFinite(goals[column]));
  if (columns.length === 0) return;

  const database = await initializeDatabase();
  // Column names come from the fixed list above; values are bound parameters.
  await database.runAsync(
    `UPDATE UserProfile SET ${columns.map((column) => `${column} = ?`).join(', ')} WHERE id = 1`,
    columns.map((column) => goals[column] as number),
  );
}

export async function saveDailyMetrics(input: DailyMetricsInput) {
  const database = await initializeDatabase();

  await database.runAsync(
    `INSERT INTO DailyMetrics (date, steps, calories_burnt, protein_grams, sleep_hours)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET
       steps = excluded.steps,
       calories_burnt = excluded.calories_burnt,
       protein_grams = excluded.protein_grams,
       sleep_hours = excluded.sleep_hours`,
    [input.date, input.steps, input.calories_burnt, input.protein_grams, input.sleep_hours],
  );
}

export async function getOrCreateTodayMetrics(date = getTodayDateKey()) {
  const existing = await getDailyMetrics(date);

  if (existing) {
    return mapDailyMetricsRow(existing);
  }

  const emptyRow: DailyMetricsInput = {
    date,
    steps: 0,
    calories_burnt: 0,
    protein_grams: 0,
    sleep_hours: 0,
  };

  await saveDailyMetrics(emptyRow);

  return mapDailyMetricsRow(emptyRow);
}

export async function updateTodayMetrics(patch: Partial<Omit<DailyMetricsInput, 'date'>> & { date?: string }) {
  const date = patch.date ?? getTodayDateKey();
  const current = (await getDailyMetrics(date)) ?? {
    date,
    steps: 0,
    calories_burnt: 0,
    protein_grams: 0,
    sleep_hours: 0,
  };

  const nextMetrics: DailyMetricsInput = {
    date,
    steps: patch.steps ?? current.steps,
    calories_burnt: patch.calories_burnt ?? current.calories_burnt,
    protein_grams: patch.protein_grams ?? current.protein_grams,
    sleep_hours: patch.sleep_hours ?? current.sleep_hours,
  };

  await saveDailyMetrics(nextMetrics);

  return mapDailyMetricsRow(nextMetrics);
}

export async function getDailyMetrics(date: string) {
  const database = await initializeDatabase();
  return database.getFirstAsync<DailyMetricsRow>('SELECT * FROM DailyMetrics WHERE date = ? LIMIT 1', [date]);
}

export async function getLatestDailyMetrics() {
  const database = await initializeDatabase();
  return database.getFirstAsync<DailyMetricsRow>('SELECT * FROM DailyMetrics ORDER BY date DESC LIMIT 1');
}

export async function getLatestDailyMetricsView() {
  const row = await getLatestDailyMetrics();
  return mapDailyMetricsRow(row);
}

export async function getWeeklyMetrics() {
  const database = await initializeDatabase();
  // Fetch the last 7 entries, ordered by date descending (newest first)
  const rows = await database.getAllAsync<DailyMetricsRow>(
    'SELECT * FROM DailyMetrics ORDER BY date DESC LIMIT 7'
  );
  
  // Map the DB rows to our JS object, then reverse it so the graph displays left-to-right (oldest to newest)
  return rows.map(mapDailyMetricsRow).reverse();
}


// --- MealLog ---

export type MealType = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export type MealLogEntry = {
  id: number;
  meal_name: string;
  protein_grams: number;
  logged_at: string;
  date: string;
  /** The rest is only set for meals logged from chat. */
  grams?: number | null;
  calories?: number | null;
  carbs_grams?: number | null;
  fat_grams?: number | null;
  fibre_grams?: number | null;
  meal_type?: MealType | null;
  /** 'table' (USDA food table), 'estimate' (AI estimate) or null (typed in by hand). */
  source?: string | null;
};

export type MealDetails = {
  grams?: number | null;
  calories?: number;
  carbsGrams?: number;
  fatGrams?: number;
  fibreGrams?: number;
  mealType?: MealType;
  source?: 'table' | 'estimate';
};

/** Returns the new entry's id (so it can be undone). */
export async function insertMealLog(
  mealName: string,
  proteinGrams: number,
  date?: string,
  details: MealDetails = {},
): Promise<number> {
  const db = await getDatabase();
  const dateKey = date ?? getTodayDateKey();
  const loggedAt = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO MealLog
       (meal_name, protein_grams, logged_at, date, grams, calories, carbs_grams, fat_grams, fibre_grams, meal_type, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      mealName,
      proteinGrams,
      loggedAt,
      dateKey,
      details.grams ?? null,
      details.calories ?? null,
      details.carbsGrams ?? null,
      details.fatGrams ?? null,
      details.fibreGrams ?? null,
      details.mealType ?? null,
      details.source ?? null,
    ],
  );
  return result.lastInsertRowId;
}

export async function getMealLogsByDate(date?: string): Promise<MealLogEntry[]> {
  const db = await getDatabase();
  const dateKey = date ?? getTodayDateKey();
  return db.getAllAsync<MealLogEntry>(
    `SELECT * FROM MealLog WHERE date = ? ORDER BY logged_at DESC`,
    [dateKey]
  );
}

export async function getLastBreakfast(beforeDate: string) {
  const db = await getDatabase();
  return db.getAllAsync<MealLogEntry>(
    `SELECT * FROM MealLog WHERE meal_type = 'breakfast'
       AND date = (SELECT MAX(date) FROM MealLog WHERE meal_type = 'breakfast' AND date < ?)
     ORDER BY id`, [beforeDate],
  );
}

export async function saveRepeatedBreakfast(items: MealLogEntry[], date: string) {
  const db = await getDatabase();
  if (!items.length || date !== getTodayDateKey()) throw new Error('Reopen breakfast for the current day.');
  const loggedAt = new Date().toISOString();
  db.withTransactionSync(() => {
    if (db.getFirstSync("SELECT id FROM MealLog WHERE date = ? AND meal_type = 'breakfast' LIMIT 1", [date])) {
      throw new Error('Breakfast is already logged for today.');
    }
    for (const item of items) {
      db.runSync(
        `INSERT INTO MealLog (meal_name, protein_grams, logged_at, date, grams, calories,
          carbs_grams, fat_grams, fibre_grams, meal_type, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'breakfast', ?)`,
        [item.meal_name, item.protein_grams, loggedAt, date, item.grams ?? null, item.calories ?? null,
          item.carbs_grams ?? null, item.fat_grams ?? null, item.fibre_grams ?? null, item.source ?? null],
      );
    }
    db.runSync(
      `INSERT INTO DailyMetrics (date, protein_grams)
       SELECT ?, SUM(protein_grams) FROM MealLog WHERE date = ?
       ON CONFLICT(date) DO UPDATE SET protein_grams = excluded.protein_grams`, [date, date],
    );
  });
}

export async function deleteMealLog(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM MealLog WHERE id = ?`, [id]);
}

// --- SleepLog ---

export type SleepLogEntry = {
  id: number;
  sleep_hours: number;
  date: string;
  logged_at: string;
};

/** Returns the new entry's id (so it can be undone). */
export async function insertSleepLog(
  sleepHours: number,
  date?: string
): Promise<number> {
  const db = await getDatabase();
  const dateKey = date ?? getTodayDateKey();
  const loggedAt = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO SleepLog (sleep_hours, logged_at, date) VALUES (?, ?, ?)`,
    [sleepHours, loggedAt, dateKey]
  );
  return result.lastInsertRowId;
}

export async function getSleepLogsByDate(date?: string): Promise<SleepLogEntry[]> {
  const db = await getDatabase();
  const dateKey = date ?? getTodayDateKey();
  return db.getAllAsync<SleepLogEntry>(
    `SELECT * FROM SleepLog WHERE date = ? ORDER BY logged_at DESC`,
    [dateKey]
  );
}

export async function getTotalSleepByDate(date?: string): Promise<number> {
  const db = await getDatabase();
  const dateKey = date ?? getTodayDateKey();
  const result = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(sleep_hours), 0) as total FROM SleepLog WHERE date = ?`,
    [dateKey]
  );
  return result?.total ?? 0;
}

// --- Protein History (past N days) ---

export type DailyProteinSummary = {
  date: string;
  totalGrams: number;
  meals: MealLogEntry[];
};

export async function getProteinHistory(days: number = 7): Promise<DailyProteinSummary[]> {
  const db = await getDatabase();
  const results: DailyProteinSummary[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateKey = getTodayDateKey(d);
    const meals = await db.getAllAsync<MealLogEntry>(
      `SELECT * FROM MealLog WHERE date = ? ORDER BY logged_at DESC`,
      [dateKey]
    );
    const totalGrams = meals.reduce((sum, m) => sum + m.protein_grams, 0);
    results.push({ date: dateKey, totalGrams, meals });
  }

  return results;
}

export async function deleteSleepLog(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM SleepLog WHERE id = ?`, [id]);
}

export async function getSleepLogsByDateWithId(date?: string): Promise<SleepLogEntry[]> {
  const db = await getDatabase();
  const dateKey = date ?? getTodayDateKey();
  return db.getAllAsync<SleepLogEntry>(
    `SELECT * FROM SleepLog WHERE date = ? ORDER BY logged_at DESC`,
    [dateKey]
  );
}


// --- MeditationLog ---

export type MeditationLogEntry = {
  id: number;
  duration_minutes: number;
  mood: string;
  date: string;
  completed_at: string;
};

export async function insertMeditationLog(
  durationMinutes: number,
  mood: string,
  date?: string
): Promise<void> {
  const db = await getDatabase();
  const dateKey = date ?? getTodayDateKey();
  const completedAt = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO MeditationLog (duration_minutes, mood, date, completed_at) VALUES (?, ?, ?, ?)`,
    [durationMinutes, mood, dateKey, completedAt]
  );
}

export async function getMeditationLogsByDate(date?: string): Promise<MeditationLogEntry[]> {
  const db = await getDatabase();
  const dateKey = date ?? getTodayDateKey();
  return db.getAllAsync<MeditationLogEntry>(
    `SELECT * FROM MeditationLog WHERE date = ? ORDER BY completed_at DESC`,
    [dateKey]
  );
}

export async function getMeditationHistory(days: number = 7): Promise<MeditationLogEntry[]> {
  const db = await getDatabase();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - (days - 1));
  const startKey = getTodayDateKey(startDate);
  return db.getAllAsync<MeditationLogEntry>(
    `SELECT * FROM MeditationLog WHERE date >= ? ORDER BY completed_at DESC`,
    [startKey]
  );
}

export async function getMeditationStats(days: number = 7): Promise<{
  totalSessions: number;
  totalMinutes: number;
  averageMinutes: number;
  mostCommonMood: string;
}> {
  const logs = await getMeditationHistory(days);
  const totalSessions = logs.length;
  const totalMinutes = logs.reduce((sum, l) => sum + l.duration_minutes, 0);
  const averageMinutes = totalSessions > 0 ? Math.round(totalMinutes / totalSessions) : 0;

  // Find most common mood
  const moodCounts: Record<string, number> = {};
  for (const log of logs) {
    moodCounts[log.mood] = (moodCounts[log.mood] ?? 0) + 1;
  }
  const mostCommonMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'good';

  return { totalSessions, totalMinutes, averageMinutes, mostCommonMood };
}

export async function deleteMeditationLog(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM MeditationLog WHERE id = ?`, [id]);
}

// --- RoutineTask ---

type RoutineTaskRow = {
  id: string;
  title: string;
  category: string;
  completed: number;
  time: string;
  recurring_daily: number;
  date: string;
  notes: string | null;
  /** JSON array of ids; older rows hold a single id. */
  notification_id: string | null;
  reminder_at: string | null;
  repeat: string | null;
  /** JSON array of YYYY-MM-DD. */
  completed_dates: string | null;
  remind: number | null;
};

function parseJsonArray(value: string | null): string[] | undefined {
  if (!value) return undefined;
  if (!value.startsWith('[')) return [value];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : undefined;
  } catch {
    return undefined;
  }
}

const REPEAT_RULES: RepeatRule[] = ['daily', 'weekdays', 'weekly', 'monthly'];

function mapRoutineTaskRow(row: RoutineTaskRow): RoutineTask {
  return {
    id: row.id,
    title: row.title,
    category: row.category as RoutinePeriod,
    completed: toBoolean(row.completed),
    time: row.time,
    recurringDaily: toBoolean(row.recurring_daily),
    date: row.date,
    notes: row.notes ?? undefined,
    repeat: REPEAT_RULES.includes(row.repeat as RepeatRule) ? (row.repeat as RepeatRule) : undefined,
    completedDates: parseJsonArray(row.completed_dates),
    remind: row.remind === 1,
    notificationIds: parseJsonArray(row.notification_id),
    reminderAt: row.reminder_at ?? undefined,
  };
}

export async function getRoutineTasks(): Promise<RoutineTask[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<RoutineTaskRow>(`SELECT * FROM RoutineTask ORDER BY created_at ASC`);
  return rows.map(mapRoutineTaskRow);
}

/** Inserts the task, or updates it if it already exists (keeping its created_at). */
export async function upsertRoutineTask(task: RoutineTask): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO RoutineTask
       (id, title, category, completed, time, recurring_daily, date, notes, notification_id, reminder_at,
        repeat, completed_dates, remind, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       category = excluded.category,
       completed = excluded.completed,
       time = excluded.time,
       recurring_daily = excluded.recurring_daily,
       date = excluded.date,
       notes = excluded.notes,
       notification_id = excluded.notification_id,
       reminder_at = excluded.reminder_at,
       repeat = excluded.repeat,
       completed_dates = excluded.completed_dates,
       remind = excluded.remind`,
    [
      task.id,
      task.title,
      task.category,
      task.completed ? 1 : 0,
      task.time,
      task.recurringDaily ? 1 : 0,
      task.date,
      task.notes ?? null,
      task.notificationIds?.length ? JSON.stringify(task.notificationIds) : null,
      task.reminderAt ?? null,
      task.repeat ?? null,
      task.completedDates?.length ? JSON.stringify(task.completedDates) : null,
      task.remind ? 1 : 0,
      new Date().toISOString(),
    ],
  );
}

export async function deleteRoutineTask(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM RoutineTask WHERE id = ?`, [id]);
}

// --- UserMemory ---
// Facts the user has told Vyana (diet, schedule, health notes...). The AI coach
// reads these as context; onboarding and Edit Profile write them.

export type UserMemoryEntry = {
  key: string;
  label: string;
  value: string;
};

export async function getUserMemories(): Promise<UserMemoryEntry[]> {
  const db = await getDatabase();
  return db.getAllAsync<UserMemoryEntry>(`SELECT key, label, value FROM UserMemory ORDER BY rowid ASC`);
}

/** Saves each entry; an empty value removes that memory. */
export async function saveUserMemories(entries: UserMemoryEntry[]): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  for (const entry of entries) {
    const value = entry.value.trim();
    if (!value) {
      await db.runAsync(`DELETE FROM UserMemory WHERE key = ?`, [entry.key]);
      continue;
    }
    await db.runAsync(
      `INSERT INTO UserMemory (key, label, value, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET label = excluded.label, value = excluded.value, updated_at = excluded.updated_at`,
      [entry.key, entry.label, value, now],
    );
  }
}

// --- Workouts ---
// Finished exercises (history), saved workout sessions, custom plans, saved ready-made plans.

type WorkoutLogRow = {
  id: string;
  workout_type: string;
  exercise_name: string;
  sets: number;
  reps: number;
  weight: number;
  notes: string;
  date: string;
};

/** Workout history, newest first. */
export async function getWorkoutLogs(): Promise<WorkoutEntry[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<WorkoutLogRow>(`SELECT * FROM WorkoutLog ORDER BY created_at DESC, rowid DESC`);
  return rows.map((row) => ({
    id: row.id,
    workoutType: row.workout_type,
    exerciseName: row.exercise_name,
    sets: row.sets,
    reps: row.reps,
    weight: row.weight,
    notes: row.notes,
    date: row.date,
  }));
}

export async function upsertWorkoutLog(entry: WorkoutEntry): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO WorkoutLog (id, workout_type, exercise_name, sets, reps, weight, notes, date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       workout_type = excluded.workout_type, exercise_name = excluded.exercise_name, sets = excluded.sets,
       reps = excluded.reps, weight = excluded.weight, notes = excluded.notes, date = excluded.date`,
    [entry.id, entry.workoutType, entry.exerciseName, entry.sets, entry.reps, entry.weight, entry.notes, entry.date, new Date().toISOString()],
  );
}

export async function deleteWorkoutLog(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM WorkoutLog WHERE id = ?`, [id]);
}

function parseJson<T>(value: string | null | undefined): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

type SavedWorkoutRow = {
  id: string;
  name: string;
  date: string;
  duration_seconds: number;
  total_volume: number;
  exercises: string;
  plan_id?: string | null;
  plan_day?: number | null;
};

// SavedWorkout (kept by the user) and WorkoutSession (every finished workout) share a shape.
type SessionTable = 'SavedWorkout' | 'WorkoutSession';

async function getSessions(table: SessionTable): Promise<SavedWorkoutSession[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<SavedWorkoutRow>(`SELECT * FROM ${table} ORDER BY created_at DESC, rowid DESC`);
  return rows.flatMap((row) => {
    const exercises = parseJson<SavedExerciseEntry[]>(row.exercises);
    if (!Array.isArray(exercises)) return [];
    const session: SavedWorkoutSession = { id: row.id, name: row.name, date: row.date, durationSeconds: row.duration_seconds, totalVolume: row.total_volume, exercises };
    if (row.plan_id) {
      session.planId = row.plan_id;
      session.planDay = row.plan_day ?? 0;
    }
    return [session];
  });
}

async function insertSession(table: SessionTable, workout: SavedWorkoutSession): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT OR REPLACE INTO ${table} (id, name, date, duration_seconds, total_volume, exercises, created_at, plan_id, plan_day)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      workout.id, workout.name, workout.date, workout.durationSeconds, workout.totalVolume, JSON.stringify(workout.exercises),
      new Date().toISOString(), workout.planId ?? null, workout.planId ? workout.planDay ?? 0 : null,
    ],
  );
}

async function deleteSession(table: SessionTable, id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, [id]);
}

/** Saved workouts, newest first. Rows that can't be read are skipped. */
export const getSavedWorkouts = () => getSessions('SavedWorkout');
export const insertSavedWorkout = (workout: SavedWorkoutSession) => insertSession('SavedWorkout', workout);
export const deleteSavedWorkout = (id: string) => deleteSession('SavedWorkout', id);

/** Every finished workout, newest first. Rows that can't be read are skipped. */
export const getWorkoutSessions = () => getSessions('WorkoutSession');
export const insertWorkoutSession = (workout: SavedWorkoutSession) => insertSession('WorkoutSession', workout);
export const deleteWorkoutSession = (id: string) => deleteSession('WorkoutSession', id);

/** Plans the user made, newest first. Rows that can't be read are skipped. */
export async function getCustomWorkoutPlans(): Promise<WorkoutPlan[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ plan: string }>(`SELECT plan FROM CustomWorkoutPlan ORDER BY created_at DESC, rowid DESC`);
  return rows.flatMap((row) => {
    const plan = parseJson<WorkoutPlan>(row.plan);
    return plan && typeof plan.id === 'string' && Array.isArray(plan.days) ? [plan] : [];
  });
}

export async function upsertCustomWorkoutPlan(plan: WorkoutPlan): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO CustomWorkoutPlan (id, plan, created_at, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET plan = excluded.plan, updated_at = excluded.updated_at`,
    [plan.id, JSON.stringify(plan), now, now],
  );
}

export async function deleteCustomWorkoutPlan(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM CustomWorkoutPlan WHERE id = ?`, [id]);
}

/** Ids of ready-made plans saved to My Routines, in the order they were saved. */
export async function getSavedPlanIds(): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ plan_id: string }>(`SELECT plan_id FROM SavedWorkoutPlan ORDER BY saved_at ASC, rowid ASC`);
  return rows.map((row) => row.plan_id);
}

export async function setPlanSaved(planId: string, saved: boolean): Promise<void> {
  const db = await getDatabase();
  if (saved) {
    await db.runAsync(`INSERT OR IGNORE INTO SavedWorkoutPlan (plan_id, saved_at) VALUES (?, ?)`, [planId, new Date().toISOString()]);
  } else {
    await db.runAsync(`DELETE FROM SavedWorkoutPlan WHERE plan_id = ?`, [planId]);
  }
}

// --- Key-value app state ---

/** A JSON value saved under a key, or null when there is none (or it can't be read). */
// ─── Water ────────────────────────────────────────────────────────────────────

/** Glasses of water drunk on a day (0 when nothing is logged). */
export async function getWaterGlasses(date = getTodayDateKey()): Promise<number> {
  const database = await initializeDatabase();
  const row = await database.getFirstAsync<{ glasses: number }>('SELECT glasses FROM WaterLog WHERE date = ? LIMIT 1', [date]);
  return row?.glasses ?? 0;
}

/** Sets the day's glasses of water (never below 0) and returns what was saved. */
export async function setWaterGlasses(glasses: number, date = getTodayDateKey()): Promise<number> {
  const value = Math.max(0, Math.min(40, Math.round(glasses)));
  const database = await initializeDatabase();
  await database.runAsync(
    'INSERT INTO WaterLog (date, glasses, updated_at) VALUES (?, ?, ?) ON CONFLICT(date) DO UPDATE SET glasses = excluded.glasses, updated_at = excluded.updated_at',
    [date, value, new Date().toISOString()],
  );
  return value;
}

export async function getStoredJson<T>(key: string): Promise<T | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(`SELECT value FROM KeyValue WHERE key = ?`, [key]);
  return parseJson<T>(row?.value);
}

/** Saves a JSON value under a key; null removes it. */
export async function setStoredJson(key: string, value: unknown): Promise<void> {
  const db = await getDatabase();
  if (value === null || value === undefined) {
    await db.runAsync(`DELETE FROM KeyValue WHERE key = ?`, [key]);
    return;
  }
  await db.runAsync(
    `INSERT INTO KeyValue (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, JSON.stringify(value), new Date().toISOString()],
  );
}
