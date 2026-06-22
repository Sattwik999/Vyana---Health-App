import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { colors, radius, spacing } from '../constants/theme';
import type { StepRecord } from '../services/healthConnect';

type StepHistoryChartProps = {
  history: StepRecord[];
  stepGoal: number;
  loading?: boolean;
  onToggleDays?: (days: number) => void;
};

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getBarColors(percentage: number): [string, string] {
  if (percentage >= 0.8) return ['#22C55E', '#16A34A']; // Green - goal met
  if (percentage >= 0.5) return ['#F59E0B', '#D97706']; // Yellow/amber - halfway
  return ['#EF4444', '#DC2626']; // Red - below half
}

function getDayLabel(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  return DAY_LABELS[date.getDay()];
}

function formatSteps(steps: number): string {
  if (steps >= 10000) return `${(steps / 1000).toFixed(1)}k`;
  if (steps >= 1000) return `${(steps / 1000).toFixed(1)}k`;
  return steps.toString();
}

export function StepHistoryChart({
  history,
  stepGoal,
  loading = false,
  onToggleDays,
}: StepHistoryChartProps) {
  const [viewDays, setViewDays] = useState<7 | 30>(7);

  const displayData = viewDays === 7 ? history.slice(-7) : history;
  const maxSteps = Math.max(...displayData.map((d) => d.steps), stepGoal);

  // Stats
  const totalSteps = displayData.reduce((sum, d) => sum + d.steps, 0);
  const avgSteps = displayData.length > 0 ? Math.round(totalSteps / displayData.length) : 0;
  const bestDay = displayData.reduce((best, d) => (d.steps > best.steps ? d : best), { date: '', steps: 0 });
  const daysAboveGoal = displayData.filter((d) => d.steps >= stepGoal).length;

  const handleToggle = (days: 7 | 30) => {
    setViewDays(days);
    onToggleDays?.(days);
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <MaterialCommunityIcons name="loading" size={24} color={colors.mutedText} />
          <Text style={styles.loadingText}>Loading step history...</Text>
        </View>
      </View>
    );
  }

  if (displayData.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="shoe-print" size={32} color={colors.mutedText} />
          <Text style={styles.emptyText}>No step history available</Text>
          <Text style={styles.emptySubtext}>
            Connect Health Connect to start tracking
          </Text>
        </View>
      </View>
    );
  }

  // Goal line position
  const goalLinePercent = maxSteps > 0 ? (stepGoal / maxSteps) * 100 : 0;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Step History</Text>
          <Text style={styles.subtitle}>
            {viewDays === 7 ? 'Past 7 days' : 'Past 30 days'}
          </Text>
        </View>
        <View style={styles.toggleRow}>
          <Pressable
            onPress={() => handleToggle(7)}
            style={[styles.togglePill, viewDays === 7 && styles.togglePillActive]}
          >
            <Text style={[styles.toggleText, viewDays === 7 && styles.toggleTextActive]}>
              7D
            </Text>
          </Pressable>
          <Pressable
            onPress={() => handleToggle(30)}
            style={[styles.togglePill, viewDays === 30 && styles.togglePillActive]}
          >
            <Text style={[styles.toggleText, viewDays === 30 && styles.toggleTextActive]}>
              30D
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Chart */}
      <View style={styles.chartWrapper}>
        {/* Goal line */}
        {stepGoal > 0 && goalLinePercent <= 100 && (
          <View style={[styles.goalLine, { bottom: `${goalLinePercent}%` }]}>
            <View style={styles.goalLineDash} />
            <Text style={styles.goalLineLabel}>
              {formatSteps(stepGoal)}
            </Text>
          </View>
        )}

        {/* Bars */}
        <View style={styles.barsContainer}>
          {displayData.map((record, index) => {
            const percentage = maxSteps > 0 ? record.steps / maxSteps : 0;
            const heightPercent = Math.max(percentage * 100, 2); // min 2% for visibility
            const goalPercent = stepGoal > 0 ? record.steps / stepGoal : 0;
            const barColors = getBarColors(goalPercent);
            const isToday = index === displayData.length - 1;

            return (
              <View key={record.date} style={styles.barColumn}>
                {/* Step count above bar (only show for 7-day view) */}
                {viewDays === 7 && (
                  <Text style={styles.barValue} numberOfLines={1}>
                    {formatSteps(record.steps)}
                  </Text>
                )}

                {/* Bar */}
                <View style={styles.barTrack}>
                  <LinearGradient
                    colors={barColors}
                    start={{ x: 0, y: 1 }}
                    end={{ x: 0, y: 0 }}
                    style={[
                      styles.barFill,
                      { height: `${heightPercent}%` },
                      isToday && styles.barFillToday,
                    ]}
                  />
                </View>

                {/* Day label */}
                <Text style={[styles.dayLabel, isToday && styles.dayLabelToday]}>
                  {viewDays === 7 ? getDayLabel(record.date) : (index % 5 === 0 ? (index + 1).toString() : '')}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{formatSteps(avgSteps)}</Text>
          <Text style={styles.statLabel}>Avg/day</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: colors.primary }]}>
            {formatSteps(bestDay.steps)}
          </Text>
          <Text style={styles.statLabel}>Best day</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: colors.secondary }]}>
            {daysAboveGoal}/{displayData.length}
          </Text>
          <Text style={styles.statLabel}>Goal met</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.xl,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontFamily: 'Poppins_700Bold',
  },
  subtitle: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 999,
    padding: 3,
  },
  togglePill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 999,
  },
  togglePillActive: {
    backgroundColor: colors.primary,
  },
  toggleText: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  toggleTextActive: {
    color: colors.background,
  },
  chartWrapper: {
    position: 'relative',
    paddingTop: spacing.sm,
  },
  goalLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },
  goalLineDash: {
    flex: 1,
    height: 1,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  goalLineLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontFamily: 'Poppins_600SemiBold',
    marginLeft: 4,
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 140,
    gap: 2,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  barValue: {
    color: colors.mutedText,
    fontSize: 9,
    fontFamily: 'Poppins_600SemiBold',
    textAlign: 'center',
  },
  barTrack: {
    width: '70%',
    height: 100,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 999,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 999,
  },
  barFillToday: {
    shadowColor: '#22C55E',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  },
  dayLabel: {
    color: colors.mutedText,
    fontSize: 10,
    fontFamily: 'Poppins_400Regular',
  },
  dayLabelToday: {
    color: colors.primary,
    fontFamily: 'Poppins_600SemiBold',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  statItem: {
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    color: colors.text,
    fontSize: 15,
    fontFamily: 'Poppins_700Bold',
  },
  statLabel: {
    color: colors.mutedText,
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  loadingText: {
    color: colors.mutedText,
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  emptyText: {
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
  emptySubtext: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
});
