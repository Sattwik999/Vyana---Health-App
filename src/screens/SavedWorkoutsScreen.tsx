import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { ScreenContainer } from '../components/ScreenContainer';
import { colors, radius, spacing } from '../constants/theme';
import type { RootStackParamList } from '../navigation/types';
import {
  useSavedWorkoutStore,
  type SavedWorkoutSession,
} from '../store/useSavedWorkoutStore';
import { useWorkoutStartStore } from '../store/useWorkoutStartStore';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { fromSession } from '../utils/workoutStart';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export function SavedWorkoutsScreen() {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteProp<RootStackParamList, 'SavedWorkouts'>>();
  // The same screen lists every finished workout (from Profile) or the saved ones (from the Gym).
  const history = route.params?.mode === 'history';
  const saved = useSavedWorkoutStore((s) => s.savedWorkouts);
  const deleteSaved = useSavedWorkoutStore((s) => s.deleteSavedWorkout);
  const sessions = useWorkoutStore((s) => s.sessions);
  const deleteSession = useWorkoutStore((s) => s.deleteSession);
  const savedWorkouts = history ? sessions : saved;
  const startWorkout = useWorkoutStartStore((s) => s.start);

  /** Opens the Gym with this workout's exercises and sets, ready to do again. */
  const startAgain = (workout: SavedWorkoutSession) => {
    startWorkout(fromSession(workout));
    navigation.popTo('HomeTabs', { screen: 'Gym' });
  };
  const deleteSavedWorkout = history ? deleteSession : deleteSaved;

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    if (mins < 60) return `${mins}min`;
    const hrs = Math.floor(mins / 60);
    const remainMins = mins % 60;
    return `${hrs}h ${remainMins}m`;
  };

  const handleDelete = (workout: SavedWorkoutSession) => {
    Alert.alert(
      'Delete Workout',
      history ? `Remove "${workout.name}" from your workout history?` : `Remove "${workout.name}" from saved workouts?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteSavedWorkout(workout.id),
        },
      ],
    );
  };

  return (
    <ScreenContainer scrollable={false}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
          </Pressable>
          <Text variant="titleLarge" style={styles.headerTitle}>
            {history ? 'Workout History' : 'Saved Workouts'}
          </Text>
          <View style={{ width: 24 }} />
        </View>

        {savedWorkouts.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <MaterialCommunityIcons name="bookmark-outline" size={48} color={colors.mutedText} />
            </View>
            <Text variant="titleMedium" style={styles.emptyTitle}>
              {history ? 'No finished workouts yet' : 'No saved workouts yet'}
            </Text>
            <Text variant="bodyMedium" style={styles.emptySubtitle}>
              {history
                ? 'Workouts you finish in the Gym show up here'
                : 'Finish a workout and tap Save to keep it here for future reference'}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {savedWorkouts.map((workout) => (
              <View key={workout.id} style={styles.workoutCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardTitleRow}>
                    <View style={styles.cardIcon}>
                      <MaterialCommunityIcons name={history ? 'dumbbell' : 'bookmark-check'} size={18} color={colors.primary} />
                    </View>
                    <View style={styles.cardTitleInfo}>
                      <Text style={styles.cardName}>{workout.name}</Text>
                      <Text style={styles.cardDate}>{workout.date}</Text>
                    </View>
                  </View>
                  <Pressable onPress={() => handleDelete(workout)} hitSlop={10}>
                    <MaterialCommunityIcons name="delete-outline" size={20} color={colors.mutedText} />
                  </Pressable>
                </View>

                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <MaterialCommunityIcons name="dumbbell" size={14} color={colors.secondary} />
                    <Text style={styles.statText}>{workout.exercises.length} exercises</Text>
                  </View>
                  <View style={styles.statItem}>
                    <MaterialCommunityIcons name="clock-outline" size={14} color={colors.secondary} />
                    <Text style={styles.statText}>{formatDuration(workout.durationSeconds)}</Text>
                  </View>
                  <View style={styles.statItem}>
                    <MaterialCommunityIcons name="weight" size={14} color={colors.secondary} />
                    <Text style={styles.statText}>{workout.totalVolume}kg</Text>
                  </View>
                </View>

                <View style={styles.exerciseList}>
                  {workout.exercises.map((ex, idx) => (
                    <View key={idx} style={styles.exerciseRow}>
                      <Text style={styles.exerciseName}>{ex.name}</Text>
                      <Text style={styles.exerciseDetail}>
                        {ex.sets}x{ex.reps} @ {ex.weight}kg
                      </Text>
                    </View>
                  ))}
                </View>

                <Pressable
                  style={({ pressed }) => [styles.startAgain, pressed && { opacity: 0.8 }]}
                  onPress={() => startAgain(workout)}
                  accessibilityRole="button"
                  accessibilityLabel={`Start ${workout.name} again`}
                >
                  <MaterialCommunityIcons name="replay" size={18} color={colors.primary} />
                  <Text style={styles.startAgainText}>Start again</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingTop: 80,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  emptySubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    maxWidth: 260,
  },
  list: {
    gap: spacing.md,
  },
  workoutCard: {
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(34,197,94,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleInfo: {
    gap: 2,
  },
  cardName: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
  },
  cardDate: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  startAgain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(6,182,212,0.35)',
    backgroundColor: 'rgba(6,182,212,0.06)',
  },
  startAgainText: {
    color: colors.primary,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  exerciseList: {
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    paddingTop: spacing.sm,
  },
  exerciseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  exerciseName: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
    flex: 1,
  },
  exerciseDetail: {
    color: colors.mutedText,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
  },
});
