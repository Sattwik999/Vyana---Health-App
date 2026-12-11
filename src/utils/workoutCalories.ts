/**
 * A rough estimate of the energy a gym workout burns, on top of what the body burns at rest.
 *
 * The Compendium of Physical Activities puts resistance training (several exercises, 8-15 reps,
 * with rests between sets) at about 3.5 METs: 3.5 times the resting rate. Resting is 1 MET, so
 * the workout adds (3.5 - 1) x body weight in kg x hours. An hour at 70 kg is about 175 kcal.
 * Timers left running are capped at 3 hours. Without a body weight, 70 kg is assumed.
 */
const STRENGTH_MET = 3.5;
const MAX_HOURS = 3;
const DEFAULT_WEIGHT_KG = 70;

export function estimateWorkoutCalories(durationSeconds: number, bodyWeightKg?: number | null): number {
  const hours = Math.min(Math.max(durationSeconds, 0) / 3600, MAX_HOURS);
  const kg = bodyWeightKg && bodyWeightKg >= 30 && bodyWeightKg <= 250 ? bodyWeightKg : DEFAULT_WEIGHT_KG;
  return Math.round((STRENGTH_MET - 1) * kg * hours);
}

/** Body weight in kg from the saved profile, which keeps it in the user's own unit. */
export function bodyWeightKg(profile: { weight?: number | null; unitSystem?: string | null } | null | undefined): number | null {
  if (!profile || typeof profile.weight !== 'number' || !(profile.weight > 0)) return null;
  return profile.unitSystem && profile.unitSystem !== 'metric' ? Math.round(profile.weight * 0.453592 * 10) / 10 : profile.weight;
}
