import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useEffect, useMemo, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, View, Image } from 'react-native';
import { Card, Text } from 'react-native-paper';
import Svg, { Circle, G, Line } from 'react-native-svg';

import { MetricCard } from '../components/MetricCard';
import { ScreenContainer } from '../components/ScreenContainer';
import { SectionHeader } from '../components/SectionHeader';
import { colors, radius, spacing } from '../constants/theme';
import logo from '../../assets/logo.png';
import { formatCompactDate, toPercent } from '../utils/date';
import { motivationalQuotes } from '../utils/mockData';
import { useUserStore } from '../store/useUserStore';
import { getDashboardWeather } from '../services/weather';

const { height: screenHeight } = Dimensions.get('window');

const getQuoteFontSize = (text: string) => {
  if (text.length <= 48) return 18;
  if (text.length <= 68) return 16;
  if (text.length <= 88) return 14;
  return 12;
};

export function DashboardScreen() {
  const navigation = useNavigation<any>();
  const palette = [
    '#22C55E',
    '#38BDF8',
    '#F97316',
    '#A78BFA',
    '#F43F5E',
    '#14B8A6',
  ];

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

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;

    getDashboardWeather().then((result) => {
      if (active) {
        setWeather(result);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const user = useUserStore((s) => s.user);
  const name = user?.displayName?.split(' ')[0] ?? 'Champion';
  const steps = 0;
  const stepGoal = user?.stepGoal ?? 0;
  const caloriesEaten = 0;
  const calorieGoal = user?.calorieGoal ?? 0;
  const protein = 0;
  const proteinGoal = user?.proteinGoal ?? 0;
  const sleepHours = 0;
  const sleepGoal = user?.sleepGoal ?? 0;
  const timeGreeting = `${getTimeBasedGreeting(now)}, ${name}`;
  const motivatingSuffixes = [
    "Let's make progress, fighter.",
    "Stay sharp, stay focused, fighter.",
    "Move strong, move forward, fighter.",
    "Keep pushing, fighter.",
  ];
  const suffix = motivatingSuffixes[now.getDate() % motivatingSuffixes.length];
  return (
    <ScreenContainer>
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
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
        >
          “{quote}”
        </Text>
      </Card>

      <View style={styles.clockWeatherRow}>
        <Card style={[styles.clockCard, { borderColor: `${accentColor}33` }]} mode="contained">
          <AnalogClock date={now} accentColor={accentColor} />
        </Card>

        <Card style={[styles.weatherCard, { borderColor: `${accentColor}22` }]} mode="contained">
          <LiveDigitalClock />
          <Text style={styles.weatherLocation} numberOfLines={1}>
            {weather?.locationName ?? 'Your location'}
          </Text>

          <View style={styles.weatherRow}>
            <Text style={[styles.weatherMetric, { color: accentColor }]}>
              {weather ? `${Math.round(weather.temperature)}°C` : '--'}
            </Text>
            <Text style={styles.weatherMeta}>
              {weather?.condition ?? 'Loading weather'}
            </Text>
          </View>

          <View style={styles.weatherGrid}>
            <View style={styles.weatherChip}>
              <Text style={[styles.chipValue, { color: accentColor }]}>AQI {weather?.aqi ?? '--'}</Text>
              <Text style={styles.chipLabel}>Air</Text>
            </View>
            <View style={styles.weatherChip}>
              <Text style={[styles.chipValue, { color: accentColor }]}>
                {weather ? `${Math.round(weather.rainProbability)}%` : '--'}
              </Text>
              <Text style={styles.chipLabel}>Rain</Text>
            </View>
          </View>
        </Card>
      </View>

      <Pressable
        onPress={() => navigation.navigate('AIChat')}
        style={({ pressed }) => [styles.fitBuddyButton, pressed && styles.fitBuddyButtonPressed]}
      >
        <View style={styles.fitBuddyIconWrap}>
          <Image source={logo} style={styles.fitBuddyLogo} resizeMode="contain" />
        </View>
        <View style={styles.fitBuddyTextWrap}>
          <Text style={styles.fitBuddyTitle}>Vyana AI Chat</Text>
          <Text style={styles.fitBuddySubtitle} numberOfLines={1}>
            For Everything you need for a Good Life.
          </Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={22} color={colors.mutedText} />
      </Pressable>

      <SectionHeader
        title="Today"
      />

      <View style={styles.metricsGrid}>
        <MetricCard
          title="Steps"
          value={steps.toLocaleString()}
          subtitle={`${stepGoal.toLocaleString()} goal`}
          footer={`${Math.round(toPercent(steps, stepGoal) * 100)}% complete`}
        />
        <MetricCard
          title="Calories"
          value={caloriesEaten.toLocaleString()}
          subtitle={`${calorieGoal.toLocaleString()} target`}
          accent={colors.secondary}
          footer={`${Math.round(toPercent(caloriesEaten, calorieGoal) * 100)}% of target`}
        />
      </View>

      <View style={styles.metricsGrid}>
        <MetricCard
          title="Protein"
          value={`${protein}g`}
          subtitle={`${proteinGoal}g goal`}
          footer={`${Math.round(toPercent(protein, proteinGoal) * 100)}% complete`}
        />
        <MetricCard
          title="Sleep"
          value={`${sleepHours}h`}
          subtitle={`${sleepGoal}h goal`}
          accent={colors.secondary}
          footer={`${Math.round(toPercent(sleepHours, sleepGoal) * 100)}% complete`}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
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
    backgroundColor: 'rgba(255,255,255,0.02)',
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
  weatherLocation: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 10,
  },
  weatherRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  weatherMetric: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
  },
  weatherMeta: {
    flex: 1,
    textAlign: 'right',
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 10,
  },
  weatherGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: 2,
  },
  weatherChip: {
    flex: 1,
    borderRadius: radius.md,
    paddingVertical: 6,
    paddingHorizontal: 6,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  chipValue: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 11,
    lineHeight: 13,
  },
  chipLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 9,
    marginTop: 2,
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
  fitBuddyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.25)',
    backgroundColor: 'rgba(8, 8, 8, 0.12)',
    marginBottom: spacing.sm,
  },
  fitBuddyButtonPressed: {
    opacity: 0.9,
  },
  fitBuddyIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },

  fitBuddyLogo: {
    width: 74,
    height: 74,
    borderRadius: 999,
  },
  fitBuddyTextWrap: {
    flex: 1,
    gap: 2,
  },
  fitBuddyTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  fitBuddySubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 11,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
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
