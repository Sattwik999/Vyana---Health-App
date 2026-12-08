import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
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

import { ScreenContainer } from '../components/ScreenContainer';
import { colors, radius, spacing } from '../constants/theme';
import { planCoverImage } from '../data/planCovers';
import type { WorkoutPlan } from '../data/workoutPlans';
import type { RootStackParamList } from '../navigation/types';
import { useWorkoutPlanStore } from '../store/useWorkoutPlanStore';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export function WorkoutPlansScreen() {
  const navigation = useNavigation<NavProp>();
  const customPlans = useWorkoutPlanStore((s) => s.customPlans);
  const savedPlanIds = useWorkoutPlanStore((s) => s.savedPlanIds);
  const getMyRoutines = useWorkoutPlanStore((s) => s.getMyRoutines);

  const myRoutines = getMyRoutines();

  const renderPlanCard = ({ item }: { item: WorkoutPlan }) => (
    <Pressable
      style={styles.planCard}
      onPress={() => navigation.navigate('WorkoutPlanDetail', { planId: item.id })}
    >
      <Image source={planCoverImage(item.cover)} style={styles.planImage} />
      <View style={styles.planOverlay}>
        <View style={styles.planBadgeRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{item.difficulty}</Text>
          </View>
          <View style={[styles.badge, styles.categoryBadge]}>
            <Text style={styles.badgeText}>{item.category}</Text>
          </View>
        </View>
        <View style={styles.planInfo}>
          <Text style={styles.planName}>{item.name}</Text>
          <Text style={styles.planMeta}>
            {item.daysPerWeek} days/week • {item.durationWeeks} weeks
          </Text>
        </View>
      </View>
      {item.isCustom && (
        <View style={styles.customTag}>
          <MaterialCommunityIcons name="pencil" size={12} color={colors.primary} />
          <Text style={styles.customTagText}>Custom</Text>
        </View>
      )}
    </Pressable>
  );

  return (
    <ScreenContainer scrollable={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollWrapper}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
          </Pressable>
          <Text variant="titleLarge" style={styles.headerTitle}>
            My Routines
          </Text>
          <View style={{ width: 24 }} />
        </View>

        {myRoutines.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <MaterialCommunityIcons name="clipboard-text-outline" size={48} color={colors.mutedText} />
            </View>
            <Text variant="titleMedium" style={styles.emptyTitle}>
              No workout plans yet
            </Text>
            <Text variant="bodyMedium" style={styles.emptySubtitle}>
              Create a custom plan or save one from Explore Routines
            </Text>
          </View>
        ) : (
          <View style={styles.listContent}>
            {myRoutines.map((item) => (
              <View key={item.id}>{renderPlanCard({ item })}</View>
            ))}
          </View>
        )}

        <View style={styles.bottomActions}>
          <Pressable
            style={({ pressed }) => [styles.createButton, pressed && styles.pressed]}
            onPress={() => navigation.navigate('CreateWorkoutPlan')}
          >
            <MaterialCommunityIcons name="plus" size={22} color={colors.background} />
            <Text style={styles.createButtonText}>Create New Plan</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.exploreButton, pressed && styles.pressed]}
            onPress={() => navigation.navigate('ExploreRoutines')}
          >
            <MaterialCommunityIcons name="magnify" size={22} color={colors.text} />
            <Text style={styles.exploreButtonText}>Explore Routines</Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollWrapper: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.md,
  },
  headerTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  listContent: {
    gap: spacing.md,
    paddingBottom: 140,
  },
  planCard: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    height: 180,
    backgroundColor: colors.card,
  },
  planImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  planOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    padding: spacing.md,
    justifyContent: 'space-between',
  },
  planBadgeRow: {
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
  planInfo: {
    gap: 2,
  },
  planName: {
    color: colors.text,
    fontSize: 20,
    fontFamily: 'Poppins_700Bold',
  },
  planMeta: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
  },
  customTag: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(34,197,94,0.15)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  customTagText: {
    color: colors.primary,
    fontSize: 11,
    fontFamily: 'Poppins_600SemiBold',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingBottom: 100,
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
  bottomActions: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  createButtonText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
  },
  exploreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  exploreButtonText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
  },
  pressed: {
    opacity: 0.84,
  },
});
