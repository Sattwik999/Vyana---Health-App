import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Dimensions, ImageBackground, Pressable, StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line } from 'react-native-svg';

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
import { bodyWeightKg, estimateWorkoutCalories } from '../utils/workoutCalories';

// Time-based background images
const morningImg = require('../../assets/morning.png');
const noonImg = require('../../assets/noon.png');
const afternoonImg = require('../../assets/afternoon.png');
const nightImg = require('../../assets/night.png');

// Metric card background images
const stepImg = require('../../assets/step.png');
const calorieImg = require('../../assets/calorie.png');
const proteinImg = require('../../assets/protein.png');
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
import { agentAvailable } from '../services/agent/agent';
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
  updateTodayMetrics,
  type MealLogEntry,
  type DailyMetrics,
  type SleepLogEntry,
} from '../services/offlineDatabase';

const { height: screenHeight } = Dimensions.get('window');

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

const getQuoteFontSize = (text: string) => {
  if (text.length <= 48) return 18;
  if (text.length <= 68) return 16;
  if (text.length <= 88) return 14;
  return 12;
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
  useEffect(() => {
    if (!caloriesModalVisible) return;
    getUserProfile()
      .then((profile) => setBodyWeight(bodyWeightKg(profile)))
      .catch(() => setBodyWeight(null));
  }, [caloriesModalVisible]);
  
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

  const quoteFontSize = getQuoteFontSize(quote);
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
    lastUpdated: trackerUpdatedAt,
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
      const [metrics, meals, sleepTotal, sleepLogs] = await Promise.all([
        getOrCreateTodayMetrics(),
        getMealLogsByDate(),
        getTotalSleepByDate(),
        getSleepLogsByDateWithId(),
      ]);
      // Only the newest load may update the screen (an older one could finish later).
      if (request !== loadRequest.current) return;
      setDailyMetrics(metrics);
      setTodayMeals(meals);
      setTodaySleepTotal(sleepTotal);
      setTodaySleepLogs(sleepLogs);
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
  const liveBurn = healthConnected && trackerUpdatedAt && toLocalDateKey(trackerUpdatedAt) === todayKey ? trackedCalories : null;
  const savedBurn = dailyMetrics?.date === todayKey && dailyMetrics.caloriesBurnt > 0 ? dailyMetrics.caloriesBurnt : null;
  const caloriesBurned = liveBurn ?? savedBurn;
  const calorieGoal = user?.calorieGoal ?? 0;
  const protein = todayMeals.reduce((sum, m) => sum + m.protein_grams, 0);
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
  const caloriesProgress = caloriesBurned !== null && calorieGoal > 0 ? toPercent(caloriesBurned, calorieGoal) : undefined;
  const proteinProgress = toPercent(protein, proteinGoal);
  const sleepProgress = toPercent(sleepHours, sleepGoal);
  const timeImage = getTimeBasedImage(now);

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
          <View style={styles.hero}>
            <Text variant="headlineSmall" style={styles.greeting}>
              {timeGreeting}
            </Text>
            <Text variant="bodyMedium" style={[styles.motivation, { color: accentColor }]}>
              {suffix}
            </Text>
            <Text variant="bodyMedium" style={styles.dateText}>
              {formatCompactDate(new Date())}
            </Text>
          </View>

          <Card
            style={[
              styles.quoteCard,
              { maxHeight: screenHeight * 0.2, backgroundColor: quoteBackground, borderColor: `${accentColor}33` },
            ]}
            mode="contained"
          >
            <Text
              variant="titleMedium"
          style={[styles.quoteText, { fontSize: quoteFontSize, color: accentColor }]}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
        >
          “{quote}”
        </Text>
      </Card>

      <View style={styles.clockWeatherRow}>
        <Pressable onPress={() => navigation.navigate('Pomodoro')}>
          <Card style={[styles.clockCard, { borderColor: `${accentColor}33` }]} mode="contained">
            <AnalogClock date={now} accentColor={accentColor} />
          </Card>
        </Pressable>

        <Pressable onPress={() => weather && setWeatherModalVisible(true)} style={{ flex: 1 }}>
        <Card style={[styles.weatherCard, { borderColor: `${accentColor}22` }]} mode="contained">
          <View style={styles.weatherTopRow}>
            <View style={styles.weatherTempBlock}>
              <Text style={[styles.weatherTemp, { color: accentColor }]}>
                {weather ? `${Math.round(weather.temperature)}°` : '--'}
              </Text>
              <Text style={styles.weatherCondition} numberOfLines={1}>
                {weather?.condition ?? 'Loading...'}
              </Text>
            </View>
            <MaterialCommunityIcons
              name={getWeatherIconName(weather?.condition)}
              size={32}
              color={accentColor}
              style={{ opacity: 0.9 }}
            />
          </View>

          <View style={styles.weatherLocationRow}>
            <MaterialCommunityIcons name="map-marker" size={9} color={colors.mutedText} />
            <Text style={styles.weatherLocation} numberOfLines={1}>
              {weather?.locationName ?? 'Your location'}
            </Text>
          </View>

          <View style={styles.weatherGrid}>
            <View style={styles.weatherChip}>
              <Text style={[styles.chipValue, { color: accentColor }]}>
                {weather?.aqi ?? '--'}
              </Text>
              <Text style={styles.chipLabel}>AQI</Text>
            </View>
            <View style={styles.weatherChipDivider} />
            <View style={styles.weatherChip}>
              <Text style={[styles.chipValue, { color: accentColor }]}>
                {weather ? `${Math.round(weather.rainProbability)}%` : '--'}
              </Text>
              <Text style={styles.chipLabel}>Rain</Text>
            </View>
          </View>
        </Card>
        </Pressable>
      </View>

        </View>
      </View>

      <SectionHeader
        title="Today"
      />

      {/* Health Connect connection banner */}
      {!healthConnected && (
        <HealthConnectBanner
          status={healthConnectStatus}
          connecting={healthConnecting}
          onConnect={connectHealthConnect}
          onInstall={installHealthConnect}
        />
      )}

      {/* <View style={styles.metricsGrid}>
        <MetricCard
          title="Steps"
          value={steps.toLocaleString()}
          subtitle={`${stepGoal.toLocaleString()} goal`}
          footer={`${Math.round(stepsProgress * 100)}% complete`}
          progress={stepsProgress}
        />
        <MetricCard
          title="Calories"
          value={caloriesBurned?.toLocaleString() ?? '—'}
          subtitle={`${calorieGoal.toLocaleString()} target`}
          accent={colors.secondary}
          footer={`${Math.round(caloriesProgress * 100)}% of target`}
          progress={caloriesProgress}
        />
      </View>

      <View style={styles.metricsGrid}>
        <MetricCard
          title="Protein"
          value={`${protein}g`}
          subtitle={`${proteinGoal}g goal`}
          footer={`${Math.round(proteinProgress * 100)}% complete`}
          progress={proteinProgress}
        />
        <MetricCard
          title="Sleep"
          value={`${sleepHours}h`}
          subtitle={`${sleepGoal}h goal`}
          accent={colors.secondary}
          footer={`${Math.round(sleepProgress * 100)}% complete`}
          progress={sleepProgress}
        />
      </View> */}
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
          value={caloriesBurned?.toLocaleString() ?? '—'}
          subtitle={`${calorieGoal.toLocaleString()} target`}
          accent={colors.secondary}
          footer={caloriesProgress === undefined ? undefined : `${Math.round(caloriesProgress * 100)}% of target`}
          progress={caloriesProgress}
          onPress={() => setCaloriesModalVisible(true)}
          backgroundImage={calorieImg}
        />
      </View>

      <View style={styles.metricsGrid}>
        <MetricCard
          title="Protein"
          value={`${protein}g`}
          subtitle={`${proteinGoal}g goal`}
          footer={`${Math.round(proteinProgress * 100)}% complete`}
          progress={proteinProgress}
          onPress={() => setProteinModalVisible(true)}
          backgroundImage={proteinImg}
        />
        <MetricCard
          title="Sleep"
          value={`${sleepHours}h`}
          subtitle={`${sleepGoal}h goal`}
          accent={colors.secondary}
          footer={`${Math.round(sleepProgress * 100)}% complete`}
          progress={sleepProgress}
          onPress={() => setSleepModalVisible(true)}
          backgroundImage={sleepImg}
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
        stepHistory={stepHistory}
        historyLoading={historyLoading}
        onToggleDays={(days) => loadHistory(days)}
        onSaveGoal={(val) => handleSaveGoal('steps', val)}
      />
      <CaloriesModal
        visible={caloriesModalVisible}
        onClose={() => setCaloriesModalVisible(false)}
        totalCalories={caloriesBurned}
        source={liveBurn === null ? 'Saved daily total' : 'Health Connect'}
        meals={todayMeals.filter(entry => entry.date === todayKey)}
        date={todayKey}
        onMealSaved={syncProtein}
        onLogFood={agentAvailable() ? () => {
          setCaloriesModalVisible(false);
          navigation.navigate('AIChat', { draft: 'Log my meal: ' });
        } : undefined}
        calorieGoal={calorieGoal}
        workouts={todaysWorkouts}
        onSaveGoal={(val) => handleSaveGoal('calories', val)}
      />
      <ProteinModal
        visible={proteinModalVisible}
        onClose={() => setProteinModalVisible(false)}
        proteinTotal={protein}
        proteinGoal={proteinGoal}
        todayMeals={todayMeals}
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
  heroBannerWrapper: {
    position: 'relative',
    marginHorizontal: -spacing.lg,
    marginTop: -spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    overflow: 'hidden',
    marginBottom: spacing.sm,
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
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
    paddingVertical: spacing.xl,
  },
  greeting: {
    color: colors.text,
    fontWeight: '700',
    fontFamily: 'Poppins_700Bold',
    textAlign: 'center',
    fontSize: 22,
    lineHeight: 28,
  },
  motivation: {
    color: colors.primary,
    fontFamily: 'Poppins_600SemiBold',
    textAlign: 'center',
    fontSize: 14,
    letterSpacing: 0.3,
  },
  dateText: {
    color: colors.mutedText,
    textAlign: 'center',
  },
  clockWeatherRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  clockCard: {
    flex: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    backgroundColor: 'rgba(174, 112, 112, 0.02)',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 112,
    maxHeight: 112,
  },
  weatherCard: {
    flex: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.02)',
    minHeight: 112,
    maxHeight: 112,
    justifyContent: 'center',
    gap: 4,
  },
  analogClock: {
    width: 76,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  analogFace: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 999,
  },
  clockTick: {
    position: 'absolute',
    width: 1,
    borderRadius: 999,
  },
  centerDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.text,
    zIndex: 5,
  },
  hand: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    borderRadius: 999,
    zIndex: 4,
  },
  hourHand: {
    width: 3,
    height: 16,
    marginLeft: -1.5,
    marginTop: -16,
  },
  minuteHand: {
    width: 2,
    height: 22,
    marginLeft: -1,
    marginTop: -22,
  },
  secondHand: {
    width: 1,
    height: 24,
    marginLeft: -0.5,
    marginTop: -24,
  },
  weatherTime: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 14,
    lineHeight: 16,
  },
  weatherTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  weatherTempBlock: {
    gap: 0,
  },
  weatherTemp: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 26,
    lineHeight: 30,
  },
  weatherCondition: {
    color: colors.text,
    fontFamily: 'Poppins_500Medium',
    fontSize: 10,
    opacity: 0.85,
  },
  weatherLocation: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 9,
    flex: 1,
  },
  weatherLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  weatherGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: radius.sm,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  weatherChip: {
    flex: 1,
    alignItems: 'center',
  },
  weatherChipDivider: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  chipValue: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 12,
    lineHeight: 14,
  },
  chipLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 8,
    marginTop: 1,
  },
  quoteCard: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
    justifyContent: 'center',
  },
  quoteText: {
    lineHeight: 22,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    width: '100%',
    includeFontPadding: false,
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

function AnalogClock({ date, accentColor }: { date: Date; accentColor: string }) {
  const size = 76;
  const center = size / 2;
  const [frameDate, setFrameDate] = useState(date);

  useEffect(() => {
    let frameId = 0;

    const loop = () => {
      setFrameDate(new Date());
      frameId = requestAnimationFrame(loop);
    };

    frameId = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(frameId);
  }, []);

  const secondRotation = getSecondRotation(frameDate);
  const minuteRotation = getMinuteRotation(frameDate);
  const hourRotation = getHourRotation(frameDate);

  return (
    <View style={styles.analogClock}>
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={center - 1}
          fill={`${accentColor}12`}
          stroke={`${accentColor}45`}
          strokeWidth={1}
        />

        {Array.from({ length: 12 }).map((_, index) => (
          <G key={`tick-${index}`} transform={`rotate(${index * 30} ${center} ${center})`}>
            <Line
              x1={center}
              y1={7}
              x2={center}
              y2={index % 3 === 0 ? 15 : 12}
              stroke={index % 3 === 0 ? accentColor : colors.border}
              strokeWidth={index % 3 === 0 ? 1.6 : 1}
              strokeLinecap="round"
            />
          </G>
        ))}

        <G transform={`rotate(${hourRotation} ${center} ${center})`}>
          <Line x1={center} y1={center} x2={center} y2={center - 14} stroke={colors.text} strokeWidth={2.4} strokeLinecap="round" />
        </G>
        <G transform={`rotate(${minuteRotation} ${center} ${center})`}>
          <Line x1={center} y1={center} x2={center} y2={center - 20} stroke={colors.text} strokeWidth={1.8} strokeLinecap="round" opacity={0.85} />
        </G>
        <G transform={`rotate(${secondRotation} ${center} ${center})`}>
          <Line x1={center} y1={center + 1} x2={center} y2={center - 22} stroke={accentColor} strokeWidth={1.15} strokeLinecap="round" />
        </G>

        <Circle cx={center} cy={center} r={2.5} fill={colors.text} />
      </Svg>
    </View>
  );
}

function LiveDigitalClock() {
  const [time, setTime] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return (
    <Text variant="titleMedium" style={styles.weatherTime}>
      {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
    </Text>
  );
}

function getSecondRotation(date: Date) {
  return date.getSeconds() * 6 + date.getMilliseconds() * 0.006;
}

function getMinuteRotation(date: Date) {
  return date.getMinutes() * 6 + date.getSeconds() * 0.1;
}

function getHourRotation(date: Date) {
  return ((date.getHours() % 12) * 30) + date.getMinutes() * 0.5;
}
