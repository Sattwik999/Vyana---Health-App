import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { ExerciseThumb } from '../components/ExerciseArt';
import { MiniLineChart } from '../components/MiniLineChart';
import { ScreenContainer } from '../components/ScreenContainer';
import { colors, radius, spacing } from '../constants/theme';
import type { RootStackParamList } from '../navigation/types';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { exerciseHistory, exerciseRecords, type HistoryEntry, type LoggedSet } from '../utils/workoutProgress';
import { templateFor } from '../utils/workoutStart';
import { suggestNext } from '../utils/weightSuggestion';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Wed, 9 Dec" (and the year when it isn't this year). */
function formatDay(key: string, withWeekday = true) {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const year = y === new Date().getFullYear() ? '' : ` ${y}`;
  return `${withWeekday ? `${DAYS[date.getDay()]}, ` : ''}${d} ${MONTHS[m - 1]}${year}`;
}

const kg = (value: number) => `${Number.isInteger(value) ? value : value.toFixed(1)} kg`;
const repsText = (value: number) => `${value} reps`;
/** "65 kg × 5", or "12 reps" for a bodyweight set. */
const setText = ({ weight, reps }: LoggedSet) => (weight > 0 ? `${kg(weight)} × ${reps}` : repsText(reps));
const totalReps = (entry: HistoryEntry) => entry.sets.reduce((sum, set) => sum + set.reps, 0);

