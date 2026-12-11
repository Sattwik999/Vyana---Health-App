import { getExerciseDetail } from '../../data/exerciseDetails';
import { CUSTOM_PLAN_COVER } from '../../data/planCovers';
import {
  curatedWorkoutPlans,
  type DifficultyLevel,
  type ExerciseInPlan,
  type PlanCategory,
  type WorkoutDay,
  type WorkoutPlan,
} from '../../data/workoutPlans';
import { useWorkoutPlanStore } from '../../store/useWorkoutPlanStore';
import { useWorkoutStore } from '../../store/useWorkoutStore';
import type { SavedExerciseEntry, SavedWorkoutSession } from '../../types/models';
import { toLocalDateKey } from '../../utils/date';
import { workoutCategories, type ExerciseTemplate, type WorkoutCategory } from '../../utils/exerciseCatalog';
import { closeExercises, equipmentFromName, exerciseCandidates, matchExercise, type ExerciseCandidate } from '../../utils/exerciseMatch';
import { describeSet } from '../../utils/workoutCoach';
import { exerciseHistory, exerciseRecords, nextPlanDay, setsOf, weekSummary, type LoggedSet } from '../../utils/workoutProgress';
import { summarizeWorkout } from '../../utils/workoutSummary';
import { suggestNext } from '../../utils/weightSuggestion';
import { choice, date, dayLabel, number, text, today, ToolInputError, type AgentTool } from './toolKit';

/**
 * Workouts in the chat: log one ("3 sets of squats, 60 kg × 8"), ask about past ones ("what did
 * I bench last week?") and make a plan ("make me a 3-day plan"). Chat-logged workouts go into
 * the same history as the Gym's, under the same exercise names.
 */

const MAX_EXERCISES = 12;
const MAX_SETS = 20;

/** Plates go up in 1.25 kg steps, so a converted 135 lb shows as 61.25 kg, not 61.235. */
const roundWeight = (kg: number) => Math.round(kg * 4) / 4;

/** "3×8 @ 60 kg" when every set was the same, otherwise "60×8, 65×6". */
export function describeSets(sets: LoggedSet[]) {
  const first = sets[0];
  if (sets.every((set) => set.weight === first.weight && set.reps === first.reps)) {
    return first.weight > 0 ? `${sets.length}×${first.reps} @ ${first.weight} kg` : `${sets.length}×${first.reps}`;
  }
  return sets.map((set) => (set.weight > 0 ? `${set.weight}×${set.reps}` : `${set.reps}`)).join(', ');
}

/** "Chest & Triceps workout", like a workout finished in the Gym. */
function nameFromMuscles(categories: string[]) {
  const groups = [...new Set(categories)];
  if (groups.length === 0) return 'Workout';
  return `${groups.slice(0, 2).join(' & ')}${groups.length > 2 ? ' +' : ''} workout`;
}

/** "calf raises" → "Calf Raises", for an exercise logged as the user said it. */
const titleCase = (name: string) => name.replace(/\s+/g, ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase());

/** Prefixes an argument problem with the exercise it is about. */
function forExercise<T>(label: string, read: () => T): T {
  try {
    return read();
  } catch (error) {
    if (error instanceof ToolInputError) throw new ToolInputError(`${label}: ${error.message}`);
    throw error;
  }
}

type Unknown = { name: string; close: string[] };

