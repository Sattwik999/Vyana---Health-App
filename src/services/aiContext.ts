import { ACTIVITY_LEVELS, GENDERS, GOALS, labelFor } from '../constants/profileOptions';
import { curatedWorkoutPlans } from '../data/workoutPlans';
import { useWorkoutPlanStore } from '../store/useWorkoutPlanStore';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { trainingSummaryForCoach } from '../utils/workoutCoach';
import {
  getLatestDailyMetrics,
  getUserProfile,
  getUserMemories,
  getMealLogsByDate,
  getSleepLogsByDate,
  getMeditationHistory,
  getMeditationStats,
  getWaterGlasses,
} from './offlineDatabase';
import { WATER_GOAL_GLASSES } from '../utils/today';

function formatValue(value: unknown, fallback = 'Not available') {
  if (value === null || value === undefined || value === '') {
    return fallback;
  }
  return String(value);
}

export async function getAIContextContext() {
  const [profile, memories, metrics, mealLogs, sleepLogs, meditationStats, meditationLogs, water] = await Promise.all([
    getUserProfile(),
    getUserMemories().catch(() => []),
    getLatestDailyMetrics(),
    getMealLogsByDate().catch(() => []),
    getSleepLogsByDate().catch(() => []),
    getMeditationStats(7).catch(() => ({ totalSessions: 0, totalMinutes: 0, averageMinutes: 0, mostCommonMood: 'good' })),
    getMeditationHistory(7).catch(() => []),
    getWaterGlasses().catch(() => 0),
  ]);

  // ─── User Profile ──────────────────────────────────────────────────────────
  const profileSection = profile
    ? [
        `Name: ${formatValue(profile.name)}`,
        `Gender: ${formatValue(labelFor(GENDERS, profile.gender))}`,
        `Age: ${formatValue(profile.age)}`,
        `Height: ${formatValue(profile.height)} ${profile.unitSystem && profile.unitSystem !== 'metric' ? 'in' : 'cm'}`,
        `Weight: ${formatValue(profile.weight)} ${profile.unitSystem && profile.unitSystem !== 'metric' ? 'lb' : 'kg'}`,
        `Activity level: ${formatValue(labelFor(ACTIVITY_LEVELS, profile.activityLevel))}`,
        `Main goal: ${formatValue(labelFor(GOALS, profile.goal))}`,
      ].join('\n')
    : 'No stored user profile yet.';

  // ─── What the user has told Vyana (onboarding / Edit Profile) ──────────────
  const memorySection =
    memories.length > 0
      ? memories.map((m) => `${m.label}: ${m.value}`).join('\n')
      : 'Nothing shared yet.';

  // ─── Goals ─────────────────────────────────────────────────────────────────
  const goalsSection = profile
    ? [
        `Daily step goal: ${profile.stepGoal ?? 'Not set'}`,
        `Daily calorie burn goal: ${profile.calorieGoal ?? 'Not set'}`,
        `Daily protein goal: ${profile.proteinGoal ? `${profile.proteinGoal}g` : 'Not set'}`,
        `Daily sleep goal: ${profile.sleepGoal ? `${profile.sleepGoal} hours` : 'Not set'}`,
      ].join('\n')
    : 'No goals set.';

  // ─── Daily Metrics (latest aggregated) ─────────────────────────────────────
  const metricsSection = metrics
    ? [
        `Date: ${metrics.date}`,
        `Steps: ${formatValue(metrics.steps)}`,
        `Calories burnt: ${formatValue(metrics.calories_burnt)}`,
        `Protein consumed: ${formatValue(metrics.protein_grams)}g`,
        `Sleep: ${formatValue(metrics.sleep_hours)} hours`,
      ].join('\n')
    : 'No daily metrics saved yet.';
  const waterLine = `Water today: ${water} of ${WATER_GOAL_GLASSES} glasses (250 ml each)`;

  // ─── Today's Protein Intake (individual meals) ─────────────────────────────
  let proteinSection = 'No meals logged today.';
  if (mealLogs.length > 0) {
    const totalProtein = mealLogs.reduce((sum, m) => sum + (m.protein_grams ?? 0), 0);
    const caloriesEaten = Math.round(mealLogs.reduce((sum, m) => sum + (m.calories ?? 0), 0));
    const mealList = mealLogs
      .map((m) => `  - ${m.meal_type ? `${m.meal_type}: ` : ''}${m.meal_name}: ${m.protein_grams}g protein${m.calories ? `, ${Math.round(m.calories)} kcal` : ''}`)
      .join('\n');
    const goalText = profile?.proteinGoal
      ? ` (goal: ${profile.proteinGoal}g, ${totalProtein >= profile.proteinGoal ? 'met ✓' : `${Math.round((profile.proteinGoal - totalProtein) * 10) / 10}g remaining`})`
      : '';
    const caloriesText = caloriesEaten > 0 ? `\nCalories eaten today (logged food): ${caloriesEaten} kcal` : '';
    proteinSection = `Total protein today: ${totalProtein.toFixed(1)}g${goalText}${caloriesText}\nMeals logged:\n${mealList}`;
  }

  // ─── Today's Sleep Data ────────────────────────────────────────────────────
  let sleepSection = 'No sleep logged today.';
  if (sleepLogs.length > 0) {
    const totalSleep = sleepLogs.reduce((sum, s) => sum + (s.sleep_hours ?? 0), 0);
    const goalText = profile?.sleepGoal
      ? ` (goal: ${profile.sleepGoal}h, ${totalSleep >= profile.sleepGoal ? 'met ✓' : `${(profile.sleepGoal - totalSleep).toFixed(1)}h short`})`
      : '';
    sleepSection = `Total sleep today: ${totalSleep.toFixed(1)} hours${goalText}`;
    if (sleepLogs.length > 1) {
      const entries = sleepLogs.map((s) => `  - ${s.sleep_hours}h`).join('\n');
      sleepSection += `\nSleep entries:\n${entries}`;
    }
  }

  // ─── Meditation History ─────────────────────────────────────────────────────
  let meditationSection = 'No meditation sessions logged this week.';
  if (meditationStats.totalSessions > 0) {
    const recentList = meditationLogs
      .slice(0, 5)
      .map((m) => `  - ${m.date}: ${m.duration_minutes} min, mood: ${m.mood}`)
      .join('\n');
    meditationSection = [
      `Sessions this week: ${meditationStats.totalSessions}`,
      `Total minutes: ${meditationStats.totalMinutes}`,
      `Average session: ${meditationStats.averageMinutes} min`,
      `Most common post-meditation mood: ${meditationStats.mostCommonMood}`,
      `Recent sessions:\n${recentList}`,
    ].join('\n');
  }

  // ─── Workouts (from the Gym and the chat) ───────────────────────────────────
  const { sessions, workouts } = useWorkoutStore.getState();
  const workoutSection = trainingSummaryForCoach(sessions, workouts, [...useWorkoutPlanStore.getState().customPlans, ...curatedWorkoutPlans]);

  return [
    'Use the following user context to personalize health, nutrition, and fitness advice.',
    '',
    '## User Profile',
    profileSection,
    '',
    '## What the User Has Told Vyana',
    memorySection,
    '',
    '## Daily Goals',
    goalsSection,
    '',
    '## Latest Daily Metrics',
    metricsSection,
    waterLine,
    '',
    '## Today\'s Protein Intake',
    proteinSection,
    '',
    '## Today\'s Sleep',
    sleepSection,
    '',
    '## Meditation History (Last 7 Days)',
    meditationSection,
    '',
    '## Workouts',
    workoutSection,
    '',
    '## Instructions',
    '- Address the user by their first name now and then.',
    '- Respect their diet strictly: never suggest meat or fish to a vegetarian, vegan or Jain user, or eggs unless they eat them.',
    '- Prefer dishes from their favourite cuisines, and fit workouts to their experience and where they work out.',
    '- Take their health notes into account (for example, avoid exercises that strain an injury they mentioned).',
    '- Use the protein and sleep data to give personalized recommendations.',
    '- If protein intake is below goal, suggest high-protein meals or snacks.',
    '- If sleep is below goal, suggest sleep improvement tips.',
    '- Reference their actual numbers when giving advice (e.g. "You\'ve had 45g protein so far, you need 85g more").',
    '- Tailor workout intensity based on sleep quality.',
    '- Use their workouts when advising on training: progress on their lifts, rest after hard days, and muscle groups they have not trained this week.',
    '- Use meditation data to encourage consistency, suggest session lengths, and correlate mood with practice.',
    '- If the user has been meditating regularly, acknowledge their streak and suggest progression.',
    '- If meditation frequency is low, gently encourage incorporating short sessions.',
    '- Follow health and safety rules. Never diagnose medical conditions.',
  ].join('\n');
}
