import { create } from 'zustand';

import type { MealEntry } from '../types/models';
import { seedMeals } from '../utils/mockData';

type NutritionState = {
  meals: MealEntry[];
  addMeal: (meal: MealEntry) => void;
  updateMeal: (id: string, patch: Partial<MealEntry>) => void;
  deleteMeal: (id: string) => void;
  toggleFavorite: (id: string) => void;
};

export const useNutritionStore = create<NutritionState>((set) => ({
  meals: seedMeals,
  addMeal: (meal) => set((state) => ({ meals: [meal, ...state.meals] })),
  updateMeal: (id, patch) =>
    set((state) => ({
      meals: state.meals.map((meal) => (meal.id === id ? { ...meal, ...patch } : meal)),
    })),
  deleteMeal: (id) => set((state) => ({ meals: state.meals.filter((meal) => meal.id !== id) })),
  toggleFavorite: (id) =>
    set((state) => ({
      meals: state.meals.map((meal) =>
        meal.id === id ? { ...meal, favorite: !meal.favorite } : meal,
      ),
    })),
}));