/** The catalog or history exercise for `name`, or one made from it when the model gave a muscle group. */
function resolveExercise(item: Record<string, unknown>, candidates: ExerciseCandidate[], unknown: Unknown[]): ExerciseTemplate | null {
  const name = text(item, 'name', 60, true)!;
  const match = matchExercise(name, candidates);
  if (match) return match;
  const muscle = choice(item, 'muscle_group', workoutCategories);
  if (muscle) {
    const label = titleCase(name);
    return { id: `custom-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name: label, category: muscle, focus: muscle, equipment: equipmentFromName(label) };
  }
  unknown.push({ name, close: closeExercises(name, candidates) });
  return null;
}

function unknownExercisesError(unknown: Unknown[], tool: string) {
  const listed = unknown.map((u) => `"${u.name}"${u.close.length ? ` (close: ${u.close.join(', ')})` : ''}`).join('; ');
  return new ToolInputError(
    `Not in the exercise list: ${listed}. Call ${tool} again with every exercise, using a close name where one fits, or adding "muscle_group" (one of ${workoutCategories.join(', ')}) to keep the name as written.`,
  );
}

function readSets(item: Record<string, unknown>): LoggedSet[] {
  const list = item.set_list;
  if (list !== undefined && list !== null) {
    if (!Array.isArray(list) || list.length === 0 || list.length > MAX_SETS) throw new ToolInputError(`"set_list" must list 1 to ${MAX_SETS} sets.`);
    return list.map((raw, index) => {
      if (!raw || typeof raw !== 'object') throw new ToolInputError(`Set ${index + 1} must be an object.`);
      const set = raw as Record<string, unknown>;
      return { weight: roundWeight(number(set, 'weight_kg', 0, 500) ?? 0), reps: Math.round(number(set, 'reps', 1, 200, true)!) };
    });
  }
  const reps = Math.round(number(item, 'reps', 1, 200, true)!);
  const count = Math.round(number(item, 'sets', 1, MAX_SETS) ?? 1);
  const weight = roundWeight(number(item, 'weight_kg', 0, 500) ?? 0);
  return Array.from({ length: count }, () => ({ weight, reps }));
}

// ─── log_workout ──────────────────────────────────────────────────────────────

const logWorkout: AgentTool = {
  name: 'log_workout',
  description: 'Log exercises the user did, each as they said it, with sets, reps and weight in kg.',
  parameters: {
    type: 'object',
    properties: {
      exercises: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            sets: { type: 'integer', description: 'If all sets were the same' },
            reps: { type: 'integer' },
            weight_kg: { type: 'number', description: 'Omit for bodyweight' },
            set_list: {
              type: 'array',
              description: 'Instead, when sets differed',
              items: { type: 'object', properties: { reps: { type: 'integer' }, weight_kg: { type: 'number' } }, required: ['reps'] },
            },
            muscle_group: { type: 'string', enum: [...workoutCategories], description: 'Only if asked' },
          },
          required: ['name'],
        },
      },
      date: { type: 'string', description: 'YYYY-MM-DD; default today' },
      title: { type: 'string', description: 'Only if named' },
      duration_minutes: { type: 'integer' },
    },
    required: ['exercises'],
  },
  changesData: true,
  run: async (args) => {
    const items = args.exercises;
    if (!Array.isArray(items) || items.length === 0) throw new ToolInputError('"exercises" must list at least one exercise.');
    if (items.length > MAX_EXERCISES) throw new ToolInputError(`Log at most ${MAX_EXERCISES} exercises at a time.`);
    const day = date(args, 'date') ?? today();
    if (day > today()) throw new ToolInputError('"date" is in the future. Only log workouts the user has done.');
    const title = text(args, 'title', 60);
    const minutes = number(args, 'duration_minutes', 1, 300);

    const store = useWorkoutStore.getState();
    const candidates = exerciseCandidates(store.sessions, store.workouts);
    const unknown: Unknown[] = [];
    const planned: { template: ExerciseTemplate; asSaid: string; sets: LoggedSet[] }[] = [];
    for (const [index, raw] of items.entries()) {
      if (!raw || typeof raw !== 'object') throw new ToolInputError(`Exercise ${index + 1} must be an object.`);
      const item = raw as Record<string, unknown>;
      const label = typeof item.name === 'string' && item.name.trim() ? item.name.trim() : `Exercise ${index + 1}`;
      const template = forExercise(label, () => resolveExercise(item, candidates, unknown));
      const sets = forExercise(label, () => readSets(item));
      if (template) planned.push({ template, asSaid: label, sets });
    }
    if (unknown.length > 0) throw unknownExercisesError(unknown, 'log_workout');

    const exercises: SavedExerciseEntry[] = planned.map(({ template, sets }) => ({
      name: template.name,
      category: template.category,
      sets: sets.length,
      reps: String(sets[sets.length - 1].reps),
      weight: String(sets[sets.length - 1].weight),
      setLog: sets.map((set) => ({ ...set, completed: true })),
    }));
    const fingerprint = (list: SavedExerciseEntry[]) => JSON.stringify(list.map((e) => [e.name, e.setLog ?? e.reps]));
    const twin = store.sessions.find((s) => s.date === day && fingerprint(s.exercises) === fingerprint(exercises));
    if (twin) throw new ToolInputError(`This workout is already logged for ${day} ("${twin.name}"). Don't log it again.`);

    // Compare with what came before this workout's day.
    const before = { workouts: store.workouts.filter((w) => w.date <= day), sessions: store.sessions.filter((s) => s.date <= day) };
    const summary = summarizeWorkout(
      planned.map(({ template, sets }) => ({ name: template.name, sets: sets.map((set) => ({ weight: String(set.weight), reps: String(set.reps), completed: true })) })),
      before,
    );

    const stamp = Date.now();
    const session: SavedWorkoutSession = {
      id: `session-chat-${stamp}-${Math.random().toString(36).slice(2, 6)}`,
      name: title ?? nameFromMuscles(planned.map((p) => p.template.category)),
      exercises,
      durationSeconds: minutes ? Math.round(minutes) * 60 : 0,
      date: day,
      totalVolume: summary.volume,
    };
    store.addSession(session);
    // Each exercise's best set becomes "last time" in the Gym, as when a workout is finished there.
    const logIds: string[] = [];
    summary.exercises.forEach((result, index) => {
      if (!result.best) return;
      const id = `${session.id}-${index}`;
      logIds.push(id);
      store.addWorkout({
        id,
        workoutType: planned[index].template.category.toLowerCase(),
        exerciseName: result.name,
        sets: result.setsDone,
        reps: result.best.reps,
        weight: result.best.weight,
        notes: '',
        date: day,
      });
    });

    const setsTotal = planned.reduce((sum, p) => sum + p.sets.length, 0);
    const shown = planned.slice(0, 3).map((p) => `${p.template.name} ${describeSets(p.sets)}`);
    if (planned.length > 3) shown.push(`${planned.length - 3} more`);
    return {
      output: {
        logged: {
          date: day,
          day: dayLabel(day),
          name: session.name,
          exercises: summary.exercises.map((result, index) => ({
            exercise: result.name,
            you_said: planned[index].asSaid,
            sets: describeSets(planned[index].sets),
            best: result.best ? describeSet(result.best) : null,
            last_time: result.lastTime ? describeSet(result.lastTime) : null,
            vs_last_time: result.change === 'first' ? 'first time logged' : result.change,
            heaviest_ever: result.record,
          })),
          total_sets: setsTotal,
          volume_kg: summary.volume,
        },
      },
      action: {
        summary: `Logged workout${day === today() ? '' : ` for ${dayLabel(day)}`}: ${shown.join(' + ')} · ${setsTotal} sets`,
        undo: async () => {
          const current = useWorkoutStore.getState();
          current.deleteSession(session.id);
          logIds.forEach((id) => current.deleteWorkout(id));
        },
      },
    };
  },
};

// ─── get_workouts ─────────────────────────────────────────────────────────────

const getWorkouts: AgentTool = {
  name: 'get_workouts',
  description: "Read recent workouts and this week, or one exercise's history, records and what to try next.",
  parameters: {
    type: 'object',
    properties: {
      exercise: { type: 'string' },
      days: { type: 'integer', description: '1-90, default 14' },
    },
  },
  changesData: false,
  run: async (args) => {
    const exercise = text(args, 'exercise', 60);
    const days = number(args, 'days', 1, 90);
    const { sessions, workouts } = useWorkoutStore.getState();
    const now = new Date();
    const from = toLocalDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (Math.round(days ?? 14) - 1)));

    if (exercise) {
      const logged = exerciseCandidates(sessions, workouts).filter((c) => c.times > 0);
      const match = matchExercise(exercise, logged);
      if (!match) {
        return {
          output: {
            exercise,
            found: false,
            note: 'Not logged yet.',
            logged_exercises: [...logged].sort((a, b) => b.times - a.times).slice(0, 15).map((c) => c.name),
          },
        };
      }
      const history = exerciseHistory(match.name, sessions, workouts);
      const records = exerciseRecords(history);
      const next = suggestNext(history, match);
      const recent = [...history].reverse().filter((entry) => (days ? entry.date >= from : true)).slice(0, 10);
      return {
        output: {
          exercise: match.name,
          times_logged: records.times,
          next_time: next ? `${next.text}. ${next.reason}` : null,
          records: {
            heaviest_set: records.heaviest ? `${describeSet(records.heaviest)} on ${records.heaviest.date}` : null,
            best_estimated_1rm_kg: records.bestOneRepMax && records.bestOneRepMax.value > 0 ? `${records.bestOneRepMax.value} on ${records.bestOneRepMax.date}` : null,
            best_workout_volume_kg: records.bestVolume && records.bestVolume.value > 0 ? `${records.bestVolume.value} on ${records.bestVolume.date}` : null,
          },
          workouts: recent.map((entry) => ({
            date: entry.date,
            day: dayLabel(entry.date),
            sets: describeSets(entry.sets),
            best: describeSet(entry.best),
            estimated_1rm_kg: entry.oneRepMax || null,
          })),
        },
      };
    }

    const inRange = sessions.filter((s) => s.date >= from).slice(0, 20);
    const covered = new Set(inRange.map((s) => s.date));
    const week = weekSummary(sessions, now);
    const next = nextPlanDay(sessions, [...useWorkoutPlanStore.getState().customPlans, ...curatedWorkoutPlans]);
    return {
      output: {
        from,
        to: today(),
        workouts: inRange.map((session) => ({
          date: session.date,
          day: dayLabel(session.date),
          name: session.name,
          minutes: Math.round(session.durationSeconds / 60) || null,
          exercises: session.exercises.map((e) => {
            const sets = setsOf(e);
            const best = sets.reduce<LoggedSet | null>((top, set) => (!top || set.weight > top.weight || (set.weight === top.weight && set.reps > top.reps) ? set : top), null);
            return { name: e.name, sets: sets.length, best: best ? describeSet(best) : null };
          }),
          volume_kg: session.totalVolume,
        })),
        // Exercises logged before whole workouts were kept.
        older_log: workouts
          .filter((w) => w.date >= from && !covered.has(w.date))
          .slice(0, 20)
          .map((w) => ({ date: w.date, exercise: w.exerciseName, best: describeSet(w) })),
        this_week: {
          workouts: week.workouts,
          sets: week.setsDone,
          volume_kg: week.volume,
          sets_by_muscle: Object.fromEntries(week.setsByMuscle.map((m) => [m.muscle, m.sets])),
          streak_weeks: week.streakWeeks,
        },
        plan: next ? { name: next.plan.name, next_day: next.plan.days[next.dayIndex].dayName } : null,
      },
    };
  },
};

