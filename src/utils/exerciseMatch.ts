import { curatedWorkoutPlans } from '../data/workoutPlans';
import type { SavedWorkoutSession, WorkoutEntry } from '../types/models';
import { allExercises, type ExerciseTemplate } from './exerciseCatalog';
import { categoryFor } from './workoutStart';

/**
 * Finds the exercise someone means from how they say it: "bench" is Barbell Bench Press,
 * "pull-ups" is Pull Up, "RDL" is Barbell Stiff-Leg Deadlift. Names the user has already
 * logged come first, so a chat-logged workout joins the same history as the Gym's.
 * Pure, so it can be tested.
 */

export type ExerciseCandidate = ExerciseTemplate & {
  /** Times in the user's history; 0 for catalog and plan exercises they haven't done. */
  times: number;
};

/** Everyday names → a catalog name. Applied to the whole (normalized) phrase. */
const SAYINGS: Record<string, string> = {
  bench: 'barbell bench press',
  'flat bench': 'barbell bench press',
  'incline bench': 'incline barbell bench press',
  ohp: 'standing barbell shoulder press',
  'overhead press': 'standing barbell shoulder press',
  'military press': 'standing barbell shoulder press',
  rdl: 'barbell stiff leg deadlift',
  'romanian deadlift': 'barbell stiff leg deadlift',
  'stiff leg deadlift': 'barbell stiff leg deadlift',
  'lat pulldown': 'wide grip pulldown',
  pulldown: 'wide grip pulldown',
  'chin up': 'pull up with a supinated grip',
  dip: 'parallel dip bar',
  'skull crusher': 'lying triceps extension',
  pushdown: 'triceps pressdown',
  'tricep pushdown': 'triceps pressdown',
  'tricep pressdown': 'triceps pressdown',
  'leg curl': 'lying leg curl',
  'hamstring curl': 'lying leg curl',
  curl: 'barbell curl',
  'bicep curl': 'barbell curl',
  'dumbbell bicep curl': 'alternating dumbbell curl',
  'hip thrust': 'barbell hip thrust',
  'back squat': 'squat',
  'barbell squat': 'squat',
  'barbell back squat': 'squat',
  'goblet squat': 'dumbbell goblet squat',
  shrug: 'barbell shrug',
  fly: 'dumbbell fly',
  'chest fly': 'dumbbell fly',
  'lateral raise': 'dumbbell lateral raise',
  'side raise': 'dumbbell lateral raise',
  'front raise': 'dumbbell front raise',
  row: 'barbell row',
  'bent over row': 'barbell row',
  'cable row': 'seated cable row',
  'shoulder press': 'dumbbell shoulder press',
  'chest press': 'chest press machine',
  'dumbbell chest press': 'dumbbell bench press',
  'dumbbell press': 'dumbbell bench press',
  'dumbbell row': 'dumbbell bent over row single arm',
  'one arm dumbbell row': 'dumbbell bent over row single arm',
  'single arm dumbbell row': 'dumbbell bent over row single arm',
  'dumbbell lunge': 'lunge',
  'walking lunge': 'lunge',
  'dumbbell squat': 'dumbbell goblet squat',
  'dumbbell romanian deadlift': 'dumbbell stiff leg deadlift',
  'dumbbell rdl': 'dumbbell stiff leg deadlift',
  'dumbbell curl': 'alternating dumbbell curl',
  'dumbbell overhead press': 'dumbbell shoulder press',
  'push up': 'push up',
  'glute bridge': 'bodyweight glute bridge',
  'leg raise': 'hanging leg raise',
};

/** The equipment an exercise's name mentions, for one kept as the user or model wrote it. */
export function equipmentFromName(name: string): string {
  const text = name.toLowerCase();
  if (/\bdumbbells?\b|\bdb\b/.test(text)) return 'Dumbbells';
  if (/\bkettlebells?\b|\bkb\b/.test(text)) return 'Kettlebell';
  if (/\bsmith\b/.test(text)) return 'Smith Machine';
  if (/\bbarbell\b|\bbb\b|\bez[- ]?bar\b/.test(text)) return 'Barbell';
  if (/\bcable\b/.test(text)) return 'Cable';
  if (/\bmachine\b/.test(text)) return 'Machine';
  if (/\bband(ed|s)?\b/.test(text)) return 'Band';
  return '';
}

const ABBREVIATIONS: Record<string, string> = { db: 'dumbbell', bb: 'barbell', kb: 'kettlebell' };

/** Words that say how an exercise is done, not which exercise it is: "deadlift" you've logged as
 * Barbell Deadlift is the same lift, but Front Squat is not "squat". */
const NEUTRAL_WORDS = new Set(['barbell', 'dumbbell', 'machine', 'cable', 'bent', 'over', 'standing', 'seated', 'flat']);

