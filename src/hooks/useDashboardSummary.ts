import { useMemo } from 'react';

import { useNutritionStore } from '../store/useNutritionStore';
import { useRoutineStore } from '../store/useRoutineStore';
import { useWellnessStore } from '../store/useWellnessStore';

export function useDashboardSummary() {
  const tasks = useRoutineStore((state) => state.tasks);
  const meals = useNutritionStore((state) => state.meals);
  const dailyStats = useWellnessStore((state) => state.dailyStats);

  return useMemo(() => {
    const completedTasks = tasks.filter((task) => task.completed).length;
    const favoriteMeals = meals.filter((meal) => meal.favorite).length;

    return {
      tasks,
      meals,
      dailyStats,
      completedTasks,
      favoriteMeals,
      totalTasks: tasks.length,
      totalMeals: meals.length,
    };
  }, [dailyStats, meals, tasks]);
}
