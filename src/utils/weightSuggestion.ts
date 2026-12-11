import type { HistoryEntry, LoggedSet } from './workoutProgress';

/**
 * What to try next time for an exercise, from how the last workouts went ("double progression"):
 *
 * - Hit the top of the rep range on every set: add weight and start again at the bottom of the range.
 * - Within the range: same weight, one more rep.
 * - Short of the range: same weight, aim for the bottom of the range. Short twice in a row at the
 *   same weight: about 10% lighter, to build back up.
 *
 * Without a plan's range, "hitting your reps" means doing as many reps on the last set as on the
 * first. Bodyweight exercises go up a rep at a time. Pure, so it can be tested.
 */

export type RepRange = { low: number; high: number };

export type WeightSuggestion = {
  /** kg; 0 for bodyweight. */
  weight: number;
  reps: number;
  change: 'up' | 'same' | 'down';
  /** "Try 62.5 kg × 8". */
  text: string;
  /** "You hit 12 reps on every set last time." */
  reason: string;
};

/** "8-12" → 8 to 12; "5" or "10 each side" → 5 or 10; "30 sec" or "AMRAP" → null. */
export function parseRepRange(text: string | undefined | null): RepRange | null {
  if (!text || /sec|min|amrap|max|fail/i.test(text)) return null;
  const range = text.match(/(\d+)\s*[-–to]+\s*(\d+)/);
  if (range) {
    const low = Number(range[1]);
    const high = Number(range[2]);
    return low > 0 && high >= low ? { low, high } : null;
  }
  const single = text.match(/\d+/);
  return single && Number(single[0]) > 0 ? { low: Number(single[0]), high: Number(single[0]) } : null;
}

/** How much to add: more for heavy leg lifts and deadlifts, less for light dumbbells. */
export function weightStep(weight: number, exercise: { name: string; category: string }) {
  if (weight >= 60 && (exercise.category === 'Legs' || /deadlift/i.test(exercise.name))) return 5;
  if (weight >= 20) return 2.5;
  if (weight >= 8) return 2;
  return 1;
}

const roundTo = (value: number, step: number) => Math.max(step, Math.round(value / step) * step);
const kg = (value: number) => String(Math.round(value * 100) / 100);
const describe = (weight: number, reps: number) => (weight > 0 ? `Try ${kg(weight)} kg × ${reps}` : `Try ${reps} reps`);

/** The working sets: those at the heaviest weight used (warm-ups don't count). */
function topSets(sets: LoggedSet[]) {
  const top = Math.max(...sets.map((set) => set.weight));
  return { weight: top, sets: sets.filter((set) => set.weight === top) };
}

function missedRange(entry: HistoryEntry | undefined, range: RepRange, weight: number) {
  if (!entry) return false;
  const top = topSets(entry.sets);
  return top.weight === weight && Math.min(...top.sets.map((set) => set.reps)) < range.low;
}

/**
 * `history` is the exercise's history, oldest first (see exerciseHistory). Null when there is
 * nothing to go on.
 */
export function suggestNext(
  history: HistoryEntry[],
  exercise: { name: string; category: string },
  range?: RepRange | null,
): WeightSuggestion | null {
  const last = history[history.length - 1];
  if (!last || last.sets.length === 0) return null;
  const { weight, sets } = topSets(last.sets);
  const reps = sets.map((set) => set.reps);
  const fewest = Math.min(...reps);
  const first = reps[0];

  // Bodyweight: one more rep once every set got there.
  if (weight === 0) {
    const goal = range ? range.high : first;
    if (fewest >= goal) {
      return { weight: 0, reps: fewest + 1, change: 'up', text: describe(0, fewest + 1), reason: `You did ${fewest} reps on every set last time.` };
    }
    const aim = range ? Math.max(range.low, Math.min(range.high, fewest + 1)) : first;
    return { weight: 0, reps: aim, change: 'same', text: describe(0, aim), reason: `Aim for ${aim} reps on every set.` };
  }

  const step = weightStep(weight, exercise);
  if (range) {
    if (fewest >= range.high) {
      const next = weight + step;
      return { weight: next, reps: range.low, change: 'up', text: describe(next, range.low), reason: `You hit ${range.high} reps on every set last time.` };
    }
    if (fewest >= range.low) {
      const aim = Math.min(range.high, fewest + 1);
      return { weight, reps: aim, change: 'same', text: describe(weight, aim), reason: `Same weight, one more rep: you got ${fewest}+ on every set.` };
    }
    if (missedRange(history[history.length - 2], range, weight)) {
      const lighter = roundTo(weight * 0.9, step);
      if (lighter < weight) {
        return {
          weight: lighter,
          reps: range.low,
          change: 'down',
          text: describe(lighter, range.low),
          reason: `${kg(weight)} kg was short of ${range.low} reps twice. Build back up from ${kg(lighter)} kg.`,
        };
      }
    }
    return { weight, reps: range.low, change: 'same', text: describe(weight, range.low), reason: `Stay at ${kg(weight)} kg until you get ${range.low} reps on every set.` };
  }

  // No range: the reps of the first set are the goal for every set.
  if (fewest >= first) {
    const next = weight + step;
    return { weight: next, reps: first, change: 'up', text: describe(next, first), reason: `You did ${first} reps on every set last time.` };
  }
  return { weight, reps: first, change: 'same', text: describe(weight, first), reason: `Get ${first} reps on every set before adding weight.` };
}
