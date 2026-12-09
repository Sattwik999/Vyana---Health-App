import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';

import { ScreenContainer } from '../components/ScreenContainer';
import { colors, radius, spacing } from '../constants/theme';
import {
  curatedWorkoutPlans,
  type DifficultyLevel,
  type PlanCategory,
  type WorkoutPlan,
} from '../data/workoutPlans';
import { planCoverImage } from '../data/planCovers';
import type { RootStackParamList } from '../navigation/types';
import { useWorkoutPlanStore } from '../store/useWorkoutPlanStore';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

const categories: (PlanCategory | 'All')[] = [
  'All', 'Strength', 'Hypertrophy', 'Fat Loss', 'Powerlifting', 'Endurance',
];

const difficulties: (DifficultyLevel | 'All')[] = [
  'All', 'Beginner', 'Intermediate', 'Advanced',
];

export function ExploreRoutinesScreen() {
  const navigation = useNavigation<NavProp>();
  const savedPlanIds = useWorkoutPlanStore((s) => s.savedPlanIds);
  const saveCuratedPlan = useWorkoutPlanStore((s) => s.saveCuratedPlan);
  const unsaveCuratedPlan = useWorkoutPlanStore((s) => s.unsaveCuratedPlan);

  const [selectedCategory, setSelectedCategory] = useState<PlanCategory | 'All'>('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyLevel | 'All'>('All');

  const filteredPlans = useMemo(() => {
    return curatedWorkoutPlans.filter((plan) => {
      const catMatch = selectedCategory === 'All' || plan.category === selectedCategory;
      const diffMatch = selectedDifficulty === 'All' || plan.difficulty === selectedDifficulty;
      return catMatch && diffMatch;
    });
  }, [selectedCategory, selectedDifficulty]);

  const toggleSave = (planId: string) => {
    if (savedPlanIds.includes(planId)) {
      unsaveCuratedPlan(planId);
    } else {
      saveCuratedPlan(planId);
    }
  };

  const renderPlanCard = ({ item }: { item: WorkoutPlan }) => {
    const isSaved = savedPlanIds.includes(item.id);
    return (
      <Pressable
        style={styles.planCard}
        onPress={() => navigation.navigate('WorkoutPlanDetail', { planId: item.id })}
      >
        <Image source={planCoverImage(item.cover)} style={styles.planImage} />
        <View style={styles.planOverlay}>
          <View style={styles.topRow}>
            <View style={styles.badgeRow}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{item.difficulty}</Text>
              </View>
              <View style={[styles.badge, styles.categoryBadge]}>
                <Text style={styles.badgeText}>{item.category}</Text>
              </View>
            </View>
            <Pressable
              onPress={() => toggleSave(item.id)}
              hitSlop={10}
              style={styles.saveButton}
            >
              <MaterialCommunityIcons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={24}
                color={isSaved ? colors.primary : colors.text}
              />
            </Pressable>
          </View>
          <View style={styles.planInfo}>
            <Text style={styles.planName}>{item.name}</Text>
            <Text style={styles.planDesc} numberOfLines={2}>
              {item.description}
            </Text>
            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <MaterialCommunityIcons name="calendar-range" size={14} color={colors.mutedText} />
                <Text style={styles.metaText}>{item.daysPerWeek} days/wk</Text>
              </View>
              <View style={styles.metaItem}>
                <MaterialCommunityIcons name="clock-outline" size={14} color={colors.mutedText} />
                <Text style={styles.metaText}>{item.durationWeeks} weeks</Text>
              </View>
              <View style={styles.metaItem}>
                <MaterialCommunityIcons name="lightning-bolt" size={14} color={colors.mutedText} />
                <Text style={styles.metaText}>{item.days.length} workouts</Text>
              </View>
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <ScreenContainer scrollable={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollWrapper}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
          </Pressable>
          <Text variant="titleLarge" style={styles.headerTitle}>
            Explore Routines
          </Text>
          <View style={{ width: 24 }} />
        </View>

        <Text style={styles.sectionLabel}>Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {categories.map((item) => (
            <Pressable
              key={item}
              style={[styles.chip, selectedCategory === item && styles.chipActive]}
              onPress={() => setSelectedCategory(item)}
            >
              <Text style={[styles.chipText, selectedCategory === item && styles.chipTextActive]}>
                {item}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.sectionLabel}>Difficulty</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {difficulties.map((item) => (
            <Pressable
              key={item}
              style={[styles.chip, selectedDifficulty === item && styles.chipActive]}
              onPress={() => setSelectedDifficulty(item)}
            >
              <Text style={[styles.chipText, selectedDifficulty === item && styles.chipTextActive]}>
                {item}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {filteredPlans.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="magnify" size={40} color={colors.mutedText} />
            <Text style={styles.emptyText}>No plans match your filters</Text>
          </View>
        ) : (
          <View style={styles.listContent}>
            {filteredPlans.map((item) => (
              <View key={item.id}>{renderPlanCard({ item })}</View>
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollWrapper: {
    padding: spacing.lg,
    gap: spacing.sm,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
  },
  headerTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  sectionLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  chipRow: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  chipActive: {
    backgroundColor: colors.primary,
  },
  chipText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
  },
  chipTextActive: {
    color: colors.background,
  },
  listContent: {
    gap: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: 40,
  },
  planCard: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    height: 220,
    backgroundColor: colors.card,
  },
  planImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  planOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: spacing.md,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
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
  saveButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planInfo: {
    gap: 4,
  },
  planName: {
    color: colors.text,
    fontSize: 20,
    fontFamily: 'Poppins_700Bold',
  },
  planDesc: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  metaRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: 4,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl,
  },
  emptyText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
  },
});
