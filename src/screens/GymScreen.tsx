import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState, useRef, type ComponentProps } from 'react';
import {
  Alert,
  AppState,
  Image,
  ScrollView,
  Vibration,
  Modal,
  Platform,
  Pressable,
  SectionList,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';

import { ExercisePoseImages, ExerciseThumb } from '../components/ExerciseArt';
import { ScreenContainer } from '../components/ScreenContainer';
import { colors, radius, spacing } from '../constants/theme';
import { toLocalDateKey } from '../utils/date';
import { getExerciseDetail } from '../data/exerciseDetails';
import { getStoredJson, getUserProfile, setStoredJson } from '../services/offlineDatabase';
import { requestWorkoutWriteAccess, saveWorkoutToHealthConnect } from '../services/healthConnect';
import { bodyWeightKg, estimateWorkoutCalories } from '../utils/workoutCalories';
import { cancelReminders, scheduleRestTimerAlert } from '../services/reminders';
import type { SavedWorkoutSession, WorkoutSetRecord } from '../types/models';
import { useWorkoutStartStore } from '../store/useWorkoutStartStore';
import { firstNumber, fromPlanDay, lastSetsFor } from '../utils/workoutStart';
import { exerciseHistory, nextPlanDay, topLifts, weekSummary, type LoggedSet } from '../utils/workoutProgress';
import { parseRepRange, suggestNext, type WeightSuggestion } from '../utils/weightSuggestion';
import { curatedWorkoutPlans } from '../data/workoutPlans';
import { useWorkoutPlanStore } from '../store/useWorkoutPlanStore';
import { summarizeWorkout, type WorkoutSummaryData } from '../utils/workoutSummary';
import type { RootStackParamList } from '../navigation/types';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { useSavedWorkoutStore } from '../store/useSavedWorkoutStore';
import {
  exerciseSections,
  workoutCategories,
  type ExerciseTemplate,
  type WorkoutCategory,
} from '../utils/exerciseCatalog';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type WorkoutSetState = {
  id: string;
  setNumber: number;
  weight: string;
  reps: string;
  completed: boolean;
  /** This set last time, "60×8". */
  previous?: string;
};

type WorkoutExerciseState = {
  id: string;
  template: ExerciseTemplate;
  notes: string;
  restTimerEnabled: boolean;
  previousLabel: string;
  sets: WorkoutSetState[];
  /** A plan's target, "4 × 8-12". */
  target?: string;
  /** A plan's rest between sets; otherwise the Settings rest length. */
  restSeconds?: number;
  /** What to try this time, from the last workouts with this exercise. */
  suggestion?: WeightSuggestion;
};

/** How to build an exercise: from a plan (sets, target, rest) or a past workout (exact sets). */
type ExerciseStartOptions = {
  sets?: number;
  targetReps?: string;
  setLog?: WorkoutSetRecord[];
  restSeconds?: number;
};

type WorkoutSettings = {
  defaultSetCount: number;
  defaultReps: number;
  /** New exercises start with the rest timer on. */
  autoRestTimer: boolean;
  /** Rest length after each ticked set. */
  restSeconds: number;
  /** Android: finished workouts are also saved to Health Connect. */
  saveToHealthConnect: boolean;
};

const REST_OPTIONS = [60, 90, 120, 180];

const categoryIcons: Record<WorkoutCategory, IconName> = {
  Chest: 'heart-pulse',
  Back: 'arrow-up-down-bold',
  Shoulders: 'arm-flex-outline',
  Legs: 'run',
  Abs: 'circle-outline',
  Biceps: 'arm-flex',
  Triceps: 'arm-flex',
};

const categoryColors: Record<WorkoutCategory, string> = {
  Chest: '#38BDF8',
  Back: '#22C55E',
  Shoulders: '#8B5CF6',
  Legs: '#A78BFA',
  Abs: '#F59E0B',
  Biceps: '#F97316',
  Triceps: '#EF4444',
};

const defaultSettings: WorkoutSettings = {
  defaultSetCount: 1,
  defaultReps: 12,
  autoRestTimer: true,
  restSeconds: 90,
  saveToHealthConnect: false,
};

// The workout in progress and the Gym settings are saved on the phone, so closing the app
// (or Android closing it in the background) doesn't lose them.
const ACTIVE_WORKOUT_KEY = 'gym.activeWorkout';
const GYM_SETTINGS_KEY = 'gym.settings';

type ActiveWorkoutSnapshot = {
  /** When the workout started (ms); the timer counts from here. */
  startedAt: number;
  exercises: WorkoutExerciseState[];
  minimized: boolean;
  /** "Push Pull Legs · Day 1 - Push" when started from a plan. */
  title?: string;
  plan?: { id: string; day: number };
};

/** The saved workout in progress, if it can be read back. */
function readActiveWorkout(value: unknown): ActiveWorkoutSnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const saved = value as Partial<ActiveWorkoutSnapshot>;
  if (typeof saved.startedAt !== 'number' || !Array.isArray(saved.exercises)) return null;
  const readable = saved.exercises.every(
    (exercise) => typeof exercise?.id === 'string' && typeof exercise.template?.name === 'string' && Array.isArray(exercise.sets),
  );
  if (!readable) return null;
  return {
    startedAt: saved.startedAt,
    exercises: saved.exercises,
    minimized: Boolean(saved.minimized),
    title: typeof saved.title === 'string' ? saved.title : undefined,
    plan: saved.plan && typeof saved.plan.id === 'string' && typeof saved.plan.day === 'number' ? saved.plan : undefined,
  };
}

function readSettings(value: unknown): WorkoutSettings | null {
  if (!value || typeof value !== 'object') return null;
  const saved = value as Partial<WorkoutSettings>;
  if (typeof saved.defaultSetCount !== 'number' || typeof saved.defaultReps !== 'number') return null;
  const restSeconds = typeof saved.restSeconds === 'number' && saved.restSeconds >= 15 ? saved.restSeconds : defaultSettings.restSeconds;
  return {
    defaultSetCount: saved.defaultSetCount,
    defaultReps: saved.defaultReps,
    autoRestTimer: Boolean(saved.autoRestTimer),
    restSeconds,
    saveToHealthConnect: Boolean(saved.saveToHealthConnect),
  };
}

const warnNotSaved = (error: unknown) => console.warn('Could not save the workout in progress', error);

/** "1:30" for 90 seconds. */
const formatRest = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** "60 kg × 8"; whole numbers without decimals. */
const formatSet = (weight: number | string, reps: number | string) => `${Number(weight) || 0} kg × ${Number(reps) || 0}`;
/** A set for display; bodyweight sets show reps only. */
const liftText = ({ weight, reps }: LoggedSet) => (weight > 0 ? `${weight} kg × ${reps}` : `${reps} reps`);

const WEEK_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "today", "yesterday", "3 days ago", or "9 Dec". */
function relativeDay(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  const now = new Date();
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(y, m - 1, d).getTime()) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return `${d} ${SHORT_MONTHS[m - 1]}`;
}

