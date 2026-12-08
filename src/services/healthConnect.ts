import { Platform, Linking } from 'react-native';
import {
  initialize,
  requestPermission,
  getGrantedPermissions,
  aggregateRecord,
  aggregateGroupByPeriod,
  getSdkStatus,
  SdkAvailabilityStatus,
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

  return {
    steps: Math.round(steps.COUNT_TOTAL ?? 0),
    calories: calories ? Math.round(calories.ENERGY_TOTAL?.inKilocalories ?? 0) : null,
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
