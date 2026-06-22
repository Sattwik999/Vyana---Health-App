/**
 * Calculate progress as a clamped ratio between 0 and 1.
 */
export function calculateProgress(current: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.max(0, Math.min(current / goal, 1));
}

/**
 * Break down total calories into active (from steps) and resting components.
 * Invariant: active + resting === totalCalories
 */
export function calculateCalorieBreakdown(
  totalCalories: number,
  caloriesFromSteps: number
): { active: number; resting: number } {
  const active = Math.max(0, Math.min(caloriesFromSteps, totalCalories));
  const resting = Math.max(0, totalCalories - active);
  return { active, resting };
}

/**
 * Parse a numeric goal from user input string. Returns null if invalid.
 */
export function parseGoalInput(input: string): number | null {
  const cleaned = input.replace(/[^0-9]/g, '');
  const parsed = parseInt(cleaned, 10);
  if (isNaN(parsed) || parsed <= 0) return null;
  return parsed;
}
