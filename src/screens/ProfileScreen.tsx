import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, Avatar } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { ScreenContainer } from '../components/ScreenContainer';
import { ACTIVITY_LEVELS, GOALS, labelFor } from '../constants/profileOptions';
import { colors, radius, spacing } from '../constants/theme';
import { getUserProfile, getProteinHistory, type DailyProteinSummary } from '../services/offlineDatabase';
import { useUserStore } from '../store/useUserStore';
import { useStepTracker } from '../hooks/useStepTracker';
import type { SavedWorkoutSession } from '../store/useSavedWorkoutStore';
import { useWorkoutStore } from '../store/useWorkoutStore';
import type { RootStackParamList } from '../navigation/types';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

// ─── ProfileScreen ────────────────────────────────────────────────────────────

export function ProfileScreen() {
  const navigation = useNavigation<NavProp>();
  const user = useUserStore((s) => s.user);
  // Every finished workout, not only the ones saved for reuse.
  const savedWorkouts = useWorkoutStore((s) => s.sessions);

  const [profile, setProfile] = useState<any>(null);
  const [proteinHistory, setProteinHistory] = useState<DailyProteinSummary[]>([]);
  const [expandedProteinDay, setExpandedProteinDay] = useState<string | null>(null);

  const { steps, calories, distanceKm, stepHistory } = useStepTracker(7);

  // Reload profile when screen comes into focus (after editing)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      getUserProfile().then((p) => {
        if (active) setProfile(p);
      });
      getProteinHistory(7).then((h) => {
        if (active) setProteinHistory(h);
      });
      return () => { active = false; };
    }, [])
  );

  const name = profile?.name || 'User';
  const age = profile?.age || 0;
  const gender = profile?.gender || '';
  const heightVal = profile?.height || 0;
  const weightVal = profile?.weight || 0;
  const imageUri = profile?.imageUri || null;
  const unitSystem = profile?.unitSystem || 'metric';
  const heightUnit = unitSystem === 'metric' ? 'cm' : 'in';
  const weightUnit = unitSystem === 'metric' ? 'kg' : 'lbs';
  const goalLabel = labelFor(GOALS, profile?.goal) || 'Stay healthy';
  const activityLabel = labelFor(ACTIVITY_LEVELS, profile?.activityLevel) || 'Moderately active';

  // BMI
  const bmi = (() => {
    if (!heightVal || !weightVal) return null;
    const h = unitSystem === 'metric' ? heightVal : heightVal * 2.54;
    const w = unitSystem === 'metric' ? weightVal : weightVal * 0.453592;
    return w / ((h / 100) ** 2);
  })();

  // Step history for mini chart
  const maxSteps = Math.max(...stepHistory.map((s) => s.steps), 1);

  // Recent workouts (last 5)
  const recentWorkouts = savedWorkouts.slice(0, 5);

  const totalWorkouts = savedWorkouts.length;
  const totalVolume = savedWorkouts.reduce((sum, w) => sum + w.totalVolume, 0);
  const totalDuration = savedWorkouts.reduce((sum, w) => sum + w.durationSeconds, 0);

  return (
    <ScreenContainer>
      {/* ─── Profile Header ─── */}
      <View style={styles.profileHeader}>
        <Pressable onPress={() => navigation.navigate('EditProfile')} style={styles.avatarRing}>
          {imageUri ? (
            <Avatar.Image size={90} source={{ uri: imageUri }} />
          ) : (
            <Avatar.Text
              size={90}
              label={name.substring(0, 2).toUpperCase()}
              style={{ backgroundColor: `${colors.primary}18` }}
              color={colors.primary}
            />
          )}
        </Pressable>
        <Text style={styles.profileName}>{name}</Text>
        <Text style={styles.profileMeta}>
          {age ? `${age} yrs` : ''}
          {age && gender ? '  •  ' : ''}
          {gender ? gender.charAt(0).toUpperCase() + gender.slice(1) : ''}
          {(age || gender) && heightVal ? '  •  ' : ''}
          {heightVal ? `${heightVal} ${heightUnit}` : ''}
        </Text>
      </View>

      {/* ─── Quick Stats Row ─── */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{weightVal || '--'}</Text>
          <Text style={styles.statLabel}>{weightUnit}</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{bmi ? bmi.toFixed(1) : '--'}</Text>
          <Text style={styles.statLabel}>BMI</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{totalWorkouts}</Text>
          <Text style={styles.statLabel}>Workouts</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{goalLabel}</Text>
          <Text style={styles.statLabel}>Goal</Text>
        </View>
      </View>

      {/* ─── Today's Activity ─── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Today's Activity</Text>
        <View style={styles.activityRow}>
          <View style={styles.activityCard}>
            <MaterialCommunityIcons name="walk" size={20} color={colors.primary} />
            <Text style={styles.activityValue}>{steps.toLocaleString()}</Text>
            <Text style={styles.activityLabel}>Steps</Text>
          </View>
          <View style={styles.activityCard}>
            <MaterialCommunityIcons name="fire" size={20} color={colors.secondary} />
            <Text style={styles.activityValue}>{calories}</Text>
            <Text style={styles.activityLabel}>Calories</Text>
          </View>
          <View style={styles.activityCard}>
            <MaterialCommunityIcons name="map-marker-distance" size={20} color="#A78BFA" />
            <Text style={styles.activityValue}>{distanceKm.toFixed(1)}</Text>
            <Text style={styles.activityLabel}>km</Text>
          </View>
        </View>
      </View>

      {/* ─── Step History (7 day mini bar chart) ─── */}
      {stepHistory.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Step History</Text>
          <View style={styles.chartRow}>
            {stepHistory.map((record, i) => {
              const barHeight = Math.max((record.steps / maxSteps) * 60, 4);
              const dayName = new Date(record.date).toLocaleDateString('en', { weekday: 'short' }).charAt(0);
              return (
                <View key={i} style={styles.chartBarWrap}>
                  <View style={[styles.chartBar, { height: barHeight, backgroundColor: colors.primary }]} />
                  <Text style={styles.chartDayLabel}>{dayName}</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* ─── Workout History ─── */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Workout History</Text>
          {totalWorkouts > 0 && (
            <Pressable onPress={() => navigation.navigate('SavedWorkouts', { mode: 'history' })}>
              <Text style={styles.seeAllText}>See All</Text>
            </Pressable>
          )}
        </View>

        {totalWorkouts === 0 ? (
          <Text style={styles.emptyText}>No workouts recorded yet. Hit the gym!</Text>
        ) : (
          <>
            {/* Summary strip */}
            <View style={styles.workoutSummary}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryValue}>{totalWorkouts}</Text>
                <Text style={styles.summaryLabel}>Sessions</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryValue}>{Math.round(totalVolume / 1000)}k</Text>
                <Text style={styles.summaryLabel}>Volume (kg)</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryValue}>{Math.round(totalDuration / 60)}</Text>
                <Text style={styles.summaryLabel}>Minutes</Text>
              </View>
            </View>

            {/* Recent sessions */}
            {recentWorkouts.map((w: SavedWorkoutSession) => (
              <View key={w.id} style={styles.workoutRow}>
                <View style={styles.workoutIconWrap}>
                  <MaterialCommunityIcons name="dumbbell" size={16} color={colors.primary} />
                </View>
                <View style={styles.workoutInfo}>
                  <Text style={styles.workoutName} numberOfLines={1}>{w.name}</Text>
                  <Text style={styles.workoutMeta}>
                    {w.exercises.length} exercises • {Math.round(w.durationSeconds / 60)} min
                  </Text>
                </View>
                <Text style={styles.workoutDate}>
                  {new Date(w.date).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
                </Text>
              </View>
            ))}
          </>
        )}
      </View>

      {/* ─── Protein History ─── */}
      {proteinHistory.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Protein History (7 Days)</Text>
          <View style={styles.chartRow}>
            {proteinHistory.map((day, i) => {
              const maxP = Math.max(...proteinHistory.map((d) => d.totalGrams), 1);
              const barHeight = Math.max((day.totalGrams / maxP) * 60, 4);
              const dayLabel = new Date(day.date).toLocaleDateString('en', { weekday: 'short' }).charAt(0);
              const isExpanded = expandedProteinDay === day.date;
              return (
                <Pressable key={i} onPress={() => setExpandedProteinDay(isExpanded ? null : day.date)} style={styles.chartBarWrap}>
                  <Text style={styles.chartBarValue}>{day.totalGrams > 0 ? `${day.totalGrams}g` : ''}</Text>
                  <View style={[styles.chartBar, { height: barHeight, backgroundColor: isExpanded ? colors.secondary : colors.primary }]} />
                  <Text style={styles.chartDayLabel}>{dayLabel}</Text>
                </Pressable>
              );
            })}
          </View>

          {/* Expanded day detail */}
          {expandedProteinDay && (() => {
            const dayData = proteinHistory.find((d) => d.date === expandedProteinDay);
            if (!dayData || dayData.meals.length === 0) return (
              <View style={styles.proteinDetail}>
                <Text style={styles.proteinDetailTitle}>
                  {new Date(expandedProteinDay).toLocaleDateString('en', { weekday: 'long', month: 'short', day: 'numeric' })}
                </Text>
                <Text style={styles.emptyText}>No meals logged</Text>
              </View>
            );
            return (
              <View style={styles.proteinDetail}>
                <Text style={styles.proteinDetailTitle}>
                  {new Date(expandedProteinDay).toLocaleDateString('en', { weekday: 'long', month: 'short', day: 'numeric' })} — {dayData.totalGrams}g total
                </Text>
                {dayData.meals.map((meal) => (
                  <View key={meal.id} style={styles.proteinMealRow}>
                    <Text style={styles.proteinMealName} numberOfLines={1}>{meal.meal_name}</Text>
                    <Text style={styles.proteinMealGrams}>{meal.protein_grams}g</Text>
                  </View>
                ))}
              </View>
            );
          })()}
        </View>
      )}

      {/* ─── Goals Overview ─── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Daily Targets</Text>
        <View style={styles.goalsGrid}>
          <GoalChip icon="shoe-print" label="Steps" value={user?.stepGoal?.toLocaleString() || '0'} />
          <GoalChip icon="fire" label="Calories" value={`${user?.calorieGoal || 0} kcal`} />
          <GoalChip icon="food-drumstick" label="Protein" value={`${user?.proteinGoal || 0}g`} />
          <GoalChip icon="power-sleep" label="Sleep" value={`${user?.sleepGoal || 0}h`} />
        </View>
      </View>

      {/* ─── Edit Button ─── */}
      <Pressable
        style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.8 }]}
        onPress={() => navigation.navigate('EditProfile')}
      >
        <MaterialCommunityIcons name="pencil-outline" size={18} color={colors.primary} />
        <Text style={styles.editBtnText}>Edit Your Info</Text>
      </Pressable>
    </ScreenContainer>
  );
}

