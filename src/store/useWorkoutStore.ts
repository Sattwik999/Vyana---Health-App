import { create } from 'zustand';

import {
  deleteWorkoutLog,
  deleteWorkoutSession,
  getWorkoutLogs,
  getWorkoutSessions,
  insertWorkoutSession,
  upsertWorkoutLog,
} from '../services/offlineDatabase';
import type { SavedWorkoutSession, WorkoutEntry } from '../types/models';
import { createWriteQueue } from './writeQueue';

/**
 * Workout history: one entry per exercise in a finished workout (for "last time" values),
 * and every finished workout as a whole session (for history and stats). Newest first.
 */
type WorkoutState = {
  workouts: WorkoutEntry[];
  sessions: SavedWorkoutSession[];
  /** Loads the history from SQLite. Called once at startup. */
  loadWorkouts: () => Promise<void>;
  addSession: (session: SavedWorkoutSession) => void;
  deleteSession: (id: string) => void;
  addWorkout: (workout: WorkoutEntry) => void;
  updateWorkout: (id: string, patch: Partial<WorkoutEntry>) => void;
  deleteWorkout: (id: string) => void;
};

export const workoutWrites = createWriteQueue('workout history');

/**
 * Newest day first; on the same day, the most recently added first. "Last time" and the next
 * plan day read the top of the list, and a workout logged from the chat can be for an earlier day.
 */
const newestFirst = <T extends { date: string }>(items: T[]) => [...items].sort((a, b) => b.date.localeCompare(a.date));

/** Adds `item` above everything from its day or earlier. */
function insertByDate<T extends { date: string }>(items: T[], item: T): T[] {
  const index = items.findIndex((existing) => existing.date <= item.date);
  return index === -1 ? [...items, item] : [...items.slice(0, index), item, ...items.slice(index)];
}

export const useWorkoutStore = create<WorkoutState>((set, get) => ({
  workouts: [],
  sessions: [],
  loadWorkouts: async () => {
    try {
      const [saved, sessions] = await Promise.all([getWorkoutLogs(), getWorkoutSessions()]);
      set((state) => {
        const ids = new Set(saved.map((w) => w.id));
        const sessionIds = new Set(sessions.map((s) => s.id));
        return {
          workouts: newestFirst([...state.workouts.filter((w) => !ids.has(w.id)), ...saved]),
          sessions: newestFirst([...state.sessions.filter((s) => !sessionIds.has(s.id)), ...sessions]),
        };
      });
    } catch (error) {
      console.warn('Could not load workout history', error);
    }
  },
  addSession: (session) => {
    set((state) => ({ sessions: insertByDate(state.sessions, session) }));
    workoutWrites.run(() => insertWorkoutSession(session));
  },
  deleteSession: (id) => {
    set((state) => ({ sessions: state.sessions.filter((s) => s.id !== id) }));
    workoutWrites.run(() => deleteWorkoutSession(id));
  },
  addWorkout: (workout) => {
    set((state) => ({ workouts: insertByDate(state.workouts, workout) }));
    workoutWrites.run(() => upsertWorkoutLog(workout));
  },
  updateWorkout: (id, patch) => {
    set((state) => ({
      workouts: state.workouts.map((workout) => (workout.id === id ? { ...workout, ...patch } : workout)),
    }));
    const updated = get().workouts.find((w) => w.id === id);
    if (updated) workoutWrites.run(() => upsertWorkoutLog(updated));
  },
  deleteWorkout: (id) => {
    set((state) => ({ workouts: state.workouts.filter((workout) => workout.id !== id) }));
    workoutWrites.run(() => deleteWorkoutLog(id));
  },
}));