/** 3305 → "3,305"; 12500 → "12.5k". */
function formatKg(value: number) {
  if (value >= 10000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** A name from the muscle groups trained: "Chest & Triceps workout". */
function workoutName(exercises: WorkoutExerciseState[]) {
  const groups = [...new Set(exercises.map((e) => e.template.category))];
  if (groups.length === 0) return 'Workout';
  return `${groups.slice(0, 2).join(' & ')}${groups.length > 2 ? ' +' : ''} workout`;
}

/** Keeps the screen on while it's shown: rendered only during a workout. */
function KeepScreenOn() {
  useKeepAwake('vyana-workout');
  return null;
}

export function GymScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const workouts = useWorkoutStore((state) => state.workouts);
  const addWorkout = useWorkoutStore((state) => state.addWorkout);
  const addSavedWorkout = useSavedWorkoutStore((state) => state.addSavedWorkout);
  const addSession = useWorkoutStore((state) => state.addSession);
  const sessions = useWorkoutStore((state) => state.sessions);
  const startRequest = useWorkoutStartStore((state) => state.request);
  const clearStartRequest = useWorkoutStartStore((state) => state.clear);
  const requestStart = useWorkoutStartStore((state) => state.start);
  const customPlans = useWorkoutPlanStore((state) => state.customPlans);

  // ── Progress on the landing ──
  const todayKey = toLocalDateKey(new Date());
  const upNext = useMemo(() => nextPlanDay(sessions, [...customPlans, ...curatedWorkoutPlans]), [sessions, customPlans]);
  // todayKey: the week rolls over while the app stays open.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const week = useMemo(() => weekSummary(sessions), [sessions, todayKey]);
  const lifts = useMemo(() => topLifts(sessions, workouts), [sessions, workouts]);

  // Body weight from the profile, for the calories estimate.
  const [bodyWeight, setBodyWeight] = useState<number | null>(null);
  useEffect(() => {
    getUserProfile()
      .then((profile) => setBodyWeight(bodyWeightKg(profile)))
      .catch(() => setBodyWeight(null));
  }, []);
  const insets = useSafeAreaInsets();
  const savedWorkouts = useSavedWorkoutStore((state) => state.savedWorkouts);

  const [sessionActive, setSessionActive] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [exercises, setExercises] = useState<WorkoutExerciseState[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerCategory, setPickerCategory] = useState<WorkoutCategory | 'All'>('All');
  const [expandedPickerExercise, setExpandedPickerExercise] = useState<string | null>(null);
  const [selectedPickerExercises, setSelectedPickerExercises] = useState<ExerciseTemplate[]>([]);
  const [settings, setSettings] = useState<WorkoutSettings>(defaultSettings);
  const [timerModalVisible, setTimerModalVisible] = useState(false);
  const [timerHours, setTimerHours] = useState('0');
  const [timerMinutes, setTimerMinutes] = useState('0');
  const [isMinimized, setIsMinimized] = useState(false);
  

  // Keep timerHours/timerMinutes as source of truth for countdown; no seeker state.
  const [countdownSeconds, setCountdownSeconds] = useState<number>(0);
  const [countdownActive, setCountdownActive] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  // Set when the workout came from a plan or a past workout; otherwise named from its muscles.
  const [workoutTitle, setWorkoutTitle] = useState<string | null>(null);
  // The plan day this workout is, kept with it in history.
  const [workoutPlan, setWorkoutPlan] = useState<{ id: string; day: number } | null>(null);
  const [summary, setSummary] = useState<WorkoutSummaryData | null>(null);
  const [saveAsRoutine, setSaveAsRoutine] = useState(false);

  // Counted from the start time rather than tick by tick, so it stays right after the app
  // was in the background or closed.
  useEffect(() => {
    if (!sessionActive || startedAt === null) {
      return undefined;
    }

    const tick = () => setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);

    return () => clearInterval(timer);
  }, [sessionActive, startedAt]);

  // ── Saving the workout in progress ──
  // Saving starts only after the saved copy was read, so an empty screen can't overwrite it.
  const restoredRef = useRef(false);
  const sessionActiveRef = useRef(sessionActive);
  sessionActiveRef.current = sessionActive;
  const snapshotRef = useRef<ActiveWorkoutSnapshot | null>(null);
  snapshotRef.current =
    sessionActive && startedAt !== null
      ? { startedAt, exercises, minimized: isMinimized, title: workoutTitle ?? undefined, plan: workoutPlan ?? undefined }
      : null;
  // True once the saved workout was read, so a workout handed over from a plan waits for it.
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getStoredJson<unknown>(ACTIVE_WORKOUT_KEY), getStoredJson<unknown>(GYM_SETTINGS_KEY)])
      .then(([active, storedSettings]) => {
        if (cancelled) return;
        const savedSettings = readSettings(storedSettings);
        if (savedSettings) setSettings(savedSettings);
        const saved = readActiveWorkout(active);
        // Don't replace a workout the user started while this was loading.
        if (saved && !sessionActiveRef.current) {
          setExercises(saved.exercises);
          setStartedAt(saved.startedAt);
          setWorkoutTitle(saved.title ?? null);
          setWorkoutPlan(saved.plan ?? null);
          setIsMinimized(saved.minimized);
          setSessionActive(true);
        }
      })
      .catch((error) => console.warn('Could not restore the workout in progress', error))
      .finally(() => {
        if (!cancelled) {
          restoredRef.current = true;
          setRestored(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!restoredRef.current) return undefined;
    const timer = setTimeout(() => {
      setStoredJson(ACTIVE_WORKOUT_KEY, snapshotRef.current).catch(warnNotSaved);
    }, 400);
    return () => clearTimeout(timer);
  }, [sessionActive, startedAt, exercises, isMinimized, workoutTitle, workoutPlan]);

  // Save straight away when the app goes to the background, where Android may close it.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active' && restoredRef.current) {
        setStoredJson(ACTIVE_WORKOUT_KEY, snapshotRef.current).catch(warnNotSaved);
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!restoredRef.current) return;
    setStoredJson(GYM_SETTINGS_KEY, settings).catch((error) => console.warn('Could not save Gym settings', error));
  }, [settings]);

  // ── Starting from a plan day or a past workout ──
  useEffect(() => {
    if (!startRequest || !restored) return;
    clearStartRequest();
    const planned = startRequest.exercises.map((item) =>
      makeExercise(item.template, { sets: item.sets, targetReps: item.targetReps, setLog: item.setLog, restSeconds: item.restSeconds }),
    );
    const begin = (mode: 'replace' | 'add') => {
      if (mode === 'replace') {
        skipRest();
        setExercises(planned);
        setStartedAt(Date.now());
        setWorkoutTitle(startRequest.title);
        setWorkoutPlan(startRequest.plan ?? null);
        // Open the first exercise; the rest wait their turn.
        setExpandedExercises(Object.fromEntries(planned.slice(1).map((exercise) => [exercise.id, false])));
      } else {
        setExercises((current) => [...current, ...planned]);
        setStartedAt((current) => current ?? Date.now());
      }
      setSessionActive(true);
      setIsMinimized(false);
    };
    if (sessionActive && exercises.length > 0) {
      Alert.alert('A workout is in progress', `Start "${startRequest.title}" instead, or add its exercises to this one?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Add to it', onPress: () => begin('add') },
        { text: 'Start new', style: 'destructive', onPress: () => begin('replace') },
      ]);
    } else {
      begin('replace');
    }
    // makeExercise reads the latest history and settings; the request is what triggers this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startRequest, restored]);

  // ── Rest timer: starts when a set is ticked ──
  const [rest, setRest] = useState<{ endsAt: number; exerciseName: string } | null>(null);
  const [restLeft, setRestLeft] = useState(0);
  const restRef = useRef(rest);
  restRef.current = rest;
  // A "rest is over" notification, scheduled only while the app is in the background.
  const restAlertRef = useRef<string | null>(null);

  const cancelRestAlert = () => {
    const id = restAlertRef.current;
    restAlertRef.current = null;
    if (id) void cancelReminders([id]);
  };

  const startRest = (seconds: number, exerciseName: string) => {
    cancelRestAlert();
    setRest({ endsAt: Date.now() + seconds * 1000, exerciseName });
  };

  const adjustRest = (deltaSeconds: number) => {
    setRest((current) => current && { ...current, endsAt: Math.max(Date.now() + 1000, current.endsAt + deltaSeconds * 1000) });
  };

  const skipRest = () => {
    cancelRestAlert();
    setRest(null);
  };

  useEffect(() => {
    if (!rest) return undefined;
    const tick = () => {
      const left = Math.ceil((rest.endsAt - Date.now()) / 1000);
      if (left > 0) {
        setRestLeft(left);
        return;
      }
      cancelRestAlert();
      setRest(null);
      // Buzz only if the rest just ended on screen; if it ended in the background, the
      // notification already said so.
      if (AppState.currentState === 'active' && Date.now() - rest.endsAt < 2000) {
        Vibration.vibrate([0, 350, 150, 350]);
      }
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [rest]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        cancelRestAlert();
        return;
      }
      const current = restRef.current;
      if (!current || restAlertRef.current) return;
      void scheduleRestTimerAlert((current.endsAt - Date.now()) / 1000, current.exerciseName).then((id) => {
        restAlertRef.current = id;
        // Back in the app before it was scheduled: the bar shows the rest instead.
        if (AppState.currentState === 'active') cancelRestAlert();
      });
    });
    return () => subscription.remove();
  }, []);

  // const startWorkout = () => {
  //   setSessionActive(true);
  //   setElapsedSeconds(0);
  //   setExercises([]);
  //   setPickerVisible(false);
  //   setSettingsVisible(false);
  // };

  // const resetWorkout = () => {
  //   setSessionActive(false);
  //   setElapsedSeconds(0);
  //   setExercises([]);
  //   setPickerVisible(false);
  //   setSettingsVisible(false);
  // };

  const startWorkout = () => {
  setSessionActive(true);
  setIsMinimized(false); // Add this line
  setStartedAt(Date.now());
  setElapsedSeconds(0);
  setExercises([]);
  setPickerVisible(false);
  setSettingsVisible(false);
};

const resetWorkout = () => {
  skipRest();
  setWorkoutTitle(null);
  setWorkoutPlan(null);
  setSummary(null);
  setSessionActive(false);
  setIsMinimized(false); // Add this line
  setStartedAt(null);
  setElapsedSeconds(0);
  setExercises([]);
  setPickerVisible(false);
  setSettingsVisible(false);
};
  const summarizeCurrent = () =>
    summarizeWorkout(
      exercises.map((exercise) => ({ name: exercise.template.name, sets: exercise.sets })),
      { workouts, sessions },
    );

  /** Shows the summary. Nothing is logged until Done, so closing the app here loses nothing. */
  const finishWorkout = () => {
    if (exercises.length === 0) {
      Alert.alert('Nothing to finish yet', 'Add an exercise, or discard this workout.');
      return;
    }
    setSaveAsRoutine(false);
    setSummary(summarizeCurrent());
  };

  const completeWorkout = () => {
    const result = summarizeCurrent();
    const date = toLocalDateKey();
    const title = workoutTitle ?? workoutName(exercises);
    const session = buildSession(`session-${Date.now()}`, title);
    addSession(session);
    if (settings.saveToHealthConnect) {
      const end = new Date();
      saveWorkoutToHealthConnect({
        id: session.id,
        title: session.name,
        notes: session.exercises
          .map((e) => `${e.name}: ${(e.setLog ?? []).filter((set) => set.completed || set.reps > 0).map((set) => (set.weight > 0 ? `${set.weight}×${set.reps}` : `${set.reps}`)).join(', ')}`)
          .join('\n')
          .slice(0, 1000),
        start: new Date(end.getTime() - session.durationSeconds * 1000),
        end,
        activeKcal: estimateWorkoutCalories(session.durationSeconds, bodyWeight),
      }).catch((error) => console.warn('Could not save the workout to Health Connect', error));
    }
    if (saveAsRoutine) saveWorkoutSession(title);
    // Each exercise's best set today becomes "last time" for next time.
    exercises.forEach((exercise, index) => {
      const done = result.exercises[index];
      if (!done?.best) return;
      addWorkout({
        id: `${exercise.id}-${Date.now()}`,
        workoutType: exercise.template.category.toLowerCase(),
        exerciseName: exercise.template.name,
        sets: done.setsDone,
        reps: done.best.reps,
        weight: done.best.weight,
        notes: exercise.notes.trim(),
        date,
      });
    });
    resetWorkout();
  };

  /** The workout as it stands, with every set, for history and Saved Workouts. */
  const buildSession = (id: string, name: string): SavedWorkoutSession => {
    const volume = summarizeCurrent().volume;

    return {
      id,
      name: name.trim() || workoutName(exercises),
      exercises: exercises.map((ex) => ({
        name: ex.template.name,
        category: ex.template.category,
        sets: ex.sets.length,
        reps: ex.sets[ex.sets.length - 1]?.reps || '0',
        weight: ex.sets[ex.sets.length - 1]?.weight || '0',
        setLog: ex.sets.map((set) => ({ weight: Number(set.weight) || 0, reps: Number(set.reps) || 0, completed: set.completed })),
        ...(ex.notes.trim() ? { notes: ex.notes.trim() } : {}),
      })),
      durationSeconds: elapsedSeconds,
      date: toLocalDateKey(),
      totalVolume: Math.round(volume),
      ...(workoutPlan ? { planId: workoutPlan.id, planDay: workoutPlan.day } : {}),
    };
  };

  const saveWorkoutSession = (name: string) => {
    addSavedWorkout(buildSession(`saved-${Date.now()}`, name));
  };

  // const discardWorkout = () => {
  //   if (!sessionActive && exercises.length === 0) {
  //     return;
  //   }

  //   setExercises((current) => current.slice(0, -1));
  // };
  const discardWorkout = () => {
  if (!sessionActive && exercises.length === 0) {
    return;
  }

  Alert.alert(
    'Discard Workout?',
    'Are you sure you want to discard this workout and go back?',
    [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Discard', 
        style: 'destructive', 
        // Calling resetWorkout sets sessionActive to false, returning you to the main screen
        onPress: () => resetWorkout() 
      },
    ]
  );
};

  const openExercisePicker = () => {
    setPickerVisible(true);
  };

  const closeExercisePicker = () => {
    setPickerVisible(false);
    setPickerQuery('');
    setPickerCategory('All');
    setExpandedPickerExercise(null);
    setSelectedPickerExercises([]);
  };

  const togglePickerSelection = (template: ExerciseTemplate) => {
    setSelectedPickerExercises((current) => {
      const exists = current.find((t) => t.id === template.id);
      if (exists) {
        return current.filter((t) => t.id !== template.id);
      }
      return [...current, template];
    });
  };

  const addSelectedExercises = () => {
    if (selectedPickerExercises.length === 0) return;
    for (const template of selectedPickerExercises) {
      addExercise(template);
    }
    closeExercisePicker();
  };

  const openSettings = () => {
    setSettingsVisible(true);
  };

  const toggleHealthConnect = async (on: boolean) => {
    if (!on) {
      setSettings((current) => ({ ...current, saveToHealthConnect: false }));
      return;
    }
    const access = await requestWorkoutWriteAccess();
    if (access === 'granted') {
      setSettings((current) => ({ ...current, saveToHealthConnect: true }));
      return;
    }
    Alert.alert(
      'Health Connect',
      access === 'unavailable'
        ? "Health Connect isn't available on this phone."
        : "Vyana wasn't allowed to save workouts. Allow it in Health Connect's settings. If you haven't installed the latest app build yet, install it first.",
    );
  };

  /**
   * An exercise ready to log: sets from a past workout (exact), or last time's sets for this
   * exercise, or the plan's set count and target; weight from last time when there is one.
   */
  const makeExercise = (template: ExerciseTemplate, options: ExerciseStartOptions = {}): WorkoutExerciseState => {
    // History is newest first, so these are the last time it was done.
    const previousEntry = workouts.find((workout) => workout.exerciseName.toLowerCase() === template.name.toLowerCase());
    // The best set last time, from the same history the Exercise History screen shows.
    const history = exerciseHistory(template.name, sessions, workouts);
    const lastEntry = history.at(-1);
    const previousLabel = lastEntry ? liftText(lastEntry.best) : '-';
    const suggestion = suggestNext(history, template, parseRepRange(options.targetReps)) ?? undefined;
    const lastSets = lastSetsFor(template.name, sessions);
    const defaultReps = firstNumber(options.targetReps) ?? (template.category === 'Abs' ? Math.max(15, settings.defaultReps) : settings.defaultReps);
    const count = options.setLog?.length ?? options.sets ?? lastSets?.length ?? Math.max(1, settings.defaultSetCount);
    const stamp = Date.now();

    return {
      id: `${template.id}-${stamp}-${Math.random().toString(36).slice(2, 6)}`,
      template,
      notes: '',
      restTimerEnabled: settings.autoRestTimer,
      previousLabel,
      target: options.targetReps ? `${options.sets ?? count} × ${options.targetReps}` : undefined,
      restSeconds: options.restSeconds,
      suggestion,
      sets: Array.from({ length: count }, (_, index) => {
        const exact = options.setLog?.[index];
        const previous = lastSets ? lastSets[Math.min(index, lastSets.length - 1)] : undefined;
        const weight = exact?.weight ?? previous?.weight ?? previousEntry?.weight ?? 0;
        const reps = exact?.reps || previous?.reps || defaultReps;
        return {
          id: `${template.id}-set-${index + 1}-${stamp}`,
          setNumber: index + 1,
          weight: weight > 0 ? String(weight) : '0',
          reps: String(reps),
          completed: false,
          previous: previous && lastSets && index < lastSets.length ? `${previous.weight}×${previous.reps}` : undefined,
        };
      }),
    };
  };

  /** Fills the sets not yet done with the suggested weight and reps. */
  const applySuggestion = (exerciseId: string) => {
    setExercises((current) =>
      current.map((exercise) => {
        const suggestion = exercise.suggestion;
        if (exercise.id !== exerciseId || !suggestion) return exercise;
        return {
          ...exercise,
          sets: exercise.sets.map((set) => (set.completed ? set : { ...set, weight: String(suggestion.weight), reps: String(suggestion.reps) })),
        };
      }),
    );
    Haptics.selectionAsync().catch(() => {});
  };

  const addExercise = (template: ExerciseTemplate) => {
    setExercises((current) => [...current, makeExercise(template)]);
    setSessionActive(true);
    setStartedAt((current) => current ?? Date.now());
  };

  const createCustomExercise = () => {
    const trimmedName = pickerQuery.trim();

    if (!trimmedName) {
      return;
    }

    const category = pickerCategory === 'All' ? 'Chest' : pickerCategory;

    addExercise({
      id: `custom-${Date.now()}`,
      name: trimmedName,
      category,
      focus: 'Custom',
      equipment: 'Bodyweight',
    });
    closeExercisePicker();
  };

  const updateExerciseNotes = (exerciseId: string, notes: string) => {
    setExercises((current) =>
      current.map((exercise) => (exercise.id === exerciseId ? { ...exercise, notes } : exercise)),
    );
  };

  const toggleRestTimer = (exerciseId: string) => {
    setExercises((current) =>
      current.map((exercise) =>
        exercise.id === exerciseId
          ? { ...exercise, restTimerEnabled: !exercise.restTimerEnabled }
          : exercise,
      ),
    );
  };

  const removeExercise = (exerciseId: string) => {
    setExercises((current) => current.filter((exercise) => exercise.id !== exerciseId));
  };

  /** Removes straight away if nothing was logged yet; otherwise asks first. */
  const confirmRemoveExercise = (exercise: WorkoutExerciseState) => {
    const done = exercise.sets.filter((set) => set.completed).length;
    if (done === 0 && !exercise.notes.trim()) {
      removeExercise(exercise.id);
      return;
    }
    const lost = done > 0 ? `Its ${done} completed set${done === 1 ? '' : 's'} will be lost.` : 'Its note will be lost.';
    Alert.alert(`Remove ${exercise.template.name}?`, lost, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeExercise(exercise.id) },
    ]);
  };

  const addSet = (exerciseId: string) => {
    setExercises((current) =>
      current.map((exercise) => {
        if (exercise.id !== exerciseId) {
          return exercise;
        }

        const lastSet = exercise.sets[exercise.sets.length - 1];

        return {
          ...exercise,
          sets: [
            ...exercise.sets,
            {
              id: `${exerciseId}-set-${exercise.sets.length + 1}-${Date.now()}`,
              setNumber: exercise.sets.length + 1,
              weight: lastSet?.weight || '0',
              reps: lastSet?.reps || settings.defaultReps.toString(),
              completed: false,
            },
          ],
        };
      }),
    );
  };

  const updateSet = (exerciseId: string, setId: string, field: 'weight' | 'reps', value: string) => {
    setExercises((current) =>
      current.map((exercise) => {
        if (exercise.id !== exerciseId) {
          return exercise;
        }

        return {
          ...exercise,
          sets: exercise.sets.map((set) => (set.id === setId ? { ...set, [field]: value } : set)),
        };
      }),
    );
  };

  const toggleSetCompletion = (exerciseId: string, setId: string) => {
    const exercise = exercises.find((e) => e.id === exerciseId);
    const set = exercise?.sets.find((s) => s.id === setId);
    if (exercise && set && !set.completed) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      if (exercise.restTimerEnabled) startRest(exercise.restSeconds ?? settings.restSeconds, exercise.template.name);
    }
    setExercises((current) =>
      current.map((exercise) => {
        if (exercise.id !== exerciseId) {
          return exercise;
        }

        return {
          ...exercise,
          sets: exercise.sets.map((set) => (set.id === setId ? { ...set, completed: !set.completed } : set)),
        };
      }),
    );
  };

  const filteredSections = useMemo(() => {
    const query = pickerQuery.trim().toLowerCase();

    return exerciseSections
      .map((section) => ({
        ...section,
        data: section.data.filter((exercise) => {
          const categoryMatch = pickerCategory === 'All' || exercise.category === pickerCategory;
          const queryMatch =
            !query ||
            exercise.name.toLowerCase().includes(query) ||
            exercise.focus.toLowerCase().includes(query) ||
            exercise.equipment.toLowerCase().includes(query);

          return categoryMatch && queryMatch;
        }),
      }))
      .filter((section) => section.data.length > 0);
  }, [pickerCategory, pickerQuery]);

  const totalSets = exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
  const completedSets = exercises.reduce((sum, exercise) => sum + exercise.sets.filter((s) => s.completed).length, 0);
  const totalVolume = exercises.reduce((sum, exercise) => {
    return (
      sum +
      exercise.sets.reduce((exerciseVolume, set) => {
        const weight = Number(set.weight) || 0;
        const reps = Number(set.reps) || 0;
        return exerciseVolume + weight * reps;
      }, 0)
    );
  }, 0);

  const [expandedExercises, setExpandedExercises] = useState<Record<string, boolean>>({});

  // Exercises are open unless the user closed them.
  const toggleExerciseExpand = (exerciseId: string) => {
    setExpandedExercises((current) => ({
      ...current,
      [exerciseId]: current[exerciseId] === false,
    }));
  };

  const isExerciseDone = (exercise: WorkoutExerciseState) => {
    return exercise.sets.length > 0 && exercise.sets.every((s) => s.completed);
  };

  const formatClock = (totalSeconds: number) => {
    const safeSeconds = Math.max(0, totalSeconds);
    const minutes = Math.floor(safeSeconds / 60)
      .toString()
      .padStart(2, '0');
    const seconds = (safeSeconds % 60).toString().padStart(2, '0');

    return `${minutes}:${seconds}`;
  };

  useEffect(() => {
    if (!countdownActive) {
      return undefined;
    }

    const timer = setInterval(() => {
      setCountdownSeconds((current) => {
        if (current <= 1) {
          clearInterval(timer);
          setCountdownActive(false);
          Alert.alert('Timer finished', 'Your workout timer has ended.');
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [countdownActive]);

  const renderWorkoutEmptyState = () => (
    <View style={styles.emptyStateCard}>
      <View style={styles.emptyIconWrap}>
        <MaterialCommunityIcons name="weight-lifter" size={34} color={colors.text} />
      </View>
      <Text variant="headlineSmall" style={styles.emptyTitle}>
        Get started
      </Text>
      <Text variant="bodyMedium" style={styles.emptySubtitle}>
        Add an exercise to start your workout
      </Text>

      <Pressable style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]} onPress={openExercisePicker}>
        <MaterialCommunityIcons name="plus" size={24} color={colors.text} />
        <Text variant="titleMedium" style={styles.primaryButtonText}>
          Add Exercise
        </Text>
      </Pressable>

      <View style={styles.secondaryButtonRow}>
        <Pressable style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]} onPress={openSettings}>
          <Text variant="titleMedium" style={styles.secondaryButtonText}>
            Settings
          </Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.secondaryButton, styles.destructiveButton, pressed && styles.buttonPressed]} onPress={discardWorkout}>
          <Text variant="titleMedium" style={styles.destructiveButtonText}>
            Discard Workout
          </Text>
        </Pressable>
      </View>
    </View>
  );

  const renderExerciseCard = (exercise: WorkoutExerciseState) => {
    const isExpanded = expandedExercises[exercise.id] !== false; // Open unless closed
    const done = isExerciseDone(exercise);

    return (
      <View key={exercise.id} style={styles.exerciseCard}>
        <View style={styles.exerciseHeader}>
          <Pressable
            style={styles.exerciseHeaderLeft}
            onPress={() => toggleExerciseExpand(exercise.id)}
            accessibilityRole="button"
            accessibilityLabel={`${exercise.template.name}, ${isExpanded ? 'close' : 'open'}`}
          >
            <ExerciseThumb
              name={exercise.template.name}
              size={40}
              borderRadius={10}
              color={categoryColors[exercise.template.category]}
              icon={categoryIcons[exercise.template.category]}
            />
            <View style={styles.exerciseHeaderText}>
              <Text variant="titleMedium" style={styles.exerciseName}>
                {exercise.template.name}
              </Text>
              <Text variant="bodySmall" style={styles.exerciseMeta}>
                {[exercise.template.category, exercise.template.equipment].filter(Boolean).join(' • ')}
              </Text>
              {exercise.target ? (
                <Text style={styles.exerciseTarget} numberOfLines={1}>
                  Target {exercise.target} reps
                </Text>
              ) : null}
            </View>
          </Pressable>

          <View style={styles.exerciseHeaderRight}>
            <View style={[styles.statusBadge, done && styles.statusBadgeDone]}>
              {done && <MaterialCommunityIcons name="check" size={14} color="#22C55E" />}
              <Text style={[styles.statusBadgeText, done && styles.statusBadgeTextDone]}>
                {done ? 'Done' : 'Pending'}
              </Text>
            </View>
            <Pressable
              onPress={() => toggleExerciseExpand(exercise.id)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={isExpanded ? 'Close exercise' : 'Open exercise'}
            >
              <MaterialCommunityIcons
                name={isExpanded ? 'chevron-up' : 'chevron-down'}
                size={24}
                color={colors.mutedText}
              />
            </Pressable>
          </View>
        </View>

        {isExpanded && (
          <View style={styles.exerciseBody}>
            <View style={styles.exerciseInfoRow}>
              {exercise.previousLabel && exercise.previousLabel !== '-' ? (
                <Pressable
                  style={styles.exerciseInfoItem}
                  onPress={() => navigation.navigate('ExerciseHistory', { name: exercise.template.name })}
                  accessibilityRole="button"
                  accessibilityLabel={`Last time ${exercise.previousLabel}. Open ${exercise.template.name} history`}
                  hitSlop={6}
                >
                  <MaterialCommunityIcons name="chart-line" size={15} color={colors.primary} />
                  <Text style={[styles.exerciseInfoText, styles.exerciseInfoLink]}>Last time: {exercise.previousLabel}</Text>
                </Pressable>
              ) : (
                <View style={styles.exerciseInfoItem}>
                  <MaterialCommunityIcons name="history" size={15} color={colors.mutedText} />
                  <Text style={styles.exerciseInfoText}>First time logging this</Text>
                </View>
              )}
              <Pressable
                style={styles.exerciseInfoItem}
                onPress={() => toggleRestTimer(exercise.id)}
                accessibilityRole="switch"
                accessibilityState={{ checked: exercise.restTimerEnabled }}
                accessibilityLabel={`Rest timer ${formatRest(exercise.restSeconds ?? settings.restSeconds)}`}
                hitSlop={8}
              >
                <MaterialCommunityIcons
                  name={exercise.restTimerEnabled ? 'timer-outline' : 'timer-off-outline'}
                  size={15}
                  color={exercise.restTimerEnabled ? colors.primary : colors.mutedText}
                />
                <Text style={[styles.exerciseInfoText, exercise.restTimerEnabled && { color: colors.primary }]}>
                  {exercise.restTimerEnabled ? `Rest ${formatRest(exercise.restSeconds ?? settings.restSeconds)}` : 'Rest off'}
                </Text>
              </Pressable>
            </View>

            {exercise.suggestion ? (() => {
              const suggestion = exercise.suggestion;
              const open = exercise.sets.filter((set) => !set.completed);
              const applied = open.length > 0 && open.every((set) => Number(set.weight) === suggestion.weight && Number(set.reps) === suggestion.reps);
              const tone = suggestion.change === 'up' ? colors.success : suggestion.change === 'down' ? colors.warning : colors.primary;
              return (
                <View style={[styles.suggestionRow, { borderColor: `${tone}55`, backgroundColor: `${tone}14` }]}>
                  <MaterialCommunityIcons
                    name={suggestion.change === 'up' ? 'trending-up' : suggestion.change === 'down' ? 'trending-down' : 'target'}
                    size={18}
                    color={tone}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.suggestionText}>{suggestion.text}</Text>
                    <Text style={styles.suggestionReason}>{suggestion.reason}</Text>
                  </View>
                  {applied ? (
                    <MaterialCommunityIcons name="check-circle" size={20} color={tone} accessibilityLabel="Suggestion in use" />
                  ) : open.length > 0 ? (
                    <Pressable
                      style={({ pressed }) => [styles.suggestionButton, { backgroundColor: tone }, pressed && styles.buttonPressed]}
                      onPress={() => applySuggestion(exercise.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Use ${suggestion.text.replace(/^Try /, '')} for the sets left`}
                      hitSlop={6}
                    >
                      <Text style={styles.suggestionButtonText}>Use</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })() : null}

            <View style={styles.setTableHeader}>
              <Text style={styles.setHeaderSet}>SET</Text>
              <Text style={styles.setHeaderPrevious}>PREVIOUS</Text>
              <Text style={styles.setHeaderKg}>KG</Text>
              <Text style={styles.setHeaderReps}>REPS</Text>
              <View style={styles.checkHeaderCell} />
            </View>

            {exercise.sets.map((set) => (
              <View key={set.id} style={[styles.setRow, set.completed && styles.setRowCompleted]}>
                <Text style={styles.setNumber}>{set.setNumber}</Text>
                <Text style={styles.setPrevious} numberOfLines={1}>
                  {set.previous ?? '—'}
                </Text>
                <TextInput
                  mode="flat"
                  value={set.weight}
                  onChangeText={(value) => updateSet(exercise.id, set.id, 'weight', value.replace(/[^0-9.]/g, ''))}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={colors.mutedText}
                  style={styles.compactInput}
                  underlineColor="transparent"
                  activeUnderlineColor="transparent"
                  textColor={colors.text}
                  contentStyle={styles.compactInputContent}
                />
                <TextInput
                  mode="flat"
                  value={set.reps}
                  onChangeText={(value) => updateSet(exercise.id, set.id, 'reps', value.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor={colors.mutedText}
                  style={styles.compactInput}
                  underlineColor="transparent"
                  activeUnderlineColor="transparent"
                  textColor={colors.text}
                  contentStyle={styles.compactInputContent}
                />
                <Pressable
                  onPress={() => toggleSetCompletion(exercise.id, set.id)}
                  style={styles.checkCell}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: set.completed }}
                  accessibilityLabel={`Set ${set.setNumber} done`}
                >
                  <View style={[styles.checkBubble, set.completed && styles.checkBubbleActive]}>
                    <MaterialCommunityIcons name="check" size={14} color={set.completed ? colors.background : colors.mutedText} />
                  </View>
                </Pressable>
              </View>
            ))}

            <TextInput
              mode="flat"
              value={exercise.notes}
              onChangeText={(value) => updateExerciseNotes(exercise.id, value)}
              placeholder="Add a note (seat height, grip, how it felt)"
              placeholderTextColor={colors.mutedText}
              multiline
              style={styles.notesInput}
              underlineColor="transparent"
              activeUnderlineColor="transparent"
              textColor={colors.text}
            />

            <View style={styles.exerciseFooter}>
              <Pressable style={({ pressed }) => [styles.addSetButton, styles.addSetButtonFlex, pressed && styles.buttonPressed]} onPress={() => addSet(exercise.id)}>
                <Text variant="titleMedium" style={styles.addSetButtonText}>
                  + Add Set
                </Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.removeExerciseButton, pressed && styles.buttonPressed]}
                onPress={() => confirmRemoveExercise(exercise)}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${exercise.template.name}`}
              >
                <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.danger} />
              </Pressable>
            </View>
          </View>
        )}
      </View>
    );
  };

  // const renderActiveWorkout = () => {
  //   if (!sessionActive) {
  //     return (
  //       <View style={styles.page}>
  //         <View style={styles.screenHeader}>
  //           <Text variant="labelLarge" style={styles.heroKicker}>
  //             Gym
  //           </Text>
  //         </View>

  //         <View style={styles.heroCard}>
  //           <View style={styles.heroTitleRow}>
  //             <MaterialCommunityIcons name="weight-lifter" size={22} color={colors.secondary} />
  //             <Text variant="headlineSmall" style={styles.heroTitle}>
  //               Start Workout
  //             </Text>
  //           </View>
  //           <Text variant="bodyMedium" style={styles.heroSubtitle}>
  //             Build a session from scratch, add exercises, and track every set in real time.
  //           </Text>
  //           <Pressable style={({ pressed }) => [styles.heroButton, pressed && styles.heroButtonPressed]} onPress={startWorkout}>
  //             <Text variant="labelLarge" style={styles.heroButtonText}>
  //               Start Now
  //             </Text>
  //           </Pressable>
  //         </View>

  //         <View style={styles.grid}>
  //           <Pressable style={styles.card} onPress={startWorkout}>
  //             <MaterialCommunityIcons name="clipboard-text-outline" size={28} color={colors.text} />
  //               <Text variant="titleMedium" style={styles.cardTitle}>
  //                 My Routines
  //               </Text>
  //               <Text variant="bodySmall" style={styles.cardSubtitle}>
  //                 Your Saved Workout Routines
  //               </Text>
  //           </Pressable>

  //           <Pressable style={styles.card} onPress={startWorkout}>
  //             <MaterialCommunityIcons name="magnify" size={28} color={colors.text} />
  //             <Text variant="titleMedium" style={styles.cardTitle}>
  //               Explore Routines
  //             </Text>
  //             <Text variant="bodySmall" style={styles.cardSubtitle}>
  //               Browse ready-made workouts and templates.
  //             </Text>
  //           </Pressable>
  //         </View>
  //       </View>
  //     );
  //   }

  //   return (
  //     <View style={styles.page}>
  //       <View style={styles.workoutTopBar}>
  //         <Pressable onPress={discardWorkout} hitSlop={10}>
  //           <MaterialCommunityIcons name="chevron-down" size={30} color={colors.text} />
  //         </Pressable>

  //         <Text variant="titleLarge" style={styles.workoutTitle}>
  //           Log Workouts
  //         </Text>

  //         <View style={styles.workoutActions}>
  //           <Pressable onPress={() => setTimerModalVisible(true)} style={styles.clockBadge} hitSlop={8}>
  //             {countdownActive ? (
  //               <Text style={styles.timerBadgeText}>{formatClock(countdownSeconds)}</Text>
  //             ) : (
  //               <MaterialCommunityIcons name="timer-outline" size={22} color={colors.text} />
  //             )}
  //           </Pressable>
  //           <Pressable style={({ pressed }) => [styles.finishButton, pressed && styles.buttonPressed]} onPress={finishWorkout}>
  //             <Text variant="labelLarge" style={styles.finishButtonText}>
  //               Finish
  //             </Text>
  //           </Pressable>
  //         </View>
  //       </View>

  //       <View style={styles.summaryCard}>
  //         <View style={styles.summaryRow}>
  //           <View style={styles.summaryItem}>
  //             <Text style={styles.summaryLabel}>Duration</Text>
  //             <Text style={styles.summaryValue}>{countdownActive ? formatClock(countdownSeconds) : formatClock(elapsedSeconds)}</Text>
  //           </View>
  //           <View style={styles.summaryItem}>
  //             <Text style={styles.summaryLabel}>Volume</Text>
  //             <Text style={styles.summaryValue}>{Math.round(totalVolume)} kg</Text>
  //           </View>
  //           <View style={styles.summaryItem}>
  //             <Text style={styles.summaryLabel}>Sets</Text>
  //             <Text style={styles.summaryValue}>{totalSets}</Text>
  //           </View>
  //           <View style={styles.summaryIconGroup}>
  //             <MaterialCommunityIcons name="human-male" size={28} color={colors.text} />
  //             <MaterialCommunityIcons name="human-female" size={28} color={colors.text} />
  //           </View>
  //         </View>
  //       </View>

  //       {exercises.length === 0 ? renderWorkoutEmptyState() : exercises.map(renderExerciseCard)}

  //       {exercises.length > 0 ? (
  //         <Pressable style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]} onPress={openExercisePicker}>
  //           <MaterialCommunityIcons name="plus" size={24} color={colors.text} />
  //           <Text variant="titleMedium" style={styles.primaryButtonText}>
  //             Add Exercise
  //           </Text>
  //         </Pressable>
  //       ) : null}

  //       {exercises.length > 0 ? (
  //         <View style={styles.secondaryButtonRow}>
  //           <Pressable style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]} onPress={openSettings}>
  //             <Text variant="titleMedium" style={styles.secondaryButtonText}>
  //               Settings
  //             </Text>
  //           </Pressable>
  //           <Pressable style={({ pressed }) => [styles.secondaryButton, styles.destructiveButton, pressed && styles.buttonPressed]} onPress={discardWorkout}>
  //             <Text variant="titleMedium" style={styles.destructiveButtonText}>
  //               Discard Workout
  //             </Text>
  //           </Pressable>
  //         </View>
  //       ) : null}
  //     </View>
  //   );
  // };
  const renderActiveWorkout = () => {
  // 1. Updated condition: Show main screen if not active OR if minimized
  if (!sessionActive || isMinimized) {
    return (
      <View style={[styles.page, { flex: 1 }, sessionActive && isMinimized && styles.pageWithBanner]}>
        <View style={styles.screenHeader}>
          <Text variant="labelLarge" style={styles.heroKicker}>
            Gym
          </Text>
        </View>

        <Pressable style={styles.heroCard} onPress={startWorkout}>
          <Image source={require('../../assets/workout.jpg')} style={styles.heroImage} resizeMode="cover" />
          <View style={styles.heroContent}>
            <View style={styles.heroTitleRow}>
              <MaterialCommunityIcons name="weight-lifter" size={22} color={colors.secondary} />
              <Text variant="headlineSmall" style={styles.heroTitle}>
                Start Workout
              </Text>
            </View>
            <Text variant="bodyMedium" style={styles.heroSubtitle}>
              Build a session from scratch, add exercises, and track every set in real time.
            </Text>
            <View style={styles.heroButton}>
              <Text variant="labelLarge" style={styles.heroButtonText}>
                Start Now
              </Text>
            </View>
          </View>
        </Pressable>

        {!sessionActive && upNext ? (
          <View style={styles.upNextCard}>
            <Pressable
              style={styles.upNextInfo}
              onPress={() => navigation.navigate('WorkoutPlanDetail', { planId: upNext.plan.id })}
              accessibilityRole="button"
              accessibilityLabel={`Up next in ${upNext.plan.name}: ${upNext.plan.days[upNext.dayIndex].dayName}. Open the plan`}
            >
              <Text style={styles.upNextKicker} numberOfLines={1}>
                Up next · {upNext.plan.name}
              </Text>
              <Text style={styles.upNextTitle} numberOfLines={1}>
                {upNext.plan.days[upNext.dayIndex].dayName}
              </Text>
              <Text style={styles.upNextMeta} numberOfLines={1}>
                {upNext.plan.days[upNext.dayIndex].exercises.length} exercises · last plan workout {relativeDay(upNext.lastDate)}
              </Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.upNextButton, pressed && styles.buttonPressed]}
              onPress={() => requestStart(fromPlanDay(upNext.plan, upNext.plan.days[upNext.dayIndex]))}
              accessibilityRole="button"
              accessibilityLabel={`Start ${upNext.plan.days[upNext.dayIndex].dayName}`}
            >
              <MaterialCommunityIcons name="play" size={18} color={colors.background} />
              <Text style={styles.upNextButtonText}>Start</Text>
            </Pressable>
          </View>
        ) : null}

        {sessions.length > 0 ? (
          <View style={styles.weekCard}>
            <View style={styles.weekHeader}>
              <Text style={styles.landingSectionTitle}>This week</Text>
              {week.streakWeeks > 0 ? (
                <View style={styles.streakChip} accessibilityLabel={`${week.streakWeeks} week streak`}>
                  <MaterialCommunityIcons name="fire" size={14} color="#F97316" />
                  <Text style={styles.streakText}>
                    {week.streakWeeks}-week streak
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.weekDays}>
              {WEEK_LETTERS.map((letter, index) => {
                const isToday = index === (new Date().getDay() + 6) % 7;
                return (
                  <View key={index} style={styles.weekDay}>
                    <View style={[styles.weekDot, week.days[index] && styles.weekDotDone, isToday && !week.days[index] && styles.weekDotToday]}>
                      {week.days[index] ? <MaterialCommunityIcons name="check" size={14} color={colors.background} /> : null}
                    </View>
                    <Text style={[styles.weekLetter, isToday && styles.weekLetterToday]}>{letter}</Text>
                  </View>
                );
              })}
            </View>
            {week.workouts > 0 ? (
              <>
                <View style={styles.weekStats}>
                  <View style={styles.weekStat}>
                    <Text style={styles.weekStatValue}>{week.workouts}</Text>
                    <Text style={styles.weekStatLabel}>{week.workouts === 1 ? 'workout' : 'workouts'}</Text>
                  </View>
                  <View style={styles.weekStat}>
                    <Text style={styles.weekStatValue}>{week.setsDone}</Text>
                    <Text style={styles.weekStatLabel}>sets</Text>
                  </View>
                  <View style={styles.weekStat}>
                    <Text style={styles.weekStatValue}>{formatKg(week.volume)}</Text>
                    <Text style={styles.weekStatLabel}>kg lifted</Text>
                  </View>
                </View>
                <View style={styles.muscleList}>
                  {week.setsByMuscle.slice(0, 5).map(({ muscle, sets }) => (
                    <View key={muscle} style={styles.muscleRow} accessibilityLabel={`${muscle}: ${sets} sets`}>
                      <Text style={styles.muscleName} numberOfLines={1}>
                        {muscle}
                      </Text>
                      <View style={styles.muscleTrack}>
                        <View style={[styles.muscleFill, { width: `${Math.max(6, (sets / week.setsByMuscle[0].sets) * 100)}%` }]} />
                      </View>
                      <Text style={styles.muscleSets}>{sets}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : (
              <Text style={styles.weekEmpty}>
                No workouts yet this week.{week.streakWeeks > 0 ? ' Train once to keep your streak going.' : ''}
              </Text>
            )}
            {week.lastWeekVolume > 0 ? (
              <Text style={styles.weekFootnote}>Last week: {formatKg(week.lastWeekVolume)} kg lifted</Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.grid}>
          <Pressable style={styles.card} onPress={() => navigation.navigate('WorkoutPlans')}>
            <MaterialCommunityIcons name="clipboard-text-outline" size={28} color={colors.text} />
            <Text variant="titleMedium" style={styles.cardTitle}>
              My Routines
            </Text>
            <Text variant="bodySmall" style={styles.cardSubtitle}>
              Your Saved Workout Routines
            </Text>
          </Pressable>

          <Pressable style={styles.card} onPress={() => navigation.navigate('ExploreRoutines')}>
            <MaterialCommunityIcons name="magnify" size={28} color={colors.text} />
            <Text variant="titleMedium" style={styles.cardTitle}>
              Explore Routines
            </Text>
            <Text variant="bodySmall" style={styles.cardSubtitle}>
              Browse ready-made workouts and templates.
            </Text>
          </Pressable>
        </View>

        <Pressable style={styles.savedRoutinesCard} onPress={() => navigation.navigate('SavedWorkouts')}>
          <View style={styles.savedRoutinesLeft}>
            <View style={styles.savedRoutinesIcon}>
              <MaterialCommunityIcons name="bookmark-check" size={24} color={colors.primary} />
            </View>
            <View style={styles.savedRoutinesInfo}>
              <Text variant="titleMedium" style={styles.cardTitle}>
                Saved Workouts
              </Text>
              <Text variant="bodySmall" style={styles.cardSubtitle}>
                {savedWorkouts.length} saved session{savedWorkouts.length !== 1 ? 's' : ''}
              </Text>
            </View>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.mutedText} />
        </Pressable>

        {lifts.length > 0 ? (
          <View style={styles.liftsCard}>
            <Text style={styles.landingSectionTitle}>Your lifts</Text>
            {lifts.map((lift) => (
              <Pressable
                key={lift.name}
                style={({ pressed }) => [styles.liftRow, pressed && styles.buttonPressed]}
                onPress={() => navigation.navigate('ExerciseHistory', { name: lift.name })}
                accessibilityRole="button"
                accessibilityLabel={`${lift.name}, latest ${liftText(lift.latest)}${lift.change === 'up' ? ', up from last time' : lift.change === 'down' ? ', down from last time' : ''}. Open history`}
              >
                <ExerciseThumb name={lift.name} size={40} color={colors.primary} icon="dumbbell" />
                <View style={styles.liftInfo}>
                  <Text style={styles.liftName} numberOfLines={1}>
                    {lift.name}
                  </Text>
                  <Text style={styles.liftMeta} numberOfLines={1}>
                    {lift.times} {lift.times === 1 ? 'time' : 'times'} · last {relativeDay(lift.lastDate)}
                  </Text>
                </View>
                <Text style={styles.liftValue}>{liftText(lift.latest)}</Text>
                {lift.change === 'up' || lift.change === 'down' ? (
                  <MaterialCommunityIcons
                    name={lift.change === 'up' ? 'arrow-up-bold' : 'arrow-down-bold'}
                    size={16}
                    color={lift.change === 'up' ? colors.success : colors.danger}
                  />
                ) : (
                  <View style={{ width: 16 }} />
                )}
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.mutedText} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    );
  }

  // Active workout view
  return (
    <View style={styles.page}>
      <View style={styles.workoutTopBar}>
        {/* 3. UPDATED BACK BUTTON TO MINIMIZE INSTEAD OF DISCARD */}
        <Pressable onPress={() => setIsMinimized(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Minimize workout">
          <MaterialCommunityIcons name="chevron-down" size={30} color={colors.text} />
        </Pressable>

        <Text variant="titleLarge" style={[styles.workoutTitle, workoutTitle ? styles.workoutTitleNamed : null]} numberOfLines={1}>
          {workoutTitle ?? 'Log Workouts'}
        </Text>

        <View style={styles.workoutActions}>
          <Pressable onPress={() => setTimerModalVisible(true)} style={styles.clockBadge} hitSlop={8}>
            {countdownActive ? (
              <Text style={styles.timerBadgeText}>{formatClock(countdownSeconds)}</Text>
            ) : (
              <MaterialCommunityIcons name="timer-outline" size={22} color={colors.text} />
            )}
          </Pressable>
          <Pressable style={({ pressed }) => [styles.finishButton, pressed && styles.buttonPressed]} onPress={finishWorkout}>
            <Text variant="labelLarge" style={styles.finishButtonText}>
              Finish
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <View style={styles.summaryIconRow}>
              <MaterialCommunityIcons name="dumbbell" size={16} color={colors.primary} />
              <Text style={styles.summaryLabel}>Exercises</Text>
            </View>
            <Text style={styles.summaryValue}>{exercises.length}</Text>
          </View>
          <View style={styles.summaryItem}>
            <View style={styles.summaryIconRow}>
              <MaterialCommunityIcons name="checkbox-marked-outline" size={16} color={colors.secondary} />
              <Text style={styles.summaryLabel}>Sets Done</Text>
            </View>
            <Text style={styles.summaryValue}>{completedSets}</Text>
          </View>
          <View style={styles.summaryItem}>
            <View style={styles.summaryIconRow}>
              <MaterialCommunityIcons name="clock-outline" size={16} color={colors.mutedText} />
              <Text style={styles.summaryLabel}>Duration</Text>
            </View>
            <Text style={styles.summaryValue}>{formatClock(elapsedSeconds)}</Text>
          </View>
        </View>
      </View>

      {exercises.length === 0 ? renderWorkoutEmptyState() : exercises.map(renderExerciseCard)}

      {exercises.length > 0 ? (
        <Pressable style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]} onPress={openExercisePicker}>
          <MaterialCommunityIcons name="plus" size={24} color={colors.text} />
          <Text variant="titleMedium" style={styles.primaryButtonText}>
            Add Exercise
          </Text>
        </Pressable>
      ) : null}

      {exercises.length > 0 ? (
        <View style={styles.secondaryButtonRow}>
          <Pressable style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]} onPress={openSettings}>
            <Text variant="titleMedium" style={styles.secondaryButtonText}>
              Settings
            </Text>
          </Pressable>
          <Pressable style={({ pressed }) => [styles.secondaryButton, styles.destructiveButton, pressed && styles.buttonPressed]} onPress={discardWorkout}>
            <Text variant="titleMedium" style={styles.destructiveButtonText}>
              Discard Workout
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
};

return (
  <View style={styles.screen}>
  {sessionActive ? <KeepScreenOn /> : null}
  <ScreenContainer>
    {renderActiveWorkout()}

      <Modal visible={pickerVisible} animationType="slide" onRequestClose={closeExercisePicker}>
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Pressable onPress={closeExercisePicker} hitSlop={10}>
                <Text variant="titleMedium" style={styles.modalHeaderAction}>
                  Cancel
                </Text>
              </Pressable>
              <Text variant="titleLarge" style={styles.modalTitle}>
                Add Exercise
              </Text>
              {selectedPickerExercises.length > 0 ? (
                <Pressable onPress={addSelectedExercises} hitSlop={10}>
                  <Text variant="titleMedium" style={[styles.modalHeaderAction, { fontWeight: '700' }]}>
                    Add ({selectedPickerExercises.length})
                  </Text>
                </Pressable>
              ) : (
                <Pressable onPress={createCustomExercise} hitSlop={10}>
                  <Text variant="titleMedium" style={styles.modalHeaderAction}>
                    Create
                  </Text>
                </Pressable>
              )}
            </View>

            <TextInput
              mode="outlined"
              value={pickerQuery}
              onChangeText={setPickerQuery}
              placeholder="Search exercise"
              placeholderTextColor={colors.mutedText}
              left={<TextInput.Icon icon="magnify" />}
              style={styles.searchInput}
              outlineStyle={styles.searchOutline}
              textColor={colors.text}
            />

            <View style={styles.chipRow}>
              <Pressable
                style={[styles.filterChip, pickerCategory === 'All' && styles.filterChipActive]}
                onPress={() => setPickerCategory('All')}
              >
                <Text style={[styles.filterChipText, pickerCategory === 'All' && styles.filterChipTextActive]}>All</Text>
              </Pressable>
              {workoutCategories.map((category) => (
                <Pressable
                  key={category}
                  style={[styles.filterChip, pickerCategory === category && styles.filterChipActive]}
                  onPress={() => setPickerCategory(category)}
                >
                  <Text style={[styles.filterChipText, pickerCategory === category && styles.filterChipTextActive]}>
                    {category}
                  </Text>
                </Pressable>
              ))}
            </View>

            <SectionList
              sections={filteredSections.length > 0 ? filteredSections : []}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.pickerList}
              keyboardShouldPersistTaps="handled"
              renderSectionHeader={({ section }) => (
                <View style={styles.sectionHeader}>
                  <Text variant="titleMedium" style={styles.sectionTitle}>
                    {section.title}
                  </Text>
                  <Text style={styles.sectionSubtitle}>{section.data.length} exercises</Text>
                </View>
              )}
              renderItem={({ item }) => {
                const detail = getExerciseDetail(item.name);
                const isExpanded = expandedPickerExercise === item.id;
                return (
                  <View style={styles.pickerCard}>
                    <View style={styles.pickerCardMain}>
                      <ExerciseThumb
                        name={item.name}
                        size={52}
                        color={categoryColors[item.category as WorkoutCategory] || colors.primary}
                        icon={categoryIcons[item.category as WorkoutCategory] || 'dumbbell'}
                      />
                      <Pressable
                        style={styles.pickerTextBlock}
                        onPress={() => setExpandedPickerExercise(isExpanded ? null : item.id)}
                      >
                        <Text variant="titleMedium" style={styles.pickerRowTitle}>
                          {item.name}
                        </Text>
                        <Text variant="bodySmall" style={styles.pickerRowSubtitle}>
                          {item.focus} • {item.equipment}
                        </Text>
                      </Pressable>
                      <Pressable
                        style={({ pressed }) => [
                          styles.pickerAddBtn,
                          selectedPickerExercises.some((t) => t.id === item.id) && styles.pickerAddBtnSelected,
                          pressed && { opacity: 0.7 },
                        ]}
                        onPress={() => togglePickerSelection(item)}
                        hitSlop={8}
                      >
                        <MaterialCommunityIcons
                          name={selectedPickerExercises.some((t) => t.id === item.id) ? 'check' : 'plus'}
                          size={20}
                          color={colors.background}
                        />
                      </Pressable>
                    </View>

                    {isExpanded && (
                      <View style={styles.pickerDetailSection}>
                        <ExercisePoseImages name={item.name} style={styles.pickerDetailImages} />
                        <Text style={styles.pickerDetailTitle}>How to perform:</Text>
                        {detail.instructions.map((step, idx) => (
                          <View key={idx} style={styles.pickerInstructionRow}>
                            <Text style={styles.pickerInstructionNum}>{idx + 1}</Text>
                            <Text style={styles.pickerInstructionText}>{step}</Text>
                          </View>
                        ))}
                        {detail.tips.length > 0 && (
                          <>
                            <Text style={styles.pickerTipsTitle}>Tips:</Text>
                            {detail.tips.map((tip, idx) => (
                              <View key={idx} style={styles.pickerTipRow}>
                                <MaterialCommunityIcons name="lightbulb-outline" size={14} color={colors.warning} />
                                <Text style={styles.pickerTipText}>{tip}</Text>
                              </View>
                            ))}
                          </>
                        )}
                      </View>
                    )}
                  </View>
                );
              }}
              ListEmptyComponent={
                <View style={styles.emptyPickerState}>
                  <MaterialCommunityIcons name="alert-circle-outline" size={30} color={colors.mutedText} />
                  <Text variant="titleMedium" style={styles.emptyPickerTitle}>
                    No exercises found
                  </Text>
                  <Text variant="bodySmall" style={styles.emptyPickerSubtitle}>
                    Try another search term or create a custom exercise.
                  </Text>
                </View>
              }
            />
          </View>
        </SafeAreaView>
      </Modal>

      <Modal visible={timerModalVisible} animationType="none" transparent onRequestClose={() => setTimerModalVisible(false)}>
        <Pressable style={[styles.modalBackdrop, styles.transparentBackdrop]} onPress={() => setTimerModalVisible(false)}>
          <View pointerEvents="box-none" style={styles.popoverContainer}>
            <View style={styles.popoverArrow} />
            <View style={styles.popoverSheet}>
              <Text style={styles.popoverTitle}>Set Timer</Text>
              <View style={{ marginTop: 2 }}>
                <View style={styles.labeledRow}>
                  <Text style={styles.popoverLabel}>Hours</Text>
                  <TextInput
                    mode="outlined"
                    value={timerHours}
                    onChangeText={(t) => setTimerHours(t.replace(/[^0-9]/g, ''))}
                    placeholder="0"
                    keyboardType="number-pad"
                    style={styles.compactTimeInputFull}
                    outlineStyle={styles.searchOutline}
                    textColor={colors.text}
                  />
                </View>
                <View style={styles.labeledRow}>
                  <Text style={styles.popoverLabel}>Minutes</Text>
                  <TextInput
                    mode="outlined"
                    value={timerMinutes}
                    onChangeText={(t) => setTimerMinutes(t.replace(/[^0-9]/g, ''))}
                    placeholder="0"
                    keyboardType="number-pad"
                    style={styles.compactTimeInputFull}
                    outlineStyle={styles.searchOutline}
                    textColor={colors.text}
                  />
                </View>
              </View>

              <View style={{ flexDirection: 'row',gap : 6, marginTop: spacing.md }}>
                <Pressable
                  style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
                  onPress={() => {
                    const hrs = Number(timerHours) || 0;
                    const mins = Number(timerMinutes) || 0;
                    const total = hrs * 3600 + mins * 60;
                    if (total <= 0) {
                      Alert.alert('Invalid duration', 'Please enter a duration greater than 0 minutes.');
                      return;
                    }

                    setCountdownSeconds(total);
                    setCountdownActive(true);
                    setTimerModalVisible(false);
                    setSessionActive(true);
                    setStartedAt((current) => current ?? Date.now());
                  }}
                >
                  <Text style={styles.primaryButtonText}>Start</Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
                  onPress={() => {
                    setCountdownActive(false);
                    setCountdownSeconds(0);
                    setTimerModalVisible(false);
                  }}
                >
                  <Text style={styles.secondaryButtonText}>Cancel</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Pressable>
      </Modal>

      <Modal visible={summary !== null} animationType="slide" transparent onRequestClose={() => setSummary(null)}>
        <View style={styles.summaryBackdrop}>
          {summary ? (
            <View style={styles.summarySheet}>
              <Text style={styles.summaryKicker}>Workout complete</Text>
              <Text style={styles.summaryTitle} numberOfLines={2}>
                {workoutTitle ?? workoutName(exercises)}
              </Text>

              <View style={styles.summaryStats}>
                {[
                  { label: 'Time', value: formatClock(elapsedSeconds), icon: 'clock-outline' as IconName },
                  { label: 'Sets done', value: String(summary.setsDone), icon: 'checkbox-marked-outline' as IconName },
                  { label: 'Volume', value: `${summary.volume.toLocaleString()} kg`, icon: 'weight-kilogram' as IconName },
                  { label: 'kcal (est.)', value: `≈${estimateWorkoutCalories(elapsedSeconds, bodyWeight)}`, icon: 'fire' as IconName },
                ].map((stat) => (
                  <View key={stat.label} style={styles.summaryStat}>
                    <MaterialCommunityIcons name={stat.icon} size={18} color={colors.primary} />
                    <Text style={styles.summaryStatValue} numberOfLines={1} adjustsFontSizeToFit>
                      {stat.value}
                    </Text>
                    <Text style={styles.summaryStatLabel}>{stat.label}</Text>
                  </View>
                ))}
              </View>

              <ScrollView style={styles.summaryList} contentContainerStyle={{ gap: spacing.sm }}>
                {summary.exercises.map((result, index) => (
                  <View key={`${result.name}-${index}`} style={styles.summaryExerciseRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.summaryExercise} numberOfLines={1}>
                        {result.name}
                      </Text>
                      <Text style={styles.summaryDetail}>
                        {result.best ? `Best ${formatSet(result.best.weight, result.best.reps)}` : 'No sets done'}
                        {result.lastTime ? ` · last time ${formatSet(result.lastTime.weight, result.lastTime.reps)}` : ''}
                      </Text>
                    </View>
                    {result.record ? (
                      <View style={[styles.summaryBadge, styles.summaryBadgeRecord]}>
                        <MaterialCommunityIcons name="trophy-outline" size={14} color="#FACC15" />
                        <Text style={[styles.summaryBadgeText, { color: '#FACC15' }]}>Record</Text>
                      </View>
                    ) : result.change === 'up' ? (
                      <MaterialCommunityIcons name="arrow-up-bold" size={20} color={colors.success} accessibilityLabel="Better than last time" />
                    ) : result.change === 'down' ? (
                      <MaterialCommunityIcons name="arrow-down-bold" size={20} color={colors.mutedText} accessibilityLabel="Lower than last time" />
                    ) : result.change === 'same' ? (
                      <MaterialCommunityIcons name="equal" size={20} color={colors.mutedText} accessibilityLabel="Same as last time" />
                    ) : result.change === 'first' ? (
                      <View style={styles.summaryBadge}>
                        <Text style={styles.summaryBadgeText}>First time</Text>
                      </View>
                    ) : null}
                  </View>
                ))}
              </ScrollView>

              <Pressable style={styles.summarySaveRow} onPress={() => setSaveAsRoutine((value) => !value)} accessibilityRole="switch" accessibilityState={{ checked: saveAsRoutine }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingsLabel}>Save to Saved Workouts</Text>
                  <Text style={styles.settingsHint}>To start it again later. It's in your history either way.</Text>
                </View>
                <Switch
                  value={saveAsRoutine}
                  onValueChange={setSaveAsRoutine}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor={saveAsRoutine ? colors.text : colors.mutedText}
                />
              </Pressable>

              <View style={styles.summaryButtons}>
                <Pressable style={({ pressed }) => [styles.secondaryButton, styles.summaryButton, pressed && styles.buttonPressed]} onPress={() => setSummary(null)}>
                  <Text variant="titleMedium" style={styles.secondaryButtonText}>
                    Keep going
                  </Text>
                </Pressable>
                <Pressable style={({ pressed }) => [styles.summaryDone, styles.summaryButton, pressed && styles.buttonPressed]} onPress={completeWorkout}>
                  <Text variant="titleMedium" style={styles.summaryDoneText}>
                    Done
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

      <Modal visible={settingsVisible} animationType="fade" transparent onRequestClose={() => setSettingsVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.settingsSheet}>
            <View style={styles.modalHeader}>
              <Pressable onPress={() => setSettingsVisible(false)} hitSlop={10}>
                <Text variant="titleMedium" style={styles.modalHeaderAction}>
                  Close
                </Text>
              </Pressable>
              <Text variant="titleLarge" style={styles.modalTitle}>
                Workout Settings
              </Text>
              <View style={{ width: 48 }} />
            </View>

            

            <View style={styles.settingsBlock}>
              <Text style={styles.settingsLabel}>Default reps</Text>
              <View style={styles.settingsRow}>
                {[8, 10, 12, 15].map((count) => (
                  <Pressable
                    key={count}
                    style={[styles.settingsOption, settings.defaultReps === count && styles.settingsOptionActive]}
                    onPress={() => setSettings((current) => ({ ...current, defaultReps: count }))}
                  >
                    <Text style={[styles.settingsOptionText, settings.defaultReps === count && styles.settingsOptionTextActive]}>
                      {count}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.settingsBlock}>
  <View style={styles.switchRow}>
    {/* Add style={{ flex: 1, paddingRight: 12 }} here! */}
    <View style={{ flex: 1, paddingRight: 12 }}> 
      <Text style={styles.settingsLabel}>Rest timer</Text>
      <Text style={styles.settingsHint}>Counts down after you tick a set. You can turn it off for one exercise in its card.</Text>
    </View>
    <Switch
      value={settings.autoRestTimer}
      onValueChange={(value) => setSettings((current) => ({ ...current, autoRestTimer: value }))}
      trackColor={{ false: colors.border, true: colors.primary }}
      thumbColor={settings.autoRestTimer ? colors.text : colors.mutedText}
    />
  </View>
</View>
            <View style={styles.settingsBlock}>
              <Text style={styles.settingsLabel}>Rest length</Text>
              <View style={styles.settingsRow}>
                {REST_OPTIONS.map((seconds) => (
                  <Pressable
                    key={seconds}
                    style={[styles.settingsOption, settings.restSeconds === seconds && styles.settingsOptionActive]}
                    onPress={() => setSettings((current) => ({ ...current, restSeconds: seconds }))}
                  >
                    <Text style={[styles.settingsOptionText, settings.restSeconds === seconds && styles.settingsOptionTextActive]}>
                      {formatRest(seconds)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            {Platform.OS === 'android' ? (
              <View style={styles.settingsBlock}>
                <View style={styles.switchRow}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={styles.settingsLabel}>Save to Health Connect</Text>
                    <Text style={styles.settingsHint}>
                      Adds each finished workout, with an estimate of the calories it burned, so your other health apps see it.
                    </Text>
                  </View>
                  <Switch
                    value={settings.saveToHealthConnect}
                    onValueChange={(value) => void toggleHealthConnect(value)}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor={settings.saveToHealthConnect ? colors.text : colors.mutedText}
                    accessibilityLabel="Save workouts to Health Connect"
                  />
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </ScreenContainer>

      {/* The minimized workout floats above the tab bar, outside the scroll view. */}
      {sessionActive && isMinimized && (
        <Pressable style={[styles.minimizedBanner, { bottom: insets.bottom + 96 }]} onPress={() => setIsMinimized(false)}>
          <View style={styles.minimizeChevron}>
            <MaterialCommunityIcons name="chevron-up" size={28} color={colors.text} />
          </View>
          <View style={styles.minimizedInfo}>
            <View style={styles.minimizedTitleRow}>
              <View style={styles.activeDot} />
              <Text style={styles.minimizedTitle}>
                Workout {countdownActive ? formatClock(countdownSeconds) : formatClock(elapsedSeconds)}
              </Text>
            </View>
            <Text style={styles.minimizedSubtitle}>
              {exercises.length === 0 ? 'No exercises yet' : `${exercises.length} exercise${exercises.length === 1 ? '' : 's'}`}
            </Text>
          </View>
          <Pressable 
            onPress={() => {
              Alert.alert('Discard Workout', 'Are you sure you want to permanently discard this workout?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Discard', style: 'destructive', onPress: resetWorkout },
              ]);
            }} 
            hitSlop={15}
          >
            <MaterialCommunityIcons name="trash-can-outline" size={24} color="#EF4444" />
          </Pressable>
        </Pressable>
      )}

      {rest ? (
        <View style={[styles.restBar, { bottom: insets.bottom + (sessionActive && isMinimized ? 176 : 100) }]} accessibilityLiveRegion="polite">
          <View style={styles.restInfo}>
            <Text style={styles.restLabel} numberOfLines={1}>
              Rest · {rest.exerciseName}
            </Text>
            <Text style={styles.restTime}>{formatRest(restLeft)}</Text>
          </View>
          <Pressable style={styles.restButton} onPress={() => adjustRest(-15)} accessibilityLabel="15 seconds less rest" hitSlop={6}>
            <Text style={styles.restButtonText}>−15</Text>
          </Pressable>
          <Pressable style={styles.restButton} onPress={() => adjustRest(15)} accessibilityLabel="15 seconds more rest" hitSlop={6}>
            <Text style={styles.restButtonText}>+15</Text>
          </Pressable>
          <Pressable style={[styles.restButton, styles.restSkip]} onPress={skipRest} accessibilityLabel="Skip rest" hitSlop={6}>
            <Text style={[styles.restButtonText, styles.restSkipText]}>Skip</Text>
          </Pressable>
        </View>
      ) : null}
  </View>
  );
};


const styles = StyleSheet.create({
  workoutTitleNamed: {
    flex: 1,
    fontSize: 17,
    textAlign: 'center',
    marginHorizontal: spacing.sm,
  },
  exerciseTarget: {
    color: colors.primary,
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
  },
  setHeaderPrevious: {
    color: colors.mutedText,
    fontSize: 11,
    fontFamily: 'Poppins_600SemiBold',
    flex: 1.1,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  setPrevious: {
    flex: 1.1,
    textAlign: 'center',
    color: colors.mutedText,
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
  },
  summaryBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  summarySheet: {
    maxHeight: '88%',
    backgroundColor: colors.cardElevated,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  summaryKicker: {
    color: colors.primary,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  summaryTitle: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 22,
  },
  summaryStats: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  summaryStat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  summaryStatValue: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
  },
  summaryStatLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  summaryList: {
    maxHeight: 260,
  },
  summaryExerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  summaryExercise: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  summaryDetail: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  summaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  summaryBadgeRecord: {
    backgroundColor: 'rgba(250,204,21,0.12)',
  },
  summaryBadgeText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 11,
  },
  summarySaveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  summaryButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  summaryButton: {
    flex: 1,
  },
  summaryDone: {
    minHeight: 48,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  summaryDoneText: {
    color: colors.background,
    fontFamily: 'Poppins_700Bold',
  },
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  exerciseInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  exerciseInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  exerciseInfoText: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  exerciseInfoLink: {
    color: colors.primary,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  suggestionText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  suggestionReason: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  suggestionButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
  },
  suggestionButtonText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
  },
  notesInput: {
    marginTop: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: radius.sm,
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
    fontSize: 13,
    minHeight: 40,
  },
  exerciseFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  addSetButtonFlex: {
    flex: 1,
  },
  removeExerciseButton: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239,68,68,0.10)',
    marginTop: spacing.sm,
  },
  restBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: '#0E2A31',
    borderWidth: 1,
    borderColor: 'rgba(6,182,212,0.45)',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
  },
  restInfo: {
    flex: 1,
  },
  restLabel: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  restTime: {
    color: colors.text,
    fontSize: 24,
    fontFamily: 'Poppins_700Bold',
    fontVariant: ['tabular-nums'],
  },
  restButton: {
    minWidth: 48,
    height: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  restButtonText: {
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
  restSkip: {
    backgroundColor: colors.primary,
  },
  restSkipText: {
    color: colors.background,
  },
  page: {
    gap: spacing.md,
    width: '100%',
    paddingBottom: 96,
  },
  pageWithBanner: {
    paddingBottom: 180,
  },
  upNextCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(6,182,212,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(6,182,212,0.3)',
  },
  upNextInfo: {
    flex: 1,
    gap: 2,
  },
  upNextKicker: {
    color: colors.primary,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  upNextTitle: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
  },
  upNextMeta: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  upNextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  upNextButtonText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  landingSectionTitle: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
  },
  weekCard: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  weekHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(249,115,22,0.12)',
  },
  streakText: {
    color: '#FDBA74',
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
  },
  weekDays: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekDay: {
    alignItems: 'center',
    gap: 4,
  },
  weekDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  weekDotDone: {
    backgroundColor: colors.primary,
  },
  weekDotToday: {
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  weekLetter: {
    color: colors.mutedText,
    fontFamily: 'Poppins_500Medium',
    fontSize: 11,
  },
  weekLetterToday: {
    color: colors.text,
  },
  weekStats: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  weekStat: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  weekStatValue: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
  },
  weekStatLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  muscleList: {
    gap: 6,
  },
  muscleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  muscleName: {
    width: 84,
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  muscleTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
  },
  muscleFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  muscleSets: {
    width: 22,
    textAlign: 'right',
    color: colors.mutedText,
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
  },
  weekEmpty: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
  },
  weekFootnote: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  liftsCard: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  liftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  liftInfo: {
    flex: 1,
    gap: 1,
  },
  liftName: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  liftMeta: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  liftValue: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
  },
  screenHeader: {
    gap: 2,
  },
  heroKicker: {
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  heroCard: {
    borderRadius: radius.xl,
    backgroundColor: 'rgba(59,130,246,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.15)',
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: 140,
  },
  heroContent: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  heroTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroTitle: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
  },
  heroSubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
  },
  heroButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  heroButtonText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
  },
  grid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  card: {
    flex: 1,
    minHeight: 118,
    borderRadius: radius.lg,
    padding: spacing.md,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  cardTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  cardSubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
  },
  savedRoutinesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  savedRoutinesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  savedRoutinesIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(34,197,94,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedRoutinesInfo: {
    gap: 2,
  },
  workoutTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  workoutTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    flex: 1,
    textAlign: 'center',
  },
  workoutActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  clockBadge: {
    width: 38,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  timerBadgeText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
  },
  // Add these alongside your existing styles
  minimizedBanner: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: '#0A0E12',
    borderRadius: radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.02)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  minimizeChevron: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.02)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  minimizedInfo: {
    flex: 1,
    gap: 2,
  },
  minimizedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22C55E', // Green dot
  },
  minimizedTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 16,
  },
  minimizedSubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
  },
  popoverContainer: {
    position: 'absolute',
    top: 56,
    right: 12,
    width: 220,
    zIndex: 1000,
  },
  popoverArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#080A0D',
    alignSelf: 'flex-end',
    marginRight: 16,
  },
  popoverSheet: {
    backgroundColor: '#080A0D',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  popoverTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  popoverLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
    marginTop: 4,
  },
  smallDropdown: {
    minWidth: 56,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallDropdownText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
  },
  dropdownList: {
    position: 'absolute',
    top: 44,
    right: 0,
    backgroundColor: '#080A0D',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 6,
  },
  dropdownItem: {
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  dropdownItemText: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
  },
  compactTimeInput: {
    minWidth: 72,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: radius.md,
    backgroundColor: '#080A0D',
  },
  compactTimeInputFull: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: radius.md,
    backgroundColor: '#080A0D',
  },
  labeledRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  
  finishButton: {
    backgroundColor: '#1A1A22',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  finishButtonText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  summaryCard: {
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  summaryIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  summaryLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 11,
  },
  summaryValue: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 20,
  },
  emptyStateCard: {
    minHeight: 250,
    borderRadius: radius.xl,
    backgroundColor: 'rgba(255,255,255,0.01)',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.md,
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
  },
  emptySubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  primaryButton: {
    minHeight: 38,
    borderRadius: radius.lg,
    backgroundColor: '#1A1A22',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  primaryButtonText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  secondaryButtonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingBottom: spacing.lg,
    marginTop:8
  },
  secondaryButton: {
    flex: 1,
    minHeight: 36,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.02)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  secondaryButtonText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  destructiveButton: {
    backgroundColor: 'rgba(239,68,68,0.08)',
  },
  destructiveButtonText: {
    color: '#F87171',
    fontFamily: 'Poppins_600SemiBold',
  },
  exerciseCard: {
    gap: 0,
    borderRadius: radius.xl,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  exerciseHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  exerciseHeaderText: {
    flex: 1,
  },
  exerciseHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  statusBadgeDone: {
    backgroundColor: 'rgba(34,197,94,0.1)',
    borderColor: 'rgba(34,197,94,0.3)',
  },
  statusBadgeText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
  },
  statusBadgeTextDone: {
    color: '#22C55E',
  },
  exerciseBody: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: 2,
  },
  exerciseName: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
  },
  exerciseMeta: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  notesOutline: {
    borderColor: 'rgba(255,255,255,0.02)',
    borderRadius: radius.md,
  },
  notesContent: {
    fontFamily: 'Poppins_400Regular',
    color: colors.text,
  },
  restTimerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  restTimerText: {
    color: colors.secondary,
    fontFamily: 'Poppins_600SemiBold',
  },
  setTableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.02)',
    marginBottom: 4,
  },
  setHeaderSet: {
    color: colors.mutedText,
    fontSize: 11,
    fontFamily: 'Poppins_600SemiBold',
    width: 40,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  setHeaderKg: {
    color: colors.mutedText,
    fontSize: 11,
    fontFamily: 'Poppins_600SemiBold',
    flex: 1,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  setHeaderReps: {
    color: colors.mutedText,
    fontSize: 11,
    fontFamily: 'Poppins_600SemiBold',
    flex: 1,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  checkHeaderCell: {
    width: 40,
    alignItems: 'center',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: radius.md,
  },
  setRowCompleted: {
    backgroundColor: 'rgba(6,182,212,0.04)',
  },
  setNumber: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 15,
    width: 40,
  },
  previousValue: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    flex: 1.2,
  },
  compactInput: {
    flex: 1,
    backgroundColor: 'transparent',
    borderRadius: radius.sm,
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
  },
  compactInputContent: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    textAlign: 'center',
    fontSize: 15,
  },
  checkCell: {
    width: 40,
    alignItems: 'center',
  },
  checkBubble: {
    width: 30,
    height: 30,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  checkBubbleActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  addSetButton: {
    minHeight: 44,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(6,182,212,0.3)',
    backgroundColor: 'rgba(6,182,212,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  addSetButtonText: {
    color: colors.primary,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  buttonPressed: {
    opacity: 0.84,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: '#030305',
  },
  transparentBackdrop: {
    backgroundColor: 'transparent',
  },
  modalSheet: {
    flex: 1,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
    backgroundColor: '#030305',
  },
  settingsSheet: {
    marginTop: 'auto',
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.md,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: '#080A0D',
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  modalHeaderAction: {
    color: colors.secondary,
    fontFamily: 'Poppins_600SemiBold',
  },
  modalTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    textAlign: 'center',
    flex: 1,
  },
  searchInput: {
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  searchOutline: {
    borderWidth: 0,
    borderRadius: radius.lg,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  filterChip: {
    minHeight: 42,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.02)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.primary,
  },
  filterChipText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  filterChipTextActive: {
    color: colors.background,
  },
  pickerList: {
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  sectionHeader: {
    paddingTop: spacing.sm,
    paddingBottom: 2,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  sectionSubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  pickerCard: {
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.02)',
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  pickerCardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
  },
  pickerTextBlock: {
    flex: 1,
    gap: 2,
  },
  pickerRowTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  pickerRowSubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
  },
  pickerAddBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerAddBtnSelected: {
    backgroundColor: '#22C55E',
  },
  pickerDetailSection: {
    padding: spacing.md,
    paddingTop: 0,
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.02)',
  },
  pickerDetailImages: {
    marginBottom: spacing.sm,
  },
  pickerDetailTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
  },
  pickerInstructionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  pickerInstructionNum: {
    color: colors.primary,
    fontFamily: 'Poppins_700Bold',
    fontSize: 12,
    width: 16,
  },
  pickerInstructionText: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
    flex: 1,
    lineHeight: 19,
  },
  pickerTipsTitle: {
    color: colors.warning,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
    marginTop: spacing.xs,
  },
  pickerTipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: 2,
  },
  pickerTipText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
    flex: 1,
  },
  emptyPickerState: {
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  emptyPickerTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  emptyPickerSubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    maxWidth: 280,
  },
  settingsBlock: {
    gap: spacing.sm,
  },
  settingsLabel: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  settingsHint: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    marginTop: 2,
  },
  settingsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  settingsOption: {
    minWidth: 54,
    minHeight: 42,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.02)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsOptionActive: {
    backgroundColor: colors.primary,
  },
  settingsOptionText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  settingsOptionTextActive: {
    color: colors.background,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
});
