import { create } from 'zustand';

import type { RoutineTask } from '../types/models';
import { seedRoutineTasks } from '../utils/mockData';

type RoutineState = {
  tasks: RoutineTask[];
  addTask: (task: RoutineTask) => void;
  updateTask: (id: string, patch: Partial<RoutineTask>) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;
};

export const useRoutineStore = create<RoutineState>((set) => ({
  tasks: seedRoutineTasks,
  addTask: (task) => set((state) => ({ tasks: [task, ...state.tasks] })),
  updateTask: (id, patch) =>
    set((state) => ({
      tasks: state.tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)),
    })),
  deleteTask: (id) => set((state) => ({ tasks: state.tasks.filter((task) => task.id !== id) })),
  toggleTask: (id) =>
    set((state) => ({
      tasks: state.tasks.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      ),
    })),
}));
