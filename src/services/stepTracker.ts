import { AppState, type AppStateStatus } from 'react-native';

import {
  initHealthConnect,
  requestHealthPermissions,
  checkHealthPermissions,
  getTodayHealthSnapshot,
  getStepHistory,
  isHealthConnectAvailable,
  getHealthConnectStatus,
  type HealthSnapshot,
  type StepRecord,
  type HealthConnectStatus,
} from './healthConnect';
import { updateTodayMetrics } from './offlineDatabase';

// ─── Types ────────────────────────────────────────────────────────────────────

export type StepTrackerState = {
  steps: number;
  calories: number;
  distanceKm: number;
  source: 'health_connect' | 'none';
  lastUpdated: Date | null;
  /** Whether Health Connect is connected and permissions are granted */
  connected: boolean;
  /** Detailed status of Health Connect */
  healthConnectStatus: HealthConnectStatus;
  /** Whether permissions have been granted */
  permissionsGranted: boolean;
};

type StepListener = (state: StepTrackerState) => void;

// ─── Singleton Tracker ────────────────────────────────────────────────────────

const POLL_INTERVAL_MS = 15_000; // 15 seconds for more real-time feel

let currentState: StepTrackerState = {
  steps: 0,
  calories: 0,
  distanceKm: 0,
  source: 'none',
  lastUpdated: null,
  connected: false,
  healthConnectStatus: 'not_android',
  permissionsGranted: false,
};

let listeners: StepListener[] = [];
let pollTimer: ReturnType<typeof setInterval> | null = null;
let appStateSubscription: ReturnType<typeof AppState.addEventListener> | null = null;
let isRunning = false;
let healthConnectReady = false;

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Initialize the step tracker with Health Connect.
 * Call once at app startup. Does NOT request permissions automatically —
 * call requestPermissions() separately to show the permission UI.
 */
export async function startStepTracker(): Promise<void> {
  if (isRunning) return;
  isRunning = true;

  // Try to initialize Health Connect
  await connectToHealthConnect();

  // Initial fetch (will return 0s if not connected)
  await fetchAndUpdate();

  // Start polling
  pollTimer = setInterval(fetchAndUpdate, POLL_INTERVAL_MS);

  // Listen for app state changes (re-sync on foreground)
  appStateSubscription = AppState.addEventListener('change', handleAppStateChange);
}

/**
 * Attempt to connect to Health Connect and request permissions.
 * Call this when user explicitly taps "Connect to Health Connect".
 * Returns true if successfully connected and permissions granted.
 */
export async function requestPermissions(): Promise<boolean> {
  const initialized = await initHealthConnect();
  if (!initialized) {
    currentState = {
      ...currentState,
      connected: false,
      healthConnectStatus: getHealthConnectStatus(),
      permissionsGranted: false,
    };
    notifyListeners();
    return false;
  }

  const granted = await requestHealthPermissions();
  healthConnectReady = granted;

  currentState = {
    ...currentState,
    connected: granted,
    healthConnectStatus: getHealthConnectStatus(),
    permissionsGranted: granted,
    source: granted ? 'health_connect' : 'none',
  };
  notifyListeners();

  if (granted) {
    // Immediately fetch data after permissions are granted
    await fetchAndUpdate();
  }

  return granted;
}

/**
 * Stop the step tracker. Call on cleanup.
 */
export function stopStepTracker(): void {
  isRunning = false;

  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }

  if (appStateSubscription) {
    appStateSubscription.remove();
    appStateSubscription = null;
  }
}

/**
 * Subscribe to step tracker updates.
 * Returns an unsubscribe function.
 */
export function subscribeToSteps(listener: StepListener): () => void {
  listeners.push(listener);
  // Immediately emit current state
  listener(currentState);

  return () => {
    listeners = listeners.filter((l) => l !== listener);
  };
}

/**
 * Get the current step tracker state.
 */
export function getStepTrackerState(): StepTrackerState {
  return currentState;
}

/**
 * Force an immediate refresh of step data.
 */
export async function refreshSteps(): Promise<StepTrackerState> {
  await fetchAndUpdate();
  return currentState;
}

/**
 * Get step history from Health Connect.
 */
export async function getTrackerStepHistory(days: number = 7): Promise<StepRecord[]> {
  if (healthConnectReady) {
    return getStepHistory(days);
  }
  return [];
}

// ─── Internal ─────────────────────────────────────────────────────────────────

/**
 * Attempt to connect to Health Connect (init + check permissions).
 * Does NOT trigger the permission UI — just checks if already granted.
 */
async function connectToHealthConnect(): Promise<void> {
  const available = await isHealthConnectAvailable();

  if (!available) {
    healthConnectReady = false;
    currentState = {
      ...currentState,
      connected: false,
      healthConnectStatus: getHealthConnectStatus(),
      permissionsGranted: false,
    };
    notifyListeners();
    return;
  }

  const initialized = await initHealthConnect();
  if (!initialized) {
    healthConnectReady = false;
    currentState = {
      ...currentState,
      connected: false,
      healthConnectStatus: getHealthConnectStatus(),
      permissionsGranted: false,
    };
    notifyListeners();
    return;
  }

  // Check if permissions are already granted (without prompting)
  const hasPermissions = await checkHealthPermissions();

  if (hasPermissions) {
    healthConnectReady = true;
    currentState = {
      ...currentState,
      connected: true,
      healthConnectStatus: 'available',
      permissionsGranted: true,
      source: 'health_connect',
    };
    notifyListeners();

    // Now it's safe to fetch data
    await fetchAndUpdate();
  } else {
    // Permissions not granted — user needs to connect via the banner
    healthConnectReady = false;
    currentState = {
      ...currentState,
      connected: false,
      healthConnectStatus: 'available',
      permissionsGranted: false,
    };
    notifyListeners();
  }
}

async function fetchAndUpdate(): Promise<void> {
  if (!healthConnectReady) return;

  try {
    const snapshot: HealthSnapshot = await getTodayHealthSnapshot();

    currentState = {
      ...currentState,
      steps: snapshot.steps,
      calories: snapshot.calories,
      distanceKm: snapshot.distanceKm,
      source: 'health_connect',
      lastUpdated: new Date(),
      connected: true,
      permissionsGranted: true,
    };

    // Persist to SQLite
    await updateTodayMetrics({
      steps: snapshot.steps,
      calories_burnt: snapshot.calories,
    });

    // Notify listeners
    notifyListeners();
  } catch (error: any) {
    console.error('[StepTracker] Fetch failed:', error);

    // If we get a SecurityException, permissions were revoked
    const errorMsg = error?.message ?? String(error);
    if (errorMsg.includes('SecurityException') || errorMsg.includes('permission')) {
      console.warn('[StepTracker] Permission lost — disabling Health Connect reads');
      healthConnectReady = false;
      currentState = {
        ...currentState,
        connected: false,
        permissionsGranted: false,
        source: 'none',
      };
      notifyListeners();
    }
  }
}

function handleAppStateChange(nextState: AppStateStatus): void {
  if (nextState === 'active') {
    // App came to foreground — try reconnecting if not connected
    if (!healthConnectReady) {
      void connectToHealthConnect();
    } else {
      void fetchAndUpdate();
    }
  }
}

function notifyListeners(): void {
  for (const listener of listeners) {
    try {
      listener(currentState);
    } catch (error) {
      console.error('[StepTracker] Listener error:', error);
    }
  }
}
