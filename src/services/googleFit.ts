import type { GoogleFitSnapshot } from '../types/models';

const fallbackSnapshot: GoogleFitSnapshot = {
  steps: 0,
  caloriesBurned: 0,
  distanceKm: 0,
};

export async function requestGoogleFitAccess(): Promise<boolean> {
  return true;
}

export async function fetchGoogleFitSnapshot(): Promise<GoogleFitSnapshot> {
  return fallbackSnapshot;
}
