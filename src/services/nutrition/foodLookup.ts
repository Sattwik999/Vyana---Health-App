import { FOOD_TABLE } from '../../data/foodTable';
import type { FoodEntry, FoodUnit, Nutrients } from './types';

/**
 * Turns what people say ("2 rotis", "250 g rice", "a katori of dal") into
 * grams and nutrition, using the on-phone food table. The AI model only reads
 * the sentence; the numbers always come from here, so the same input always
 * gives the same result.
 */

// Words that describe a food without changing what it is.
const FILLER = new Set([
  'a', 'an', 'the', 'of', 'some', 'my', 'with', 'and', 'fresh', 'hot', 'cold', 'warm', 'plain', 'homemade', 'home', 'made',
  'cooked', 'boiled', 'steamed', 'small', 'medium', 'large', 'big', 'little', 'piece', 'bowl', 'katori', 'glass', 'cup', 'plate',
  'veg',
  // Units and amounts, in case they end up in the name ("250 gm of rice").
  'g', 'gm', 'gram', 'kg', 'ml', 'l', 'litre', 'liter', 'spoon', 'teaspoon', 'tablespoon', 'tbsp', 'tsp', 'slice', 'scoop',
  'handful', 'serving', 'packet', 'half', 'full',
  // "ate", "had" and "now" from the user's sentence.
  'ate', 'eaten', 'had', 'drank', 'now', 'today',
]);

function singular(word: string) {
  if (word.length <= 3 || word.endsWith('ss')) return word;
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.endsWith('oes')) return word.slice(0, -2);
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

function toWords(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9%\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(singular);
}

const ALIASES = FOOD_TABLE.flatMap((food) =>
  food.aliases.map((alias) => ({ food, words: toWords(alias) })),
);

function containsRun(haystack: string[], needle: string[]) {
  for (let i = 0; i + needle.length <= haystack.length; i += 1) {
    if (needle.every((word, j) => haystack[i + j] === word)) return i;
  }
  return -1;
}

/**
 * The table food a name refers to, or null when it isn't in the table. A
 * name matches an alias if the alias appears in it and every other word only
 * describes it ("boiled eggs" is an egg; "brown rice" and "rajma chawal" are
 * not white rice). The longest matching alias wins ("masala dosa" over "dosa").
 */
export function findFood(name: string): FoodEntry | null {
  const words = toWords(name);
  if (words.length === 0) return null;

  let best: { food: FoodEntry; length: number } | null = null;
  for (const alias of ALIASES) {
    const at = containsRun(words, alias.words);
    if (at < 0) continue;
    const rest = [...words.slice(0, at), ...words.slice(at + alias.words.length)];
    if (!rest.every((word) => FILLER.has(word) || /^\d+$/.test(word))) continue;
    if (!best || alias.words.length > best.length) best = { food: alias.food, length: alias.words.length };
  }
  return best?.food ?? null;
}

// Sizes used when a food has no portion of its own. Shown to the user as assumptions.
const GENERIC_GRAMS: Partial<Record<FoodUnit, number>> = {
  katori: 150,
  bowl: 150,
  plate: 250,
  cup: 200,
  tbsp: 15,
  tsp: 5,
  handful: 30,
  scoop: 30,
  packet: 30,
  serving: 100,
};
const GENERIC_ML: Partial<Record<FoodUnit, number>> = { glass: 250, can: 330, cup: 240 };

export type Amount = {
  grams: number;
  /** Set when a generic size was used, e.g. "1 katori ≈ 150 g". */
  assumption?: string;
};

/** Grams for an amount of a food. Returns null when a piece size is unknown. */
export function toGrams(food: FoodEntry, amount: number, unit: FoodUnit): Amount | null {
  const density = food.mlToG ?? 1;
  switch (unit) {
    case 'g':
      return { grams: amount };
    case 'kg':
      return { grams: amount * 1000 };
    case 'ml':
      return { grams: amount * density };
    case 'l':
      return { grams: amount * 1000 * density };
  }

  const own = food.portions[unit] ?? (unit === 'bowl' ? food.portions.katori : undefined);
  if (own !== undefined) return { grams: amount * own };

  const ml = food.mlToG ? GENERIC_ML[unit] : undefined;
  if (ml !== undefined) {
    return { grams: amount * ml * density, assumption: `1 ${unit} ≈ ${ml} ml` };
  }
  const grams = GENERIC_GRAMS[unit];
  if (grams !== undefined) return { grams: amount * grams, assumption: `1 ${unit} ≈ ${grams} g` };
  return null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function nutrientsFor(food: FoodEntry, grams: number): Nutrients {
  const factor = grams / 100;
  return {
    kcal: Math.round(food.per100g.kcal * factor),
    protein: round1(food.per100g.protein * factor),
    carbs: round1(food.per100g.carbs * factor),
    fat: round1(food.per100g.fat * factor),
    fibre: round1(food.per100g.fibre * factor),
  };
}

/** "2 pieces", "250 g", "1 katori" — how the amount reads back to the user. */
export function describeAmount(amount: number, unit: FoodUnit) {
  const n = Number.isInteger(amount) ? String(amount) : String(round1(amount));
  if (['g', 'kg', 'ml', 'l'].includes(unit)) return `${n} ${unit}`;
  if (unit === 'piece') return `×${n}`;
  return `${n} ${unit}${amount === 1 || unit === 'tbsp' || unit === 'tsp' ? '' : 's'}`;
}
