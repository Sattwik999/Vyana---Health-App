import { Platform, Linking } from 'react-native';
import {
  initialize,
  requestPermission,
  getGrantedPermissions,
  aggregateRecord,
  aggregateGroupByPeriod,
  getSdkStatus,
  insertRecords,
  ExerciseType,
  RecordingMethod,
  SdkAvailabilityStatus,
  type HealthConnectRecord,
} from 'react-native-health-connect';

import { toLocalDateKey } from '../utils/date';

// ─── Types ────────────────────────────────────────────────────────────────────

export type StepRecord = {
  date: string; // YYYY-MM-DD, local day
  steps: number;
};

export type HealthSnapshot = {
  steps: number;
  /** Null when it could not be read (e.g. permission not granted); keep the last value. */
  calories: number | null;
  distanceKm: number | null;
};

export type HealthConnectStatus =
  | 'available'
  | 'not_installed'
  | 'not_supported'
  | 'not_android'
  | 'error';

// ─── Initialization ───────────────────────────────────────────────────────────

let isInitialized = false;
let lastStatus: HealthConnectStatus = 'not_android';

/**
 * Get the last known Health Connect status for UI display.
 */
export function getHealthConnectStatus(): HealthConnectStatus {
  return lastStatus;
}

/**
 * Open the Health Connect app in the Play Store so the user can install it.
 */
export async function openHealthConnectPlayStore(): Promise<void> {
  const playStoreUrl = 'market://details?id=com.google.android.apps.healthdata';
  const webUrl = 'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata';

  try {
    const canOpen = await Linking.canOpenURL(playStoreUrl);
    if (canOpen) {
      await Linking.openURL(playStoreUrl);
    } else {
      await Linking.openURL(webUrl);
    }
  } catch {
    await Linking.openURL(webUrl);
  }
}

/**
 * Open the Health Connect app settings (for managing permissions).
 */
export async function openHealthConnectSettings(): Promise<void> {
  try {
    await Linking.sendIntent('androidx.health.ACTION_MANAGE_HEALTH_PERMISSIONS', [
      { key: 'packageName', value: 'com.vyanahealth.app' },
    ]);
  } catch {
    // Fallback: open Health Connect app directly
    try {
      await Linking.openURL('content://com.google.android.apps.healthdata');
    } catch {
      console.warn('[HealthConnect] Could not open Health Connect settings');
    }
  }
}

/**
 * Initialize Health Connect SDK. Must be called before any reads.
 * Returns true if HC is available and initialized.
 */
export async function initHealthConnect(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    lastStatus = 'not_android';
    return false;
  }

  try {
    const status = await getSdkStatus();

    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE) {
      lastStatus = 'not_supported';
      console.warn('[HealthConnect] SDK not supported on this device');
      return false;
    }

    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
      lastStatus = 'not_installed';
      console.warn('[HealthConnect] Health Connect app needs to be installed/updated');
      return false;
    }

    if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) {
      lastStatus = 'not_installed';
      console.warn('[HealthConnect] SDK not available, status:', status);
      return false;
    }

    const initialized = await initialize();
    isInitialized = initialized;
    lastStatus = initialized ? 'available' : 'error';
    return initialized;
  } catch (error) {
    console.error('[HealthConnect] Init failed:', error);
    lastStatus = 'error';
    return false;
  }
}

// ─── Permissions ──────────────────────────────────────────────────────────────

/**
 * Check if Health Connect permissions are already granted (without prompting the user).
 * Returns true if at least Steps read permission is granted.
 */
export async function checkHealthPermissions(): Promise<boolean> {
  try {
    if (!isInitialized) {
      const ok = await initHealthConnect();
      if (!ok) return false;
    }

    const granted = await getGrantedPermissions();
    console.log('[HealthConnect] Currently granted permissions:', JSON.stringify(granted));

    const stepsGranted = granted.some(
      (p) => 'recordType' in p && p.recordType === 'Steps' && p.accessType === 'read'
    );

    return stepsGranted;
  } catch (error) {
    console.error('[HealthConnect] Check permissions failed:', error);
    return false;
  }
}