/** Lower case, no punctuation, singular words: "Pull-Ups" → ["pull", "up"]. */
export function exerciseWords(name: string): string[] {
  const text = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(push|pull|chin|sit)\s?ups?\b/g, '$1 up')
    .trim();
  return text
    .split(' ')
    .filter(Boolean)
    .map((word) => ABBREVIATIONS[word] ?? word)
    .map((word) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word));
}

const phrase = (name: string) => exerciseWords(name).join(' ');

/** What the user might mean: their own exercises, then the catalog, then exercises only plans use. */
export function exerciseCandidates(sessions: SavedWorkoutSession[], workouts: WorkoutEntry[]): ExerciseCandidate[] {
  const byPhrase = new Map<string, ExerciseCandidate>();
  const add = (template: ExerciseTemplate, times = 0) => {
    const key = phrase(template.name);
    const known = byPhrase.get(key);
    if (known) known.times += times;
    else byPhrase.set(key, { ...template, times });
  };
  const catalog = new Map(allExercises.map((exercise) => [phrase(exercise.name), exercise]));
  const fromHistory = (name: string, category: string) =>
    catalog.get(phrase(name)) ?? { id: `history-${phrase(name).replace(/ /g, '-')}`, name, category: categoryFor(category), focus: category, equipment: '' };

  for (const session of sessions) for (const exercise of session.exercises) add(fromHistory(exercise.name, exercise.category), 1);
  for (const workout of workouts) add(fromHistory(workout.exerciseName, workout.workoutType), 1);
  for (const exercise of allExercises) add(exercise);
  for (const plan of curatedWorkoutPlans) {
    for (const day of plan.days) {
      for (const exercise of day.exercises) {
        add({ id: `plan-${phrase(exercise.name).replace(/ /g, '-')}`, name: exercise.name, category: categoryFor(exercise.muscleGroup), focus: exercise.muscleGroup, equipment: exercise.equipment });
      }
    }
  }
  return [...byPhrase.values()];
}

type Scored = { candidate: ExerciseCandidate; score: number; index: number };

/**
 * Scores names against the words asked for: an exact name is 1000; a name containing every word
 * asked for is 500 less 10 per extra word (so "bench press" is Barbell Bench Press, not Incline
 * Dumbbell Bench Press); a name made only of words asked for, where the words it leaves out are
 * neutral, is 300 less 10 per missing word ("seated cable rows machine" is Seated Cable Row, but
 * "sissy squat" is not Squat). Ties go to what
 * the user has done most, then to catalog order.
 */
function bestFor(wanted: string[], candidates: ExerciseCandidate[], onlyLogged = false): Scored | null {
  // Among logged names, a partial match only counts when the extra words are neutral.
  if (wanted.length === 0) return null;
  const wantedPhrase = wanted.join(' ');
  let best: Scored | null = null;
  candidates.forEach((candidate, index) => {
    if (onlyLogged && candidate.times === 0) return;
    const words = exerciseWords(candidate.name);
    let score: number | null = null;
    if (words.join(' ') === wantedPhrase) score = 1000;
    else if (wanted.every((word) => words.includes(word)) && (!onlyLogged || words.every((word) => wanted.includes(word) || NEUTRAL_WORDS.has(word)))) {
      score = 500 - (words.length - wanted.length) * 10;
    } else if (!onlyLogged && words.every((word) => wanted.includes(word)) && wanted.every((word) => words.includes(word) || NEUTRAL_WORDS.has(word))) {
      score = 300 - (wanted.length - words.length) * 10;
    }
    if (score === null) return;
    if (
      !best ||
      score > best.score ||
      (score === best.score && (candidate.times > best.candidate.times || (candidate.times === best.candidate.times && index < best.index)))
    ) {
      best = { candidate, score, index };
    }
  });
  return best;
}

/**
 * The exercise `query` most likely means, or null. In order: something the user has logged under
 * that name, or that name plus neutral words; any exercise with exactly that name; the everyday
 * name ("bench", "RDL", "lat pulldown"); then the best partial match.
 */
export function matchExercise(query: string, candidates: ExerciseCandidate[]): ExerciseCandidate | null {
  const asked = exerciseWords(query);
  const logged = bestFor(asked, candidates, true);
  if (logged) return logged.candidate;
  const any = bestFor(asked, candidates);
  if (any && any.score === 1000) return any.candidate;
  const saying = SAYINGS[asked.join(' ')];
  if (saying) {
    const meant = bestFor(exerciseWords(saying), candidates);
    if (meant) return meant.candidate;
  }
  return any?.candidate ?? null;
}

/** Names sharing the most words with `query`, for "did you mean". */
export function closeExercises(query: string, candidates: ExerciseCandidate[], limit = 5): string[] {
  const wanted = new Set(exerciseWords(query));
  return candidates
    .map((candidate) => ({ name: candidate.name, shared: exerciseWords(candidate.name).filter((word) => wanted.has(word)).length, times: candidate.times }))
    .filter((c) => c.shared > 0)
    .sort((a, b) => b.shared - a.shared || b.times - a.times)
    .slice(0, limit)
    .map((c) => c.name);
}
