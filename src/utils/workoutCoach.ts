import type { WorkoutPlan } from '../data/workoutPlans';
import type { SavedWorkoutSession, WorkoutEntry } from '../types/models';
import { toLocalDateKey } from './date';
import { nextPlanDay, setsOf, topLifts, weekSummary, type LoggedSet } from './workoutProgress';

/**
 * The user's training in a few lines, for the AI coach's context: this week, the last few
 * workouts, where they are in their plan, and their main lifts. Kept short because it is sent
 * with every message. Pure, so it can be tested.
 */

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "65 kg × 5", or "12 reps" for a bodyweight set. */
export const describeSet = ({ weight, reps }: LoggedSet) => (weight > 0 ? `${weight} kg × ${reps}` : `${reps} reps`);

const bestOf = (sets: LoggedSet[]) =>
  sets.reduce<LoggedSet | null>((top, set) => (!top || set.weight > top.weight || (set.weight === top.weight && set.reps > top.reps) ? set : top), null);

function daysBetween(fromKey: string, toKey: string) {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  return Math.round((new Date(ty, tm - 1, td).getTime() - new Date(fy, fm - 1, fd).getTime()) / 86_400_000);
}

export function trainingSummaryForCoach(
  sessions: SavedWorkoutSession[],
  workouts: WorkoutEntry[],
  plans: WorkoutPlan[],
  today: Date = new Date(),
): string {
  if (sessions.length === 0 && workouts.length === 0) return 'No workouts logged yet.';
  const todayKey = toLocalDateKey(today);
  const lines: string[] = [];

  const last = sessions[0]?.date ?? workouts[0]?.date;
  if (last) {
    const ago = daysBetween(last, todayKey);
    lines.push(`Last workout: ${ago <= 0 ? 'today' : ago === 1 ? 'yesterday' : `${ago} days ago`} (${last}).`);
  }

  const week = weekSummary(sessions, today);
  const muscles = week.setsByMuscle.map((m) => `${m.muscle} ${m.sets}`).join(', ');
  lines.push(
    week.workouts > 0
      ? `This week (from Monday): ${week.workouts} workout${week.workouts === 1 ? '' : 's'}, ${week.setsDone} sets${muscles ? ` (${muscles})` : ''}, ${week.volume.toLocaleString('en-IN')} kg lifted.`
      : 'This week (from Monday): no workouts yet.',
  );
  if (week.streakWeeks > 1) lines.push(`Streak: ${week.streakWeeks} weeks in a row with a workout.`);

  const recent = sessions.slice(0, 3);
  if (recent.length > 0) {
    lines.push('Recent workouts:');
    for (const session of recent) {
      const [y, m, d] = session.date.split('-').map(Number);
      const exercises = session.exercises
        .map((exercise) => {
          const sets = setsOf(exercise);
          const best = bestOf(sets);
          return best ? `${exercise.name} ${sets.length}×, best ${describeSet(best)}` : null;
        })
        .filter(Boolean)
        .join('; ');
      const minutes = Math.round(session.durationSeconds / 60);
      lines.push(`- ${session.date} (${WEEKDAYS[new Date(y, m - 1, d).getDay()]}) ${session.name}${minutes > 0 ? `, ${minutes} min` : ''}: ${exercises || 'no sets logged'}`);
    }
  }

  const next = nextPlanDay(sessions, plans);
  if (next) lines.push(`Following the plan "${next.plan.name}"; next up: ${next.plan.days[next.dayIndex].dayName}.`);

  const lifts = topLifts(sessions, workouts, 5);
  if (lifts.length > 0) {
    const trend = { up: ', up from the time before', down: ', down from the time before', same: '', null: '' } as const;
    lines.push(`Main lifts (latest best set): ${lifts.map((l) => `${l.name} ${describeSet(l.latest)}${trend[`${l.change}`]}`).join('; ')}.`);
  }
  return lines.join('\n');
}