/**
 * Request all necessary Health Connect permissions.
 * This will show the Health Connect permission UI to the user.
 * Returns true if permissions were granted (verified via getGrantedPermissions).
 */
export async function requestHealthPermissions(): Promise<boolean> {
  try {
    if (!isInitialized) {
      const ok = await initHealthConnect();
      if (!ok) return false;
    }

    console.log('[HealthConnect] Requesting permissions...');

    // This opens the Health Connect permission dialog
    await requestPermission([
      { accessType: 'read', recordType: 'Steps' },
      { accessType: 'read', recordType: 'Distance' },
      { accessType: 'read', recordType: 'TotalCaloriesBurned' },
    ]);

    // Don't trust the return value of requestPermission — verify with getGrantedPermissions
    const granted = await getGrantedPermissions();
    console.log('[HealthConnect] Verified granted permissions:', JSON.stringify(granted));

    const stepsGranted = granted.some(
      (p) => 'recordType' in p && p.recordType === 'Steps' && p.accessType === 'read'
    );

    if (!stepsGranted) {
      console.warn('[HealthConnect] Steps permission was NOT granted after request');
    }

    return stepsGranted;
  } catch (error) {
    console.error('[HealthConnect] Permission request failed:', error);
    return false;
  }
}

// ─── Read Today's Data ────────────────────────────────────────────────────────

/**
 * Today's steps, calories and distance from Health Connect.
 *
 * Uses aggregate queries: Health Connect de-duplicates data written by several
 * apps (say Google Fit and a watch both counting the same walk), where adding up
 * raw records would count it twice. Throws if steps cannot be read, so callers
 * keep showing the last good numbers instead of dropping to zero.
 */
export async function getTodayHealthSnapshot(): Promise<HealthSnapshot> {
  if (!isInitialized) {
    const ok = await initHealthConnect();
    if (!ok) throw new Error('Health Connect is not available');
  }

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const timeRangeFilter = {
    operator: 'between' as const,
    startTime: startOfDay.toISOString(),
    endTime: now.toISOString(),
  };

  const steps = await aggregateRecord({ recordType: 'Steps', timeRangeFilter });
  // Calories and distance are optional: their permissions may not be granted.
  const [calories, distance] = await Promise.all([
    aggregateRecord({ recordType: 'TotalCaloriesBurned', timeRangeFilter }).catch(() => null),
    aggregateRecord({ recordType: 'Distance', timeRangeFilter }).catch(() => null),
  ]);

  const kcal = calories?.ENERGY_TOTAL?.inKilocalories;
  // The Android bridge also emits zero for an empty aggregate.
  const hasEnergy = kcal != null && Number.isFinite(kcal) && (kcal > 0 || (kcal === 0 && !!calories?.dataOrigins?.length));

  return {
    steps: Math.round(steps.COUNT_TOTAL ?? 0),
    calories: hasEnergy ? Math.round(kcal) : null,
    distanceKm: distance ? Math.round((distance.DISTANCE?.inMeters ?? 0) / 100) / 10 : null,
  };
}

// ─── Historical Data ──────────────────────────────────────────────────────────

/**
 * Steps per local day for the last N days (today included), oldest first.
 * One aggregate query grouped by day; Health Connect slices the days in the
 * phone's time zone, so each bar runs midnight to midnight local time.
 * Throws on failure so callers can keep the previous history.
 */
