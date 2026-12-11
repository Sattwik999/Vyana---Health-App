import type { MealLogEntry } from '../offlineDatabase';
import { describeAmount } from './foodLookup';
import { FOOD_UNITS, type FoodUnit } from './types';

export function breakfastPortion(entry: MealLogEntry): { name: string; amount: number; unit: FoodUnit } {
  // Existing food logs keep the original unit in the final parentheses.
  const match = /^(.*) \((?:×([\d.]+)|([\d.]+) ([a-z]+))(?:, (?:[\d.]+ g|estimated))?\)$/.exec(entry.meal_name);
  if (match) {
    const amount = Number(match[2] ?? match[3]);
    const unit = match[2] ? 'piece' : FOOD_UNITS.find((u) => match[4] === u || match[4] === u + 's');
    if (unit && amount > 0) return { name: match[1], amount, unit };
  }
  return entry.grams && entry.grams > 0
    ? { name: entry.meal_name, amount: entry.grams, unit: 'g' }
    : { name: entry.meal_name, amount: 1, unit: 'serving' };
}

export function resizeBreakfast(entry: MealLogEntry, amount: number): MealLogEntry {
  const portion = breakfastPortion(entry);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter a positive portion.');
  if (amount === portion.amount) return entry;
  const scale = amount / portion.amount;
  const scaled = (value: number) => Math.round(value * scale * 10) / 10;
  const optional = (value?: number | null) => value == null ? null : scaled(value);
  const grams = optional(entry.grams);
  const suffix = entry.source === 'estimate' ? ', estimated' :
    grams !== null && portion.unit !== 'g' && portion.unit !== 'ml' ? `, ${grams} g` : '';
  return {
    ...entry,
    meal_name: `${portion.name} (${describeAmount(amount, portion.unit)}${suffix})`,
    grams,
    calories: entry.calories == null ? null : Math.round(entry.calories * scale),
    protein_grams: scaled(entry.protein_grams),
    carbs_grams: optional(entry.carbs_grams),
    fat_grams: optional(entry.fat_grams),
    fibre_grams: optional(entry.fibre_grams),
  };
}
