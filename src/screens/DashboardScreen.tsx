import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, ImageBackground, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { MetricCard } from '../components/MetricCard';
import { ScreenContainer } from '../components/ScreenContainer';
import { SectionHeader } from '../components/SectionHeader';
import { StepHistoryChart } from '../components/StepHistoryChart';
import { ChartToggle } from '../components/ChartToggle';
import { HealthConnectBanner } from '../components/HealthConnectBanner';
import { colors, radius, spacing } from '../constants/theme';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { useRoutineStore } from '../store/useRoutineStore';
import { useWorkoutPlanStore } from '../store/useWorkoutPlanStore';
import { useWorkoutStartStore } from '../store/useWorkoutStartStore';
import { curatedWorkoutPlans } from '../data/workoutPlans';
import { agentAvailable } from '../services/agent/agent';
import { FoodTodayCard, UpNextCard, WorkoutTodayCard, type WorkoutToday } from '../components/home/TodayCards';
import { bodyWeightKg, estimateWorkoutCalories } from '../utils/workoutCalories';
import { isDoneOn } from '../utils/routineSchedule';
import { mealSlots, todayTasks, WATER_GOAL_GLASSES, type MealSlot } from '../utils/today';
import { nextPlanDay, setsOf, weekSummary } from '../utils/workoutProgress';
import { fromPlanDay } from '../utils/workoutStart';
import type { RoutineTask } from '../types/models';

// Time-based background images
const morningImg = require('../../assets/morning.png');
const noonImg = require('../../assets/noon.png');
const afternoonImg = require('../../assets/afternoon.png');
const nightImg = require('../../assets/night.png');

// Metric card background images
const stepImg = require('../../assets/step.png');
const calorieImg = require('../../assets/calorie.png');
const sleepImg = require('../../assets/sleep.png');

function getTimeBasedImage(date: Date) {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const totalMinutes = hours * 60 + minutes;

  // 5:00 AM (300) to 11:30 AM (690)
  if (totalMinutes >= 300 && totalMinutes <= 690) return morningImg;
  // 11:31 AM (691) to 3:00 PM (900)
  if (totalMinutes >= 691 && totalMinutes <= 900) return noonImg;
  // 3:01 PM (901) to 6:30 PM (1110)
  if (totalMinutes >= 901 && totalMinutes <= 1110) return afternoonImg;
  // 6:31 PM onwards (and before 5 AM)
  return nightImg;
}
import { formatCompactDate, toLocalDateKey, toPercent } from '../utils/date';
import { motivationalQuotes } from '../utils/mockData';
import { firstNameOf, useUserStore } from '../store/useUserStore';
import { getDashboardWeather } from '../services/weather';
import { StepsModal } from '../components/modals/StepsModal';
import { CaloriesModal } from '../components/modals/CaloriesModal';
import { ProteinModal } from '../components/modals/ProteinModal';
import { SleepModal } from '../components/modals/SleepModal';
import { WeatherModal } from '../components/modals/WeatherModal';
import { useStepTracker } from '../hooks/useStepTracker';
import {
  getOrCreateTodayMetrics,
  getMealLogsByDate,
  getUserProfile,
  getTotalSleepByDate,
  insertMealLog,
  deleteMealLog,
  insertSleepLog,
  deleteSleepLog,
  getSleepLogsByDateWithId,
  getWaterGlasses,
  getProteinHistory,
  setWaterGlasses,
  updateTodayMetrics,
  type MealLogEntry,
  type DailyMetrics,
  type DailyProteinSummary,
  type SleepLogEntry,
} from '../services/offlineDatabase';

function getWeatherIconName(condition: string | undefined): keyof typeof MaterialCommunityIcons.glyphMap {
  if (!condition) return 'weather-partly-cloudy';
  const lower = condition.toLowerCase();
  if (lower.includes('clear')) return 'weather-sunny';
  if (lower.includes('mostly clear')) return 'weather-partly-cloudy';
  if (lower.includes('partly')) return 'weather-partly-cloudy';
  if (lower.includes('cloudy') || lower.includes('cloud')) return 'weather-cloudy';
  if (lower.includes('fog')) return 'weather-fog';
  if (lower.includes('drizzle')) return 'weather-rainy';
  if (lower.includes('heavy rain') || lower.includes('heavy shower')) return 'weather-pouring';
  if (lower.includes('rain') || lower.includes('shower')) return 'weather-rainy';
  if (lower.includes('snow')) return 'weather-snowy';
  if (lower.includes('thunder')) return 'weather-lightning-rainy';
  return 'weather-partly-cloudy';
}

