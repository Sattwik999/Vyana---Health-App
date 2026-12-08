/** Units people log food in. Weight and volume units convert directly; the rest use portion sizes. */
export const FOOD_UNITS = [
  'g', 'kg', 'ml', 'l',
  'piece', 'cup', 'katori', 'bowl', 'glass', 'plate', 'slice', 'tbsp', 'tsp', 'serving', 'handful', 'scoop', 'packet', 'can',
] as const;

export type FoodUnit = (typeof FOOD_UNITS)[number];

export type Nutrients = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
};

export type FoodEntry = {
  key: string;
  /** Name shown in the app. */
  name: string;
  /** The USDA food it comes from, as USDA names it. */
  usda: string;
  /** Where the numbers come from, e.g. "USDA SR Legacy, FDC 168878". */
  source: string;
  per100g: Nutrients;
  /** Words people use for this food (lower case), including Indian names. */
  aliases: string[];
  /** Grams in one unit of this food (1 roti, 1 katori, 1 cup...). */
  portions: Partial<Record<FoodUnit, number>>;
  /** Grams per millilitre, for liquids logged in ml or l. */
  mlToG?: number;
};
