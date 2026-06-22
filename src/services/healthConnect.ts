import { Platform, Linking } from 'react-native';
import {
  initialize,
  requestPermission,
  getGrantedPermissions,
  readRecords,
  getSdkStatus,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';

// ─── Types ────────────────────────────────────────────────────────────────────

export type StepRecord = {
  date: string; // YYYY-MM-DD
  steps: number;
};

export type HealthSnapshot = {
  steps: number;
  calories: number;
  distanceKm: number;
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
 * Get today's health snapshot (steps, calories, distance) from Health Connect.
 */
export async function getTodayHealthSnapshot(): Promise<HealthSnapshot> {
  const fallback: HealthSnapshot = { steps: 0, calories: 0, distanceKm: 0 };

  if (!isInitialized) {
    const ok = await initHealthConnect();
    if (!ok) return fallback;
  }

  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  const timeRangeFilter = {
    operator: 'between' as const,
    startTime: startOfDay.toISOString(),
    endTime: now.toISOString(),
  };

  try {
    // Read steps
    const stepsResult = await readRecords('Steps', { timeRangeFilter });
    const totalSteps = stepsResult.records.reduce(
      (sum, record) => sum + (record.count ?? 0),
      0
    );

    // Read calories
    let totalCalories = 0;
    try {
      const caloriesResult = await readRecords('TotalCaloriesBurned', { timeRangeFilter });
      totalCalories = caloriesResult.records.reduce(
        (sum, record) => sum + (record.energy?.inKilocalories ?? 0),
        0
      );
    } catch {
      // Calories permission might not be granted
    }

    // Read distance
    let totalDistanceKm = 0;
    try {
      const distanceResult = await readRecords('Distance', { timeRangeFilter });
      totalDistanceKm = distanceResult.records.reduce(
        (sum, record) => sum + ((record.distance?.inMeters ?? 0) / 1000),
        0
      );
    } catch {
      // Distance permission might not be granted
    }

    return {
      steps: Math.round(totalSteps),
      calories: Math.round(totalCalories),
      distanceKm: Math.round(totalDistanceKm * 10) / 10,
    };
  } catch (error) {
    console.error('[HealthConnect] Read today snapshot failed:', error);
    return fallback;
  }
}

// ─── Historical Data ──────────────────────────────────────────────────────────

/**
 * Get step history for the past N days from Health Connect.
 * Returns an array of { date, steps } sorted oldest first.
 */
export async function getStepHistory(days: number = 7): Promise<StepRecord[]> {
  if (!isInitialized) {
    const ok = await initHealthConnect();
    if (!ok) return [];
  }

  const now = new Date();
  const startDate = new Date(now);
  startDate.setDate(startDate.getDate() - days);
  startDate.setHours(0, 0, 0, 0);

  const timeRangeFilter = {
    operator: 'between' as const,
    startTime: startDate.toISOString(),
    endTime: now.toISOString(),
  };

  try {
    const result = await readRecords('Steps', { timeRangeFilter });

    // Group steps by date
    const stepsByDate = new Map<string, number>();

    for (const record of result.records) {
      const recordDate = new Date(record.startTime).toISOString().slice(0, 10);
      const existing = stepsByDate.get(recordDate) ?? 0;
      stepsByDate.set(recordDate, existing + (record.count ?? 0));
    }

    // Build array for all requested days
    const history: StepRecord[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dateKey = date.toISOString().slice(0, 10);
      history.push({
        date: dateKey,
        steps: Math.round(stepsByDate.get(dateKey) ?? 0),
      });
    }

    return history;
  } catch (error) {
    console.error('[HealthConnect] Read step history failed:', error);
    return [];
  }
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
