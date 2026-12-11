import { AppState, Platform, type AppStateStatus } from 'react-native';
import { Pedometer } from 'expo-sensors';

import {
  initHealthConnect,
  requestHealthPermissions,
  checkHealthPermissions,
  getTodayHealthSnapshot,
  getStepHistory,
  isHealthConnectAvailable,
  getHealthConnectStatus,
  type StepRecord,
  type HealthConnectStatus,
} from './healthConnect';
import { updateTodayMetrics } from './offlineDatabase';
import { toLocalDateKey } from '../utils/date';

// ─── Types ────────────────────────────────────────────────────────────────────

export type StepTrackerState = {
  steps: number;
  calories: number | null;
  distanceKm: number;
  source: 'health_connect' | 'none';
  /** Last successful read from Health Connect. */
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

const POLL_INTERVAL_MS = 15_000;

let currentState: StepTrackerState = {
  steps: 0,
  calories: null,
  distanceKm: 0,
  source: 'none',
  lastUpdated: null,
  connected: false,
  healthConnectStatus: 'not_android',
  permissionsGranted: false,
};

/** The local day the numbers in currentState belong to. */
let stateDayKey = '';
let listeners: StepListener[] = [];
let pollTimer: ReturnType<typeof setInterval> | null = null;
let appStateSubscription: ReturnType<typeof AppState.addEventListener> | null = null;
let isRunning = false;
let healthConnectReady = false;
let fetchInFlight: Promise<void> | null = null;
let lastSaved: { dayKey: string; steps: number; calories: number | null } | null = null;

// ─── Live steps between Health Connect syncs ──────────────────────────────────
//
// Health Connect only changes when apps like Google Fit sync to it, which can
// take many minutes. While Vyana is open, the phone's step sensor fills the gap.
//
// After any read, (Health Connect total) + (sensor steps since that read) is a
// safe count: the two parts cover different time, so nothing is counted twice.
// That stays true for every earlier read too, so we keep the best one:
//   steps = max over today's reads of (total − sensor count at the read) + sensor count now.
// A lagging read (one that hasn't caught up with steps the sensor already saw)
// therefore never pulls the live count back.

let pedometerSubscription: { remove: () => void } | null = null;
/** Steps counted by the sensor since Vyana subscribed to it. */
let sensorSteps = 0;
/** Best (Health Connect total − sensor count at that read) seen today. */
let liveBase: { dayKey: string; offset: number } | null = null;

function liveEstimate(dayKey: string) {
  if (!liveBase || liveBase.dayKey !== dayKey) return 0;
  return liveBase.offset + sensorSteps;
}

let lastLiveNotify = 0;

function handleSensorSteps({ steps }: { steps: number }) {
  sensorSteps = steps;
  const today = toLocalDateKey();
  if (!healthConnectReady || stateDayKey !== today) return;
  const estimate = liveEstimate(today);
  if (estimate <= currentState.steps) return;
  currentState = { ...currentState, steps: estimate };
  // The sensor fires about once per step; redraw at most once a second.
  // (The next Health Connect poll always sends the latest count.)
  const now = Date.now();
  if (now - lastLiveNotify >= 1000) {
    lastLiveNotify = now;
    notifyListeners();
  }
}

/**
 * Starts the phone's step sensor. Asks for the activity permission only when
 * `askPermission` is true or the user has never been asked.
 */
async function startLiveSteps(askPermission: boolean): Promise<void> {
  if (pedometerSubscription || Platform.OS !== 'android') return;
  try {
    if (!(await Pedometer.isAvailableAsync())) return;
    let permission = await Pedometer.getPermissionsAsync();
    if (!permission.granted && (askPermission || permission.status === 'undetermined') && permission.canAskAgain) {
      permission = await Pedometer.requestPermissionsAsync();
    }
    if (!permission.granted || pedometerSubscription) return;
    sensorSteps = 0;
    liveBase = null; // the next Health Connect read sets the starting point
    pedometerSubscription = Pedometer.watchStepCount(handleSensorSteps);
  } catch (error) {
    console.warn('[StepTracker] Live step sensor unavailable:', error);
  }
}

function stopLiveSteps() {
  pedometerSubscription?.remove();
  pedometerSubscription = null;
  liveBase = null;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Initialize the step tracker with Health Connect.
 * Call once at app startup. Does NOT request Health Connect permissions —
 * call requestPermissions() separately to show the permission UI.
 */
export async function startStepTracker(): Promise<void> {
  if (isRunning) return;
  isRunning = true;

  await connectToHealthConnect();

  pollTimer = setInterval(() => void fetchAndUpdate(), POLL_INTERVAL_MS);
  appStateSubscription = AppState.addEventListener('change', handleAppStateChange);
}

/**
 * Connect to Health Connect and request permissions (shows the permission UI).
 * Call when the user taps "Connect". Also turns on live steps.
 * Returns true if connected with steps permission granted.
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
    await startLiveSteps(true);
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

  stopLiveSteps();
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
 * Step history from Health Connect, one entry per local day. Throws on a failed
 * read, so callers can keep the history they already have.
 */
export async function getTrackerStepHistory(days: number = 7): Promise<StepRecord[]> {
  if (!healthConnectReady) return [];
  return getStepHistory(days);
}

// ─── Internal ─────────────────────────────────────────────────────────────────

function setDisconnected() {
  healthConnectReady = false;
  currentState = {
    ...currentState,
    connected: false,
    healthConnectStatus: getHealthConnectStatus(),
    permissionsGranted: false,
  };
  notifyListeners();
}

/**
 * Connect to Health Connect if the user has already granted permission
 * (never shows the permission UI), then read today's numbers.
 */
async function connectToHealthConnect(): Promise<void> {
  if (!(await isHealthConnectAvailable()) || !(await initHealthConnect())) {
    setDisconnected();
    return;
  }

  if (!(await checkHealthPermissions())) {
    // The user connects through the banner on the dashboard.
    healthConnectReady = false;
    currentState = { ...currentState, connected: false, healthConnectStatus: 'available', permissionsGranted: false };
    notifyListeners();
    return;
  }

  healthConnectReady = true;
  currentState = {
    ...currentState,
    connected: true,
    healthConnectStatus: 'available',
    permissionsGranted: true,
    source: 'health_connect',
  };
  notifyListeners();

  await startLiveSteps(false);
  await fetchAndUpdate();
}

/** Reads today's totals. Overlapping calls share one read. */
function fetchAndUpdate(): Promise<void> {
  if (!healthConnectReady) return Promise.resolve();
  if (!fetchInFlight) {
    fetchInFlight = readHealthConnect().finally(() => {
      fetchInFlight = null;
    });
  }
  return fetchInFlight;
}

async function readHealthConnect(): Promise<void> {
  const today = toLocalDateKey();
  const sensorAtRead = sensorSteps;

  try {
    const snapshot = await getTodayHealthSnapshot();
    // Midnight passed during the read: the next poll reads the new day.
    if (toLocalDateKey() !== today) return;

    const sameDay = stateDayKey === today;
    const offset = snapshot.steps - sensorAtRead;
    liveBase =
      liveBase && liveBase.dayKey === today
        ? { dayKey: today, offset: Math.max(liveBase.offset, offset) }
        : { dayKey: today, offset };

    const steps = Math.max(sameDay ? currentState.steps : 0, snapshot.steps, liveEstimate(today));
    const calories = snapshot.calories ?? (sameDay ? currentState.calories : null);
    const distanceKm = snapshot.distanceKm ?? (sameDay ? currentState.distanceKm : 0);

    stateDayKey = today;
    currentState = {
      ...currentState,
      steps,
      calories,
      distanceKm,
      source: 'health_connect',
      lastUpdated: new Date(),
      connected: true,
      permissionsGranted: true,
    };
    notifyListeners();

    // Save to SQLite only when something changed, under today's local date.
    if (lastSaved?.dayKey !== today || lastSaved.steps !== steps || lastSaved.calories !== calories) {
      await updateTodayMetrics({ date: today, steps, calories_burnt: calories ?? undefined });
      lastSaved = { dayKey: today, steps, calories };
    }
  } catch (error: any) {
    const message = error?.message ?? String(error);
    if (message.includes('SecurityException') || message.toLowerCase().includes('permission')) {
      console.warn('[StepTracker] Health Connect permission lost — stopping reads');
      currentState = { ...currentState, source: 'none' };
      setDisconnected();
    } else {
      // Rate limits and brief outages: keep showing the last good numbers.
      console.warn('[StepTracker] Health Connect read failed, keeping last values:', message);
    }
  }
}

function handleAppStateChange(nextState: AppStateStatus): void {
  if (nextState !== 'active') return;
  // Back in the foreground: reconnect if needed (permission may have been granted
  // in the Health Connect app), otherwise read the latest numbers right away.
  if (!healthConnectReady) void connectToHealthConnect();
  else void fetchAndUpdate();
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