/** One exercise over time: records, a chart, and every time it was done. */
export function ExerciseHistoryScreen() {
  const navigation = useNavigation<NavProp>();
  const { name } = useRoute<RouteProp<RootStackParamList, 'ExerciseHistory'>>().params;
  const sessions = useWorkoutStore((s) => s.sessions);
  const workouts = useWorkoutStore((s) => s.workouts);
  const [chart, setChart] = useState<'heaviest' | 'oneRepMax'>('heaviest');

  const history = useMemo(() => exerciseHistory(name, sessions, workouts), [name, sessions, workouts]);
  const records = useMemo(() => exerciseRecords(history), [history]);
  const template = templateFor(name, '');
  const suggestion = useMemo(() => suggestNext(history, { name, category: template.category }), [history, name, template.category]);
  // Bodyweight exercises (no weight ever logged) are tracked by reps instead.
  const bodyweight = history.length > 0 && history.every((entry) => entry.best.weight === 0);
  const mostTotalReps = useMemo(
    () => history.reduce<{ value: number; date: string } | null>((top, entry) => (!top || totalReps(entry) > top.value ? { value: totalReps(entry), date: entry.date } : top), null),
    [history],
  );

  const chartOptions = bodyweight
    ? ({ heaviest: 'Most reps', oneRepMax: 'Total reps' } as const)
    : ({ heaviest: 'Heaviest set', oneRepMax: 'Est. 1-rep max' } as const);
  const format = bodyweight ? repsText : kg;
  const points = history.map((entry) => ({
    label: formatDay(entry.date, false),
    value: bodyweight
      ? chart === 'heaviest' ? entry.best.reps : totalReps(entry)
      : chart === 'heaviest' ? entry.best.weight : entry.oneRepMax,
  }));

  const recordTiles = bodyweight
    ? [
        { icon: 'trophy-outline', color: '#FACC15', value: records.heaviest ? repsText(records.heaviest.reps) : '—', label: 'Most reps in a set', date: records.heaviest?.date },
        { icon: 'counter', color: colors.primary, value: mostTotalReps ? repsText(mostTotalReps.value) : '—', label: 'Most reps in a workout', date: mostTotalReps?.date },
      ]
    : [
        { icon: 'trophy-outline', color: '#FACC15', value: records.heaviest ? setText(records.heaviest) : '—', label: 'Heaviest set', date: records.heaviest?.date },
        { icon: 'arm-flex-outline', color: colors.primary, value: records.bestOneRepMax ? kg(records.bestOneRepMax.value) : '—', label: 'Best est. 1-rep max', date: records.bestOneRepMax?.date },
        { icon: 'weight-kilogram', color: colors.primary, value: records.bestVolume ? kg(records.bestVolume.value) : '—', label: 'Best workout volume', date: records.bestVolume?.date },
      ];

  return (
    <ScreenContainer scrollable={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
          </Pressable>
          <Text variant="titleLarge" style={styles.headerTitle} numberOfLines={1}>
            {name}
          </Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.intro}>
          <ExerciseThumb name={name} size={56} color={colors.primary} icon="dumbbell" />
          <View style={{ flex: 1 }}>
            <Text style={styles.introTitle}>{[template.category, template.equipment].filter(Boolean).join(' • ')}</Text>
            <Text style={styles.introSub}>
              {records.times === 0 ? 'Not logged yet' : `Logged ${records.times} time${records.times === 1 ? '' : 's'}`}
            </Text>
          </View>
        </View>

        {history.length === 0 ? (
          <View style={styles.empty}>
            <MaterialCommunityIcons name="chart-line" size={40} color={colors.mutedText} />
            <Text style={styles.emptyTitle}>No history yet</Text>
            <Text style={styles.emptyText}>Finish a workout with this exercise and your progress shows up here.</Text>
          </View>
        ) : (
          <>
            <View style={styles.records}>
              {recordTiles.map((tile) => (
                <View key={tile.label} style={styles.record} accessible accessibilityLabel={`${tile.label}: ${tile.value}${tile.date ? `, ${formatDay(tile.date)}` : ''}`}>
                  <MaterialCommunityIcons name={tile.icon as 'trophy-outline'} size={18} color={tile.color} />
                  <Text style={styles.recordValue} numberOfLines={1} adjustsFontSizeToFit>
                    {tile.value}
                  </Text>
                  <Text style={styles.recordLabel}>{tile.label}</Text>
                  {tile.date ? <Text style={styles.recordDate}>{formatDay(tile.date, false)}</Text> : null}
                </View>
              ))}
            </View>

            {suggestion ? (
              <View style={styles.nextCard} accessible accessibilityLabel={`Next time: ${suggestion.text}. ${suggestion.reason}`}>
                <MaterialCommunityIcons
                  name={suggestion.change === 'up' ? 'trending-up' : suggestion.change === 'down' ? 'trending-down' : 'target'}
                  size={22}
                  color={suggestion.change === 'up' ? colors.success : suggestion.change === 'down' ? colors.warning : colors.primary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.nextKicker}>Next time</Text>
                  <Text style={styles.nextText}>{suggestion.text}</Text>
                  <Text style={styles.nextReason}>{suggestion.reason}</Text>
                </View>
              </View>
            ) : null}

            <View style={styles.card}>
              <View style={styles.toggle}>
                {(['heaviest', 'oneRepMax'] as const).map((option) => (
                  <Pressable
                    key={option}
                    style={[styles.toggleOption, chart === option && styles.toggleOptionActive]}
                    onPress={() => setChart(option)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: chart === option }}
                  >
                    <Text style={[styles.toggleText, chart === option && styles.toggleTextActive]}>{chartOptions[option]}</Text>
                  </Pressable>
                ))}
              </View>
              <MiniLineChart
                points={points}
                format={format}
                accessibilityLabel={`${chartOptions[chart]} over ${points.length} workouts, latest ${format(points[points.length - 1].value)}`}
              />
              {history.length === 1 ? <Text style={styles.chartHint}>Log it again to see a trend.</Text> : null}
            </View>

            <Text style={styles.sectionTitle}>History</Text>
            {[...history].reverse().map((entry, index) => (
              <View key={`${entry.date}-${index}`} style={styles.entry}>
                <View style={styles.entryTop}>
                  <Text style={styles.entryDate}>{formatDay(entry.date)}</Text>
                  <Text style={styles.entryBest}>Best {setText(entry.best)}</Text>
                </View>
                <Text style={styles.entrySets}>
                  {entry.sets.length} {entry.sets.length === 1 ? 'set' : 'sets'}: {entry.sets.map((set) => (set.weight > 0 ? `${set.weight}×${set.reps}` : `${set.reps}`)).join('  ·  ')}
                </Text>
                <Text style={styles.entryMeta}>
                  {entry.volume > 0 ? `Est. 1-rep max ${kg(entry.oneRepMax)} · volume ${kg(entry.volume)}` : `${totalReps(entry)} reps in total`}
                </Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: 120,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
  },
  intro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  introTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
  },
  introSub: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
  },
  records: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  record: {
    flex: 1,
    gap: 2,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  recordValue: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 15,
  },
  recordLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 11,
  },
  recordDate: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 10,
    opacity: 0.8,
  },
  nextCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(6,182,212,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(6,182,212,0.3)',
  },
  nextKicker: {
    color: colors.primary,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  nextText: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
  },
  nextReason: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  card: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggle: {
    flexDirection: 'row',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    padding: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  toggleOption: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
  },
  toggleOptionActive: {
    backgroundColor: colors.primary,
  },
  toggleText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
  },
  toggleTextActive: {
    color: colors.background,
  },
  chartHint: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
    textAlign: 'center',
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
    marginTop: spacing.sm,
  },
  entry: {
    padding: spacing.md,
    gap: 4,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  entryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  entryDate: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  entryBest: {
    color: colors.primary,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
  },
  entrySets: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
  },
  entryMeta: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  emptyTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 16,
  },
  emptyText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 280,
  },
});