// ─── create_workout_plan ──────────────────────────────────────────────────────

const PLAN_GOALS: readonly PlanCategory[] = ['Strength', 'Hypertrophy', 'Endurance', 'Fat Loss', 'Flexibility', 'Powerlifting'];
const PLAN_LEVELS: readonly DifficultyLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
const MAX_DAYS = 7;

const createWorkoutPlan: AgentTool = {
  name: 'create_workout_plan',
  description: 'Make a workout plan and save it to My Routines.',
  parameters: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      description: { type: 'string' },
      goal: { type: 'string', enum: [...PLAN_GOALS] },
      level: { type: 'string', enum: [...PLAN_LEVELS] },
      weeks: { type: 'integer' },
      days: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'e.g. Day 1 - Push' },
            focus: { type: 'string' },
            exercises: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  sets: { type: 'integer' },
                  reps: { type: 'string', description: 'e.g. 8-12' },
                  rest_seconds: { type: 'integer' },
                  notes: { type: 'string' },
                  muscle_group: { type: 'string', enum: [...workoutCategories], description: 'Only if asked' },
                },
                required: ['name', 'sets', 'reps'],
              },
            },
          },
          required: ['name', 'exercises'],
        },
      },
    },
    required: ['name', 'days'],
  },
  changesData: true,
  run: async (args) => {
    const name = text(args, 'name', 60, true)!;
    const description = text(args, 'description', 300);
    const goal = choice(args, 'goal', PLAN_GOALS) ?? 'Hypertrophy';
    const level = choice(args, 'level', PLAN_LEVELS) ?? 'Beginner';
    const weeks = Math.round(number(args, 'weeks', 1, 24) ?? 8);
    const rawDays = args.days;
    if (!Array.isArray(rawDays) || rawDays.length === 0 || rawDays.length > MAX_DAYS) throw new ToolInputError(`"days" must list 1 to ${MAX_DAYS} days.`);

    const plans = useWorkoutPlanStore.getState();
    const clash = [...plans.customPlans, ...curatedWorkoutPlans].find((p) => p.name.trim().toLowerCase() === name.toLowerCase());
    if (clash) throw new ToolInputError(`A plan called "${clash.name}" already exists. Use another name.`);

    const { sessions, workouts } = useWorkoutStore.getState();
    const candidates = exerciseCandidates(sessions, workouts);
    const unknown: Unknown[] = [];
    const id = `custom-ai-${Date.now()}`;
    const days: WorkoutDay[] = rawDays.map((rawDay, dayIndex) => {
      if (!rawDay || typeof rawDay !== 'object') throw new ToolInputError(`Day ${dayIndex + 1} must be an object.`);
      const dayArgs = rawDay as Record<string, unknown>;
      const dayName = forExercise(`Day ${dayIndex + 1}`, () => text(dayArgs, 'name', 60, true)!);
      const list = dayArgs.exercises;
      if (!Array.isArray(list) || list.length === 0 || list.length > MAX_EXERCISES) {
        throw new ToolInputError(`${dayName}: "exercises" must list 1 to ${MAX_EXERCISES} exercises.`);
      }
      const exercises: ExerciseInPlan[] = [];
      const muscles: WorkoutCategory[] = [];
      list.forEach((raw, index) => {
        if (!raw || typeof raw !== 'object') throw new ToolInputError(`${dayName}: exercise ${index + 1} must be an object.`);
        const item = raw as Record<string, unknown>;
        const label = `${dayName}, ${typeof item.name === 'string' ? item.name : `exercise ${index + 1}`}`;
        const template = forExercise(label, () => resolveExercise(item, candidates, unknown));
        const sets = forExercise(label, () => Math.round(number(item, 'sets', 1, 10, true)!));
        const reps = forExercise(label, () => (typeof item.reps === 'number' ? String(Math.round(item.reps)) : text(item, 'reps', 20, true)!));
        const rest = forExercise(label, () => Math.round(number(item, 'rest_seconds', 15, 600) ?? 90));
        const notes = forExercise(label, () => text(item, 'notes', 160));
        if (!template) return;
        muscles.push(template.category);
        exercises.push({
          id: `${id}-d${dayIndex + 1}-e${index + 1}`,
          name: template.name,
          sets,
          reps,
          restSeconds: rest,
          ...(notes ? { notes } : {}),
          muscleGroup: template.focus || template.category,
          equipment: template.equipment,
          instructions: getExerciseDetail(template.name).instructions,
        });
      });
      const focus = forExercise(dayName, () => text(dayArgs, 'focus', 80)) ?? [...new Set(muscles)].join(', ');
      return { id: `${id}-d${dayIndex + 1}`, dayName, focus, exercises };
    });
    if (unknown.length > 0) throw unknownExercisesError(unknown, 'create_workout_plan');

    const plan: WorkoutPlan = {
      id,
      name,
      description: description ?? `A ${days.length}-day plan made with Vyana AI.`,
      category: goal,
      difficulty: level,
      durationWeeks: weeks,
      daysPerWeek: days.length,
      days,
      cover: CUSTOM_PLAN_COVER,
      source: 'Made with Vyana AI',
      isCustom: true,
      createdAt: new Date().toISOString(),
    };
    plans.addCustomPlan(plan);
    const exerciseCount = days.reduce((sum, d) => sum + d.exercises.length, 0);
    return {
      output: {
        created: {
          name,
          days: days.map((d) => ({ name: d.dayName, exercises: d.exercises.map((e) => `${e.name} ${e.sets}×${e.reps}`) })),
        },
        where: 'Gym → My Routines; each day has a Start button.',
      },
      action: {
        summary: `Created plan "${name}" · ${days.length} day${days.length === 1 ? '' : 's'} · ${exerciseCount} exercises`,
        undo: async () => useWorkoutPlanStore.getState().deleteCustomPlan(id),
      },
    };
  },
};

export const WORKOUT_TOOLS: AgentTool[] = [logWorkout, getWorkouts, createWorkoutPlan];