/** What a meal's "Log …" starts the chat message with. */
const MEAL_DRAFTS: Record<MealSlot['type'], string> = {
  breakfast: 'For breakfast I had ',
  lunch: 'For lunch I had ',
  snack: 'As a snack I had ',
  dinner: 'For dinner I had ',
  other: 'I ate ',
};

export function DashboardScreen() {
//   const navigation = useNavigation<any>();
//   const palette = [
//     '#23469d',
//     '#38BDF8',
//     '#f2d2ffff',
//     '#A78BFA',
//     '#14B8A6',
//   ];
//    const [activeMetric, setActiveMetric] = useState<'steps' | 'calories' | 'protein' | 'sleep' | null>(null);
//   const { quote, accentColor, quoteBackground } = useMemo(() => {
//     const quoteIndex = Math.floor(Math.random() * motivationalQuotes.length);
//     const colorIndex = Math.floor(Math.random() * palette.length);
//     const accentColor = palette[colorIndex];

//     return {
//       quote: motivationalQuotes[quoteIndex],
//       accentColor,
//       quoteBackground: `${accentColor}18`,
//     };
//   }, []);
//   const quoteFontSize = getQuoteFontSize(quote);
//   const [now, setNow] = useState(() => new Date());
//   const [weather, setWeather] = useState<Awaited<ReturnType<typeof getDashboardWeather>>>(null);
//   const [dailyMetrics, setDailyMetrics] = useState<DailyMetrics | null>(null);
//   const [weeklyHistory, setWeeklyHistory] = useState<DailyMetrics[]>([]);

//   useEffect(() => {
//     const interval = setInterval(() => {
//       setNow(new Date());
//     }, 60000);

//     return () => clearInterval(interval);
//   }, []);

//   useEffect(() => {
//     let active = true;

//     getDashboardWeather().then((result) => {
//       if (active) {
//         setWeather(result);
//       }
//     });

//     return () => {
//       active = false;
//     };
//   }, []);
// useEffect(() => {
//     let active = true;
    
//     const loadData = async () => {
//       const history = await getWeeklyMetrics();
//       if (active) {
//         setWeeklyHistory(history as DailyMetrics[]);
//       }
//     };
    
//     loadData();
    
//     return () => { active = false; };
//   }, []);
//   useEffect(() => {
//     let active = true;

//     const loadMetrics = async () => {
//       const todayMetrics = await getOrCreateTodayMetrics();

//       if (todayMetrics) {
//         if (active) {
//           setDailyMetrics(todayMetrics);
//         }
//       }

//       const snapshot = await fetchGoogleFitSnapshot();
//       const syncedMetrics = await updateTodayMetrics({
//         steps: snapshot.steps,
//         calories_burnt: snapshot.caloriesBurned,
//       });

//       if (active && syncedMetrics) {
//         setDailyMetrics(syncedMetrics);
//       }
//     };

//     void loadMetrics();

//     return () => {
//       active = false;
//     };
//   }, []);

//   // useEffect(() => {
//   //   let active = true;

//   //   const syncLiveMetrics = async () => {
//   //     const snapshot = await fetchGoogleFitSnapshot();
//   //     const syncedMetrics = await updateTodayMetrics({
//   //       steps: snapshot.steps,
//   //       calories_burnt: snapshot.caloriesBurned,
//   //     });

//   //     if (active && syncedMetrics) {
//   //       setDailyMetrics(syncedMetrics);
//   //     }
//   //   };

//   //   const interval = setInterval(() => {
//   //     void syncLiveMetrics();
//   //   }, 60000);

//   //   return () => {
//   //     active = false;
//   //     clearInterval(interval);
//   //   };
//   // }, []);
//   useEffect(() => {
//     let active = true;

//     const loadMetrics = async () => {
//       // 1. Get today's base metrics from DB
//       const todayMetrics = await getOrCreateTodayMetrics();

//       if (todayMetrics && active) {
//         setDailyMetrics(todayMetrics);
//       }

//       // 2. Fetch live native steps
//       const nativeSteps = await getNativeDeviceSteps();
      
//       // 3. Save those native steps into your SQLite DB
//       const syncedMetrics = await updateTodayMetrics({
//         steps: nativeSteps,
//         // Note: You will need to calculate calories manually now since you 
//         // aren't using Google Fit. (e.g., steps * 0.04 = rough calories)
//       });

//       if (active && syncedMetrics) {
//         setDailyMetrics(syncedMetrics);
//       }
//     };

//     void loadMetrics();

//     return () => {
//       active = false;
//     };
//   }, []);
//   const getChartData = (metric: keyof DailyMetrics) => {
//     // If the DB is empty or has less than 7 days, it will just show what it has
//     return weeklyHistory.map((day) => {
//       const dateObj = new Date(day.date);
//       const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' }).charAt(0); // Gets 'M', 'T', 'W', etc.
      
//       return {
//         day: dayName,
//         value: Number(day[metric]) || 0
//       };
//     });
//   };

//   const user = useUserStore((s) => s.user);
//   const name = user?.displayName?.split(' ')[0] ?? 'Champion';
//   const steps = dailyMetrics?.steps ?? 0;
//   const stepGoal = user?.stepGoal ?? 0;
//   const caloriesEaten = dailyMetrics?.caloriesBurnt ?? 0;
//   const calorieGoal = user?.calorieGoal ?? 0;
//   const protein = dailyMetrics?.proteinGrams ?? 0;
//   const proteinGoal = user?.proteinGoal ?? 0;
//   const sleepHours = dailyMetrics?.sleepHours ?? 0;
//   const sleepGoal = user?.sleepGoal ?? 0;
//   const timeGreeting = `${getTimeBasedGreeting(now)}, ${name}`;
//   const motivatingSuffixes = [
//     "Let's make progress, fighter.",
//     "Stay sharp, stay focused, fighter.",
//     "Move strong, move forward, fighter.",
//     "Keep pushing, fighter.",
//   ];
//   const suffix = motivatingSuffixes[now.getDate() % motivatingSuffixes.length];
//   const stepsProgress = toPercent(steps, stepGoal);
//   const caloriesProgress = toPercent(caloriesEaten, calorieGoal);
//   const proteinProgress = toPercent(protein, proteinGoal);
//   const sleepProgress = toPercent(sleepHours, sleepGoal);
const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  // Light enough to read on the dark photo (at least about 7:1 contrast).
  const palette = ['#60A5FA', '#38BDF8', '#d499ba', '#A78BFA'];
  
  const [stepsModalVisible, setStepsModalVisible] = useState(false);
  const [caloriesModalVisible, setCaloriesModalVisible] = useState(false);
  const [proteinModalVisible, setProteinModalVisible] = useState(false);
  const [sleepModalVisible, setSleepModalVisible] = useState(false);
  const [weatherModalVisible, setWeatherModalVisible] = useState(false);
  const [todayMeals, setTodayMeals] = useState<MealLogEntry[]>([]);
  const [todaySleepTotal, setTodaySleepTotal] = useState(0);
  const [todaySleepLogs, setTodaySleepLogs] = useState<SleepLogEntry[]>([]);

  // Today's gym workouts with an estimate of what they burned, for the Calories details.
  const sessions = useWorkoutStore((state) => state.sessions);
  const [bodyWeight, setBodyWeight] = useState<number | null>(null);
  const [waterGlasses, setWaterGlassesState] = useState(0);
  const [proteinHistory, setProteinHistory] = useState<DailyProteinSummary[]>([]);
  const tasks = useRoutineStore((state) => state.tasks);
  const toggleTask = useRoutineStore((state) => state.toggleTask);
  const customPlans = useWorkoutPlanStore((state) => state.customPlans);
  const requestWorkoutStart = useWorkoutStartStore((state) => state.start);
  
  const { quote, accentColor, quoteBackground } = useMemo(() => {
    const quoteIndex = Math.floor(Math.random() * motivationalQuotes.length);
    const colorIndex = Math.floor(Math.random() * palette.length);
    const accentColor = palette[colorIndex];
    return {
      quote: motivationalQuotes[quoteIndex],
      accentColor,
      quoteBackground: `${accentColor}18`,
    };
  }, []);

  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState<Awaited<ReturnType<typeof getDashboardWeather>>>(null);
  const [dailyMetrics, setDailyMetrics] = useState<DailyMetrics | null>(null);

  // Zustand Store
  const user = useUserStore((s) => s.user);
  // const updateUser = useUserStore((s) => s.updateUser); // <-- Needed to save new goals
  const updateGoals = useUserStore((s) => s.updateGoals);

  // ─── Step Tracker (Health Connect + polling) ───────────────────────────────
  const {
    steps: trackedSteps,
    calories: trackedCalories,
    distanceKm: trackedDistance,
    stepHistory,
    historyLoading,
    loadHistory,
    connected: healthConnected,
    healthConnectStatus,
    connecting: healthConnecting,
    connect: connectHealthConnect,
    installHealthConnect,
  } = useStepTracker(7);

  // --- INTERVALS & DATA FETCHING ---
  
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    getDashboardWeather().then((result) => {
      if (active) setWeather(result);
    });
    return () => { active = false; };
  }, []);

  // ─── Today's protein, sleep and saved totals ──────────────────────────────
  // The Dashboard tab stays mounted, so loading once left these on yesterday's
  // numbers after midnight. They now reload when the screen comes into view
  // and whenever the date changes while it is open.
  const todayKey = toLocalDateKey(now);
  const loadRequest = useRef(0);
  const todaysWorkouts = useMemo(
    () =>
      sessions
        .filter((session) => session.date === todayKey && session.durationSeconds >= 60)
        .map((session) => ({
          name: session.name,
          minutes: Math.round(session.durationSeconds / 60),
          kcal: estimateWorkoutCalories(session.durationSeconds, bodyWeight),
        })),
    [sessions, todayKey, bodyWeight],
  );

  const loadTodayData = useCallback(async () => {
    const request = ++loadRequest.current;
    try {
      const [metrics, meals, sleepTotal, sleepLogs, water, profile, history] = await Promise.all([
        getOrCreateTodayMetrics(),
        getMealLogsByDate(),
        getTotalSleepByDate(),
        getSleepLogsByDateWithId(),
        getWaterGlasses(),
        getUserProfile().catch(() => null),
        getProteinHistory(7).catch(() => []),
      ]);
      // Only the newest load may update the screen (an older one could finish later).
      if (request !== loadRequest.current) return;
      setDailyMetrics(metrics);
      setTodayMeals(meals);
      setTodaySleepTotal(sleepTotal);
      setTodaySleepLogs(sleepLogs);
      setWaterGlassesState(water);
      setBodyWeight(bodyWeightKg(profile));
      setProteinHistory(history);
    } catch (error) {
      console.warn("[Dashboard] Could not load today's data:", error);
    }
  }, []);

  // Coming back to the Dashboard: bring the clock (date, greeting) up to date.
  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
    }, []),
  );

  // On focus, and again if the date changes while the Dashboard is in view.
  useFocusEffect(
    useCallback(() => {
      void loadTodayData();
    }, [loadTodayData, todayKey]),
  );

  // Ignore loads that finish after the screen is gone.
  useEffect(() => () => {
    loadRequest.current++;
  }, []);

  // Back from the background: update the clock now rather than within a minute,
  // so a new day (and its data) shows straight away.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date());
    });
    return () => subscription.remove();
  }, []);

  // --- HANDLERS ---

  /** Saves today's protein total for daily history, then refreshes the cards. */
  const syncProtein = async () => {
    const meals = await getMealLogsByDate();
    await updateTodayMetrics({ protein_grams: meals.reduce((sum, m) => sum + m.protein_grams, 0) });
    await loadTodayData();
  };

  /** Saves today's sleep total for daily history, then refreshes the cards. */
  const syncSleep = async () => {
    await updateTodayMetrics({ sleep_hours: await getTotalSleepByDate() });
    await loadTodayData();
  };

  const handleAddProtein = async (grams: number) => {
    await insertMealLog('Protein', grams);
    await syncProtein();
  };

  const handleAddMeal = async (name: string, grams: number) => {
    await insertMealLog(name, grams);
    await syncProtein();
  };

  const handleDeleteMeal = async (id: number) => {
    await deleteMealLog(id);
    await syncProtein();
  };

  const handleLogSleep = async (hours: number) => {
    await insertSleepLog(hours);
    await syncSleep();
  };

  const handleDeleteSleepLog = async (id: number) => {
    await deleteSleepLog(id);
    await syncSleep();
  };

  // ─── Today cards ──────────────────────────────────────────────────────────
  const handleToggleTask = (task: RoutineTask) => {
    const checked = !isDoneOn(task, todayKey);
    toggleTask(task.id, todayKey);
    const feedback =
      Platform.OS === 'android'
        ? Haptics.performAndroidHapticsAsync(checked ? Haptics.AndroidHaptics.Toggle_On : Haptics.AndroidHaptics.Toggle_Off)
        : Haptics.selectionAsync();
    feedback.catch(() => {});
  };

  const startTodaysWorkout = () => {
    if (planToday) requestWorkoutStart(fromPlanDay(planToday.plan, planToday.plan.days[planToday.dayIndex]));
    navigation.navigate('Gym');
  };

  /** Food is logged in the chat, which works out calories and protein; without it, by hand. */
  const logFood = (meal: MealSlot['type'] | null) => {
    if (!agentAvailable()) {
      setProteinModalVisible(true);
      return;
    }
    navigation.navigate('AIChat', { draft: MEAL_DRAFTS[meal ?? 'other'] });
  };

  const changeWater = async (by: number) => {
    const next = Math.max(0, waterGlasses + by);
    if (next === waterGlasses) return;
    setWaterGlassesState(next);
    Haptics.selectionAsync().catch(() => {});
    try {
      setWaterGlassesState(await setWaterGlasses(next));
    } catch (error) {
      console.warn('[Dashboard] Could not save water:', error);
    }
  };

  // updateGoals also saves to SQLite, so these survive a restart and reach the AI coach.
  const handleSaveGoal = (metric: string, newGoal: number) => {
    if (metric === 'steps') updateGoals({ stepGoal: newGoal });
    if (metric === 'calories') updateGoals({ calorieGoal: newGoal });
    if (metric === 'protein') updateGoals({ proteinGoal: newGoal });
    if (metric === 'sleep') updateGoals({ sleepGoal: newGoal });
  };

  // --- COMPUTED VALUES ---
  const name = firstNameOf(user) || 'Champion';
  const steps = trackedSteps > 0 ? trackedSteps : (dailyMetrics?.steps ?? 0);
  const stepGoal = user?.stepGoal ?? 0;
  const caloriesEaten = trackedCalories > 0 ? trackedCalories : (dailyMetrics?.caloriesBurnt ?? 0);
  const calorieGoal = user?.calorieGoal ?? 0;
  const protein = todayMeals.reduce((sum, m) => sum + m.protein_grams, 0);
  // Calories from food logged in chat (meals added by hand only record protein).
  const caloriesFromFood = Math.round(todayMeals.reduce((sum, m) => sum + (m.calories ?? 0), 0));
  const proteinGoal = user?.proteinGoal ?? 0;
  const sleepHours = todaySleepTotal;
  const sleepGoal = user?.sleepGoal ?? 0;
  const timeGreeting = `${getTimeBasedGreeting(now)}, ${name}`;
  
  const motivatingSuffixes = [
    "Let's make progress, fighter.",
    "Stay sharp, stay focused, fighter.",
    "Move strong, move forward, fighter.",
    "Keep pushing, fighter.",
  ];
  const suffix = motivatingSuffixes[now.getDate() % motivatingSuffixes.length];
  
  const stepsProgress = toPercent(steps, stepGoal);
  const caloriesProgress = toPercent(caloriesEaten, calorieGoal);
  const proteinProgress = toPercent(protein, proteinGoal);
  const sleepProgress = toPercent(sleepHours, sleepGoal);
  const timeImage = getTimeBasedImage(now);

  const tasksToday = todayTasks(tasks, todayKey, now);
  const slots = mealSlots(todayMeals, now);
  const week = weekSummary(sessions, now);
  const sessionToday = sessions.find((session) => session.date === todayKey);
  const planToday = sessionToday ? null : nextPlanDay(sessions, [...customPlans, ...curatedWorkoutPlans]);
  const workoutToday: WorkoutToday = sessionToday
    ? {
        kind: 'done',
        name: sessionToday.name,
        minutes: Math.round(sessionToday.durationSeconds / 60),
        sets: sessionToday.exercises.reduce((sum, exercise) => sum + setsOf(exercise).length, 0),
        kcal: estimateWorkoutCalories(sessionToday.durationSeconds, bodyWeight),
      }
    : planToday
      ? {
          kind: 'plan',
          planName: planToday.plan.name,
          dayName: planToday.plan.days[planToday.dayIndex].dayName,
          exercises: planToday.plan.days[planToday.dayIndex].exercises.length,
        }
      : { kind: 'none' };

  return (
    <ScreenContainer edgeToEdge>
      <View style={[styles.heroBannerWrapper, { paddingTop: insets.top + spacing.md }]}>
        <ImageBackground
          source={timeImage}
          style={styles.heroBannerImage}
          imageStyle={styles.heroBannerImageStyle}
          resizeMode="cover"
        >
          {/* Vignette gradient fade at bottom */}
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.5)', colors.background]}
            locations={[0, 0.6, 1]}
            style={styles.heroBannerVignette}
          />
        </ImageBackground>

        <View style={styles.heroBannerContent}>
          <View style={styles.heroTopRow}>
            <View style={styles.hero}>
              <Text variant="headlineSmall" style={styles.greeting}>
                {timeGreeting}
              </Text>
              <Text style={styles.dateText}>
                {formatCompactDate(now)} · <Text style={[styles.motivation, { color: accentColor }]}>{suffix}</Text>
              </Text>
            </View>
            <Pressable
              onPress={() => weather && setWeatherModalVisible(true)}
              style={[styles.weatherChip, { borderColor: `${accentColor}33` }]}
              accessibilityRole="button"
              accessibilityLabel={weather ? `${Math.round(weather.temperature)} degrees, ${weather.condition}. Open weather` : 'Weather loading'}
            >
              <MaterialCommunityIcons name={getWeatherIconName(weather?.condition)} size={22} color={accentColor} />
              <View>
                <Text style={styles.weatherTemp}>{weather ? `${Math.round(weather.temperature)}°` : '--'}</Text>
                <Text style={styles.weatherSub} numberOfLines={1}>
                  {weather?.aqi != null ? `AQI ${weather.aqi}` : weather?.condition ?? ' '}
                </Text>
              </View>
            </Pressable>
          </View>
          <Text style={[styles.quoteLine, { color: accentColor }]} numberOfLines={2}>
            “{quote}”
          </Text>
        </View>
      </View>

      <View style={styles.todayStack}>
        <UpNextCard summary={tasksToday} onToggle={handleToggleTask} onOpen={() => navigation.navigate('Routine')} />
        <WorkoutTodayCard workout={workoutToday} streakWeeks={week.streakWeeks} onStart={startTodaysWorkout} onOpen={() => navigation.navigate('Gym')} />
        <FoodTodayCard
          slots={slots}
          kcal={caloriesFromFood}
          protein={protein}
          proteinGoal={proteinGoal}
          onLog={logFood}
          onOpenProtein={() => setProteinModalVisible(true)}
        />
      </View>

      <SectionHeader title="Activity" />

      {/* Health Connect connection banner */}
      {!healthConnected && (
        <HealthConnectBanner
          status={healthConnectStatus}
          connecting={healthConnecting}
          onConnect={connectHealthConnect}
          onInstall={installHealthConnect}
        />
      )}

      <View style={styles.metricsGrid}>
        <MetricCard
          title="Steps"
          value={steps.toLocaleString()}
          subtitle={`${stepGoal.toLocaleString()} goal`}
          footer={`${Math.round(stepsProgress * 100)}% complete`}
          progress={stepsProgress}
          onPress={() => setStepsModalVisible(true)}
          backgroundImage={stepImg}
        />
        <MetricCard
          title="Calories"
          value={caloriesEaten.toLocaleString()}
          subtitle={`${calorieGoal.toLocaleString()} target`}
          accent={colors.secondary}
          footer={`${Math.round(caloriesProgress * 100)}% of target`}
          progress={caloriesProgress}
          onPress={() => setCaloriesModalVisible(true)}
          backgroundImage={calorieImg}
        />
      </View>

      <View style={styles.metricsGrid}>
        <MetricCard
          title="Sleep"
          value={`${sleepHours}h`}
          subtitle={`${sleepGoal}h goal`}
          accent={colors.secondary}
          footer={sleepHours > 0 ? `${Math.round(sleepProgress * 100)}% complete` : 'Tap to log sleep'}
          progress={sleepProgress}
          onPress={() => setSleepModalVisible(true)}
          backgroundImage={sleepImg}
        />
        <MetricCard
          title="Water"
          value={String(waterGlasses)}
          subtitle={`of ${WATER_GOAL_GLASSES} glasses`}
          accent="#38BDF8"
          footer={waterGlasses === 0 ? 'Tap to add a glass' : 'Tap +1 · hold −1'}
          progress={waterGlasses / WATER_GOAL_GLASSES}
          onPress={() => void changeWater(1)}
          onLongPress={() => void changeWater(-1)}
          accessibilityLabel={`Water, ${waterGlasses} of ${WATER_GOAL_GLASSES} glasses. Tap to add a glass, hold to remove one.`}
        />
      </View>

      {/* ─── Step History Chart (Health Connect) ─── */}
      {/* <ChartToggle>
        <StepHistoryChart
          history={stepHistory}
          stepGoal={stepGoal}
          loading={historyLoading}
          onToggleDays={(days) => loadHistory(days)}
        />
      </ChartToggle> */}

      {/* Source indicator */}
      {/* {healthConnected && (
        <View style={styles.sourceIndicator}>
          <MaterialCommunityIcons
            name="heart-pulse"
            size={14}
            color={colors.mutedText}
          />
          <Text style={styles.sourceText}>
            Health Connect • Live
          </Text>
        </View>
      )} */}

      <StepsModal
        visible={stepsModalVisible}
        onClose={() => setStepsModalVisible(false)}
        steps={steps}
        stepGoal={stepGoal}
        distanceKm={trackedDistance}
        caloriesFromSteps={trackedCalories}
        stepHistory={stepHistory}
        historyLoading={historyLoading}
        onToggleDays={(days) => loadHistory(days)}
        onSaveGoal={(val) => handleSaveGoal('steps', val)}
      />
      <CaloriesModal
        visible={caloriesModalVisible}
        onClose={() => setCaloriesModalVisible(false)}
        totalCalories={caloriesEaten}
        calorieGoal={calorieGoal}
        caloriesFromSteps={trackedCalories}
        workouts={todaysWorkouts}
        onSaveGoal={(val) => handleSaveGoal('calories', val)}
      />
      <ProteinModal
        visible={proteinModalVisible}
        onClose={() => setProteinModalVisible(false)}
        proteinTotal={protein}
        proteinGoal={proteinGoal}
        todayMeals={todayMeals}
        history={proteinHistory}
        onAddProtein={handleAddProtein}
        onAddMeal={handleAddMeal}
        onDeleteMeal={handleDeleteMeal}
        onSaveGoal={(val) => handleSaveGoal('protein', val)}
      />
      <SleepModal
        visible={sleepModalVisible}
        onClose={() => setSleepModalVisible(false)}
        sleepHours={todaySleepTotal}
        sleepGoal={sleepGoal}
        sleepLogs={todaySleepLogs}
        onLogSleep={handleLogSleep}
        onDeleteLog={handleDeleteSleepLog}
        onSaveGoal={(val) => handleSaveGoal('sleep', val)}
      />
      <WeatherModal
        visible={weatherModalVisible}
        onClose={() => setWeatherModalVisible(false)}
        weather={weather}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  todayStack: {
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  quoteLine: {
    fontFamily: 'Poppins_500Medium',
    fontStyle: 'italic',
    fontSize: 13,
    lineHeight: 19,
    opacity: 0.9,
  },
  weatherSub: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 10,
    maxWidth: 72,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  heroBannerWrapper: {
    position: 'relative',
    marginHorizontal: -spacing.lg,
    marginTop: -spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    overflow: 'hidden',
    marginBottom: spacing.xs,
  },
  heroBannerImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroBannerImageStyle: {
    opacity: 0.28,
    resizeMode: 'cover',
  },
  heroBannerVignette: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroBannerContent: {
    position: 'relative',
    zIndex: 1,
    gap: spacing.md,
  },
  hero: {
    flex: 1,
    gap: 2,
  },
  greeting: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 22,
    lineHeight: 28,
  },
  motivation: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
  },
  dateText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
  },
  weatherTemp: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
    lineHeight: 18,
  },
  weatherChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  sourceIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.xs,
  },
  sourceText: {
    color: colors.mutedText,
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
  },
});

function getTimeBasedGreeting(date: Date) {
  const hour = date.getHours();

  if (hour >= 5 && hour < 12) return 'Good Morning';
  if (hour >= 12 && hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}