// ─── GoalChip ─────────────────────────────────────────────────────────────────

function GoalChip({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={styles.goalChip}>
      <MaterialCommunityIcons name={icon} size={16} color={colors.primary} />
      <Text style={styles.goalValue}>{value}</Text>
      <Text style={styles.goalLabel}>{label}</Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  profileHeader: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.md,
  },
  avatarRing: {
    width: 98,
    height: 98,
    borderRadius: 49,
    borderWidth: 3,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  profileName: {
    fontSize: 22,
    fontFamily: 'Poppins_700Bold',
    color: colors.text,
    marginTop: spacing.sm,
  },
  profileMeta: {
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    color: colors.mutedText,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    color: colors.text,
    fontSize: 13,
    fontFamily: 'Poppins_700Bold',
  },
  statLabel: {
    color: colors.mutedText,
    fontSize: 10,
    fontFamily: 'Poppins_400Regular',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.border,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: `${colors.primary}40`,
    backgroundColor: `${colors.primary}10`,
  },
  editBtnText: {
    color: colors.primary,
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  section: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
  seeAllText: {
    color: colors.primary,
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  activityRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  activityCard: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  activityValue: {
    color: colors.text,
    fontSize: 16,
    fontFamily: 'Poppins_700Bold',
  },
  activityLabel: {
    color: colors.mutedText,
    fontSize: 10,
    fontFamily: 'Poppins_400Regular',
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 80,
    paddingTop: spacing.sm,
  },
  chartBarWrap: {
    alignItems: 'center',
    gap: 4,
  },
  chartBar: {
    width: 20,
    borderRadius: 6,
  },
  chartDayLabel: {
    color: colors.mutedText,
    fontSize: 10,
    fontFamily: 'Poppins_600SemiBold',
  },
  workoutSummary: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    color: colors.text,
    fontSize: 16,
    fontFamily: 'Poppins_700Bold',
  },
  summaryLabel: {
    color: colors.mutedText,
    fontSize: 10,
    fontFamily: 'Poppins_400Regular',
  },
  workoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  workoutIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: `${colors.primary}15`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  workoutInfo: {
    flex: 1,
  },
  workoutName: {
    color: colors.text,
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  workoutMeta: {
    color: colors.mutedText,
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
  },
  workoutDate: {
    color: colors.mutedText,
    fontSize: 11,
    fontFamily: 'Poppins_500Medium',
  },
  emptyText: {
    color: colors.mutedText,
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
  goalsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  goalChip: {
    width: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  goalValue: {
    color: colors.text,
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
    flex: 1,
  },
  goalLabel: {
    color: colors.mutedText,
    fontSize: 10,
    fontFamily: 'Poppins_400Regular',
  },
  proteinDetail: {
    marginTop: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  proteinDetailTitle: {
    color: colors.text,
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
    marginBottom: spacing.xs,
  },
  proteinMealRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
  },
  proteinMealName: {
    color: colors.text,
    fontSize: 12,
    flex: 1,
  },
  proteinMealGrams: {
    color: colors.primary,
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  chartBarValue: {
    color: colors.mutedText,
    fontSize: 9,
    fontFamily: 'Poppins_600SemiBold',
    marginBottom: 2,
  },
});
