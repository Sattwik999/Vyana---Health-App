import type { GoogleFitSnapshot } from '../types/models';

const fallbackSnapshot: GoogleFitSnapshot = {
  steps: 9800,
  caloriesBurned: 440,
  distanceKm: 7.4,
};

export async function requestGoogleFitAccess(): Promise<boolean> {
  return true;
}

export async function fetchGoogleFitSnapshot(): Promise<GoogleFitSnapshot> {
  return fallbackSnapshot;
}
