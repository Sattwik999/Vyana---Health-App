import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';

import { ExercisePoseImages, ExerciseThumb } from '../components/ExerciseArt';
import { ScreenContainer } from '../components/ScreenContainer';
import { colors, radius, spacing } from '../constants/theme';
import {
  curatedWorkoutPlans,
  type ExerciseInPlan,
  type WorkoutPlan,
} from '../data/workoutPlans';
import { planCoverImage } from '../data/planCovers';
import type { RootStackParamList } from '../navigation/types';
import { useWorkoutPlanStore } from '../store/useWorkoutPlanStore';
import { useWorkoutStartStore } from '../store/useWorkoutStartStore';
import { fromPlanDay } from '../utils/workoutStart';

type NavProp = NativeStackNavigationProp<RootStackParamList>;
type RoutePropType = RouteProp<RootStackParamList, 'WorkoutPlanDetail'>;

export function WorkoutPlanDetailScreen() {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RoutePropType>();
  const { planId } = route.params;

  const customPlans = useWorkoutPlanStore((s) => s.customPlans);
  const savedPlanIds = useWorkoutPlanStore((s) => s.savedPlanIds);
  const saveCuratedPlan = useWorkoutPlanStore((s) => s.saveCuratedPlan);
  const unsaveCuratedPlan = useWorkoutPlanStore((s) => s.unsaveCuratedPlan);
  const deleteCustomPlan = useWorkoutPlanStore((s) => s.deleteCustomPlan);
  const startWorkout = useWorkoutStartStore((s) => s.start);

  const plan: WorkoutPlan | undefined =
    customPlans.find((p) => p.id === planId) ||
    curatedWorkoutPlans.find((p) => p.id === planId);

  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [expandedExercise, setExpandedExercise] = useState<string | null>(null);

  if (!plan) {
    return (
      <ScreenContainer>
        <View style={styles.errorState}>
          <Text style={styles.errorText}>Plan not found</Text>
          <Pressable onPress={() => navigation.goBack()}>
            <Text style={styles.backLink}>Go Back</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  const isSaved = savedPlanIds.includes(plan.id);
  const currentDay = plan.days[selectedDayIndex];

  const toggleSave = () => {
    if (plan.isCustom) return;
    if (isSaved) {
      unsaveCuratedPlan(plan.id);
    } else {
      saveCuratedPlan(plan.id);
    }
  };

  const handleDelete = () => {
    if (plan.isCustom) {
      deleteCustomPlan(plan.id);
      navigation.goBack();
    }
  };

  const renderExerciseCard = ({ item }: { item: ExerciseInPlan }) => {
    const isExpanded = expandedExercise === item.id;
    return (
      <Pressable
        style={styles.exerciseCard}
        onPress={() => setExpandedExercise(isExpanded ? null : item.id)}
      >
        <View style={styles.exerciseRow}>
          <ExerciseThumb name={item.name} size={56} color={colors.primary} icon="dumbbell" />
          <View style={styles.exerciseInfo}>
            <Text style={styles.exerciseName}>{item.name}</Text>
            <Text style={styles.exerciseMeta}>
              {item.sets} sets × {item.reps} reps • {item.restSeconds}s rest
            </Text>
            <Text style={styles.exerciseTarget}>
              {item.muscleGroup} • {item.equipment}
            </Text>
          </View>
          <MaterialCommunityIcons
            name={isExpanded ? 'chevron-up' : 'chevron-down'}
            size={22}
            color={colors.mutedText}
          />
        </View>

        {isExpanded && (
          <View style={styles.expandedSection}>
            {item.notes && (
              <Text style={styles.exerciseNotes}>{item.notes}</Text>
            )}
            <ExercisePoseImages name={item.name} style={styles.poseImages} />
            <Text style={styles.instructionsTitle}>Instructions:</Text>
            {item.instructions.map((instruction, idx) => (
              <View key={idx} style={styles.instructionRow}>
                <Text style={styles.instructionNumber}>{idx + 1}</Text>
                <Text style={styles.instructionText}>{instruction}</Text>
              </View>
            ))}
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <ScreenContainer scrollable={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
          </Pressable>
          <View style={styles.headerActions}>
            {!plan.isCustom && (
              <Pressable onPress={toggleSave} hitSlop={10}>
                <MaterialCommunityIcons
                  name={isSaved ? 'bookmark' : 'bookmark-outline'}
                  size={24}
                  color={isSaved ? colors.primary : colors.text}
                />
              </Pressable>
            )}
            {plan.isCustom && (
              <Pressable onPress={handleDelete} hitSlop={10}>
                <MaterialCommunityIcons name="delete-outline" size={24} color={colors.danger} />
              </Pressable>
            )}
          </View>
        </View>

        {/* Plan Hero */}
        <View style={styles.heroCard}>
          <Image source={planCoverImage(plan.cover)} style={styles.heroImage} />
          <View style={styles.heroOverlay}>
            <View style={styles.badgeRow}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{plan.difficulty}</Text>
              </View>
              <View style={[styles.badge, styles.categoryBadge]}>
                <Text style={styles.badgeText}>{plan.category}</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>{plan.name}</Text>
          </View>
        </View>

        {/* Plan Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <MaterialCommunityIcons name="calendar-range" size={18} color={colors.primary} />
            <Text style={styles.statValue}>{plan.daysPerWeek}</Text>
            <Text style={styles.statLabel}>Days/Week</Text>
          </View>
          <View style={styles.statItem}>
            <MaterialCommunityIcons name="clock-outline" size={18} color={colors.secondary} />
            <Text style={styles.statValue}>{plan.durationWeeks}</Text>
            <Text style={styles.statLabel}>Weeks</Text>
          </View>
          <View style={styles.statItem}>
            <MaterialCommunityIcons name="lightning-bolt" size={18} color={colors.warning} />
            <Text style={styles.statValue}>{plan.days.length}</Text>
            <Text style={styles.statLabel}>Workouts</Text>
          </View>
        </View>

        {/* Description */}
        <Text style={styles.description}>{plan.description}</Text>
        <Text style={styles.source}>{plan.source}</Text>

        {/* Day Selector */}
        <Text style={styles.sectionTitle}>Workout Days</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayChipRow}>
          {plan.days.map((item, index) => (
            <Pressable
              key={item.id}
              style={[styles.dayChip, selectedDayIndex === index && styles.dayChipActive]}
              onPress={() => setSelectedDayIndex(index)}
            >
              <Text style={[styles.dayChipText, selectedDayIndex === index && styles.dayChipTextActive]}>
                {item.dayName}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Current Day Exercises */}
        {currentDay && (
          <View style={styles.daySection}>
            <Text style={styles.dayFocus}>{currentDay.focus}</Text>
            <View style={styles.exerciseList}>
              {currentDay.exercises.map((item) => (
                <View key={item.id}>{renderExerciseCard({ item })}</View>
              ))}
            </View>
            <Pressable
              style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
              onPress={() => {
                // The Gym picks this up and starts the day, with last time's weights filled in.
                startWorkout(fromPlanDay(plan, currentDay));
                navigation.popTo('HomeTabs', { screen: 'Gym' });
              }}
              accessibilityRole="button"
            >
              <MaterialCommunityIcons name="play" size={20} color={colors.background} />
              <Text style={styles.saveBtnText} numberOfLines={1}>
                Start {currentDay.dayName}
              </Text>
            </Pressable>
          </View>
        )}

        {/* Save/Add to My Routines button */}
        {!plan.isCustom && !isSaved && (
          <Pressable
            style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
            onPress={toggleSave}
          >
            <MaterialCommunityIcons name="bookmark-plus-outline" size={20} color={colors.background} />
            <Text style={styles.saveBtnText}>Add to My Routines</Text>
          </Pressable>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    gap: spacing.md,
    padding: spacing.lg,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  heroCard: {
    height: 160,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  heroOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    padding: spacing.md,
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  categoryBadge: {
    backgroundColor: 'rgba(34,197,94,0.25)',
  },
  badgeText: {
    color: colors.text,
    fontSize: 11,
    fontFamily: 'Poppins_600SemiBold',
  },
  heroTitle: {
    color: colors.text,
    fontSize: 24,
    fontFamily: 'Poppins_700Bold',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statItem: {
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    color: colors.text,
    fontSize: 20,
    fontFamily: 'Poppins_700Bold',
  },
  statLabel: {
    color: colors.mutedText,
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
  },
  description: {
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
    lineHeight: 22,
  },
  source: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
    fontStyle: 'italic',
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontFamily: 'Poppins_600SemiBold',
    marginTop: spacing.sm,
  },
  dayChipRow: {
    gap: spacing.sm,
  },
  dayChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  dayChipActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
  dayChipText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
  },
  dayChipTextActive: {
    color: colors.text,
  },
  daySection: {
    gap: spacing.sm,
  },
  dayFocus: {
    color: colors.mutedText,
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  exerciseList: {
    gap: spacing.sm,
  },
  exerciseCard: {
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  poseImages: {
    marginBottom: spacing.md,
  },
  exerciseInfo: {
    flex: 1,
    gap: 2,
  },
  exerciseName: {
    color: colors.text,
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
  },
  exerciseMeta: {
    color: colors.secondary,
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  exerciseTarget: {
    color: colors.mutedText,
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
  },
  expandedSection: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  exerciseNotes: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
    fontStyle: 'italic',
  },
  instructionsTitle: {
    color: colors.text,
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
    marginBottom: 4,
  },
  instructionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  instructionNumber: {
    color: colors.primary,
    fontSize: 12,
    fontFamily: 'Poppins_700Bold',
    width: 18,
  },
  instructionText: {
    color: colors.text,
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    flex: 1,
    lineHeight: 20,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    marginTop: spacing.md,
  },
  saveBtnText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
  },
  pressed: {
    opacity: 0.84,
  },
  errorState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  errorText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
  },
  backLink: {
    color: colors.secondary,
    fontFamily: 'Poppins_600SemiBold',
  },
});
