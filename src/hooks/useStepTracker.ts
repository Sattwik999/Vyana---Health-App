import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  startStepTracker,
  stopStepTracker,
  subscribeToSteps,
  refreshSteps,
  getTrackerStepHistory,
  requestPermissions,
  type StepTrackerState,
} from '../services/stepTracker';
import {
  openHealthConnectPlayStore,
  openHealthConnectSettings,
  type StepRecord,
  type HealthConnectStatus,
} from '../services/healthConnect';
import { toLocalDateKey } from '../utils/date';

export type UseStepTrackerResult = {
  /** Current step count for today */
  steps: number;
  /** Calories burned today from Health Connect */
  calories: number | null;
  /** Distance in km today */
  distanceKm: number;
  /** Data source being used */
  source: StepTrackerState['source'];
  /** Last time data was fetched */
  lastUpdated: Date | null;
  /** Step history for chart display */
  stepHistory: StepRecord[];
  /** Whether history is loading */
  historyLoading: boolean;
  /** Whether Health Connect is connected and providing data */
  connected: boolean;
  /** Detailed Health Connect status */
  healthConnectStatus: HealthConnectStatus;
  /** Whether permissions are granted */
  permissionsGranted: boolean;
  /** Whether a connection attempt is in progress */
  connecting: boolean;
  /** Connect to Health Connect (requests permissions) */
  connect: () => Promise<boolean>;
  /** Open Play Store to install Health Connect */
  installHealthConnect: () => Promise<void>;
  /** Open Health Connect settings */
  openSettings: () => Promise<void>;
  /** Force a refresh */
  refresh: () => Promise<void>;
  /** Load history for N days */
  loadHistory: (days?: number) => Promise<void>;
};

/**
 * Hook that provides real-time step tracking with Health Connect integration.
 * Automatically starts polling on mount and stops on unmount.
 */
export function useStepTracker(historyDays: number = 7): UseStepTrackerResult {
  const [state, setState] = useState<StepTrackerState>({
    steps: 0,
    calories: null,
    distanceKm: 0,
    source: 'none',
    lastUpdated: null,
    connected: false,
    healthConnectStatus: 'not_android',
    permissionsGranted: false,
  });

  const [stepHistory, setStepHistory] = useState<StepRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const mountedRef = useRef(true);

  // Start tracker and subscribe
  useEffect(() => {
    mountedRef.current = true;

    // Start the singleton tracker
    void startStepTracker();

    // Subscribe to updates
    const unsubscribe = subscribeToSteps((newState) => {
      if (mountedRef.current) {
        setState(newState);
      }
    });

    return () => {
      mountedRef.current = false;
      unsubscribe();
    };
  }, []);

  // Load history
  const loadHistory = useCallback(async (days: number = historyDays) => {
    setHistoryLoading(true);
    try {
      const history = await getTrackerStepHistory(days);
      if (mountedRef.current) {
        setStepHistory(history);
      }
    } catch (error) {
      console.error('[useStepTracker] Load history failed:', error);
    } finally {
      if (mountedRef.current) {
        setHistoryLoading(false);
      }
    }
  }, [historyDays]);

  // Load history when connected and on mount
  useEffect(() => {
    if (state.connected) {
      void loadHistory();
    } else {
      setHistoryLoading(false);
    }
  }, [state.connected, loadHistory]);

  // Connect to Health Connect (show permission UI)
  const connect = useCallback(async (): Promise<boolean> => {
    setConnecting(true);
    try {
      const success = await requestPermissions();
      if (success) {
        await loadHistory();
      }
      return success;
    } finally {
      if (mountedRef.current) {
        setConnecting(false);
      }
    }
  }, [loadHistory]);

  // Refresh on demand
  const refresh = useCallback(async () => {
    await refreshSteps();
    await loadHistory();
  }, [loadHistory]);

  // History is read less often than today's count, so keep today's bar in step
  // with the live number.
  const todayKey = toLocalDateKey();
  const mergedHistory = useMemo(
    () =>
      stepHistory.map((record) =>
        record.date === todayKey ? { ...record, steps: Math.max(record.steps, state.steps) } : record,
      ),
    [stepHistory, state.steps, todayKey],
  );

  return {
    steps: state.steps,
    calories: state.calories,
    distanceKm: state.distanceKm,
    source: state.source,
    lastUpdated: state.lastUpdated,
    stepHistory: mergedHistory,
    historyLoading,
    connected: state.connected,
    healthConnectStatus: state.healthConnectStatus,
    permissionsGranted: state.permissionsGranted,
    connecting,
    connect,
    installHealthConnect: openHealthConnectPlayStore,
    openSettings: openHealthConnectSettings,
    refresh,
    loadHistory,
  };
}
