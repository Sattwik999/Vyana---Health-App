import { create } from 'zustand';

import { deleteRoutineTask, getRoutineTasks, upsertRoutineTask } from '../services/offlineDatabase';
import type { RoutineTask } from '../types/models';

type RoutineState = {
  tasks: RoutineTask[];
  /** Loads saved tasks from SQLite. Called once at startup. */
  loadTasks: () => Promise<void>;
  addTask: (task: RoutineTask) => void;
  updateTask: (id: string, patch: Partial<RoutineTask>) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;
};

// The UI updates straight away; saving to SQLite happens in the background,
// one write at a time, so quick taps (like toggling twice) land in order.
let pendingWrite: Promise<void> = Promise.resolve();

function persist(write: () => Promise<void>) {
  pendingWrite = pendingWrite.then(write).catch((error) => {
    console.warn('Could not save routine task', error);
  });
}

export const useRoutineStore = create<RoutineState>((set, get) => {
  function saveTask(id: string) {
    const task = get().tasks.find((t) => t.id === id);
    if (task) persist(() => upsertRoutineTask(task));
  }

  return {
    tasks: [],

    loadTasks: async () => {
      try {
        const saved = await getRoutineTasks();
        set((state) => {
          // Keep anything added while loading; for everything else the saved copy wins.
          const savedIds = new Set(saved.map((t) => t.id));
          return { tasks: [...saved, ...state.tasks.filter((t) => !savedIds.has(t.id))] };
        });
      } catch (error) {
        console.warn('Could not load routine tasks', error);
      }
    },

    addTask: (task) => {
      set((state) => ({ tasks: [task, ...state.tasks] }));
      persist(() => upsertRoutineTask(task));
    },

    updateTask: (id, patch) => {
      set((state) => ({
        tasks: state.tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)),
      }));
      saveTask(id);
    },

    deleteTask: (id) => {
      set((state) => ({ tasks: state.tasks.filter((task) => task.id !== id) }));
      persist(() => deleteRoutineTask(id));
    },

    toggleTask: (id) => {
      set((state) => ({
        tasks: state.tasks.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task)),
      }));
      saveTask(id);
    },
  };
});