export async function getStepHistory(days: number = 7): Promise<StepRecord[]> {
  if (!isInitialized) {
    const ok = await initHealthConnect();
    if (!ok) throw new Error('Health Connect is not available');
  }

  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

  const groups = await aggregateGroupByPeriod({
    recordType: 'Steps',
    timeRangeFilter: { operator: 'between', startTime: firstDay.toISOString(), endTime: tomorrow.toISOString() },
    timeRangeSlicer: { period: 'DAYS', length: 1 },
  });

  // Each group's startTime is a local date-time such as "2026-12-08T00:00".
  const stepsByDate = new Map(groups.map((g) => [g.startTime.slice(0, 10), Math.round(g.result.COUNT_TOTAL ?? 0)]));

  return Array.from({ length: days }, (_, i) => {
    const date = toLocalDateKey(new Date(firstDay.getFullYear(), firstDay.getMonth(), firstDay.getDate() + i));
    return { date, steps: stepsByDate.get(date) ?? 0 };
  });
}

// ─── Saving workouts ──────────────────────────────────────────────────────────

const WORKOUT_PERMISSIONS = [
  { accessType: 'write', recordType: 'ExerciseSession' },
  { accessType: 'write', recordType: 'ActiveCaloriesBurned' },
] as const;

const canWriteWorkouts = (granted: Awaited<ReturnType<typeof getGrantedPermissions>>) =>
  granted.some((p) => 'recordType' in p && p.recordType === 'ExerciseSession' && p.accessType === 'write');

export type WorkoutWriteAccess = 'granted' | 'denied' | 'unavailable';

/**
 * Asks to save workouts in Health Connect (its permission screen opens). 'denied' also covers an
 * app build made before these permissions were declared: Health Connect can't grant them then.
 */
export async function requestWorkoutWriteAccess(): Promise<WorkoutWriteAccess> {
  if (Platform.OS !== 'android') return 'unavailable';
  try {
    if (!isInitialized && !(await initHealthConnect())) return 'unavailable';
    await requestPermission([...WORKOUT_PERMISSIONS]);
    return canWriteWorkouts(await getGrantedPermissions()) ? 'granted' : 'denied';
  } catch (error) {
    console.warn('[HealthConnect] Workout permission request failed:', error);
    return 'denied';
  }
}

export type HealthWorkout = {
  /** The workout's id in Vyana, so saving it twice updates one record instead of adding two. */
  id: string;
  title: string;
  /** The exercises and sets, shown in other health apps. */
  notes?: string;
  start: Date;
  end: Date;
  /** Estimated energy burned on top of resting (see workoutCalories). */
  activeKcal: number;
};

/**
 * Saves a finished workout as a strength-training session, with its estimated active calories.
 * Returns false, without asking, when it can't: no permission, no Health Connect, or a workout
 * under a minute long.
 */
export async function saveWorkoutToHealthConnect(workout: HealthWorkout): Promise<boolean> {
  if (Platform.OS !== 'android' || workout.end.getTime() - workout.start.getTime() < 60_000) return false;
  if (!isInitialized && !(await initHealthConnect())) return false;
  if (!canWriteWorkouts(await getGrantedPermissions())) return false;

  const startTime = workout.start.toISOString();
  const endTime = workout.end.toISOString();
  const metadata = (suffix: string) => ({
    clientRecordId: `vyana-${workout.id}${suffix}`,
    clientRecordVersion: 1,
    recordingMethod: RecordingMethod.RECORDING_METHOD_ACTIVELY_RECORDED,
  });
  const records: HealthConnectRecord[] = [
    {
      recordType: 'ExerciseSession',
      exerciseType: ExerciseType.STRENGTH_TRAINING,
      title: workout.title,
      notes: workout.notes,
      startTime,
      endTime,
      metadata: metadata(''),
    },
  ];
  if (workout.activeKcal > 0) {
    records.push({ recordType: 'ActiveCaloriesBurned', energy: { value: workout.activeKcal, unit: 'kilocalories' }, startTime, endTime, metadata: metadata('-kcal') });
  }
  await insertRecords(records);
  return true;
}

/**
 * Check if Health Connect is available on this device.
 */
export async function isHealthConnectAvailable(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;

  try {
    const status = await getSdkStatus();
    return status === SdkAvailabilityStatus.SDK_AVAILABLE;
  } catch {
    return false;
  }
}
