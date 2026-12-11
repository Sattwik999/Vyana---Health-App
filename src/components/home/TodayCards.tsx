import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { colors, radius, spacing } from '../../constants/theme';
import type { RoutineTask } from '../../types/models';
import type { MealSlot, TodayTasks } from '../../utils/today';

/** The Home screen's "today" cards: the next task, today's workout, and food. */

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

function CardHeader({ icon, title, right }: { icon: IconName; title: string; right?: ReactNode }) {
  return (
    <View style={styles.headerRow}>
      <View style={styles.headerLeft}>
        <MaterialCommunityIcons name={icon} size={16} color={colors.primary} />
        <Text style={styles.kicker}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

function ProgressBar({ value, color = colors.primary }: { value: number; color?: string }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`, backgroundColor: color }]} />
    </View>
  );
}

// ─── Up next ──────────────────────────────────────────────────────────────────

export function UpNextCard({ summary, onToggle, onOpen }: { summary: TodayTasks; onToggle: (task: RoutineTask) => void; onOpen: () => void }) {
  const { next, done, total, open } = summary;
  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.pressed]} onPress={onOpen} accessibilityRole="button" accessibilityLabel="Open Routine">
      <CardHeader icon="calendar-check-outline" title="Up next" right={total > 0 ? <Text style={styles.headerMeta}>{done} of {total} done</Text> : null} />
      {next ? (
        <View style={styles.row}>
          <Pressable
            onPress={() => onToggle(next.task)}
            hitSlop={12}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: false }}
            accessibilityLabel={`Mark ${next.task.title} done`}
          >
            <MaterialCommunityIcons name="checkbox-blank-circle-outline" size={26} color={colors.primary} />
          </Pressable>
          <View style={styles.rowText}>
            <Text style={styles.title} numberOfLines={1}>
              {next.task.title}
            </Text>
            {open > 1 ? <Text style={styles.meta}>{open - 1} more to do today</Text> : null}
          </View>
          {next.task.time ? (
            <Text style={[styles.time, next.overdue && styles.overdue]}>{next.overdue ? `Was ${next.task.time}` : next.task.time}</Text>
          ) : null}
        </View>
      ) : total > 0 ? (
        <View style={styles.row}>
          <MaterialCommunityIcons name="check-circle" size={26} color={colors.success} />
          <Text style={[styles.title, styles.rowText]}>All done for today</Text>
        </View>
      ) : (
        <View style={styles.row}>
          <Text style={[styles.meta, styles.rowText]}>Nothing planned for today.</Text>
          <Text style={styles.link}>Add a task</Text>
        </View>
      )}
      {total > 0 ? <ProgressBar value={done / total} color={done === total ? colors.success : colors.primary} /> : null}
    </Pressable>
  );
}

// ─── Workout ──────────────────────────────────────────────────────────────────

export type WorkoutToday =
  | { kind: 'done'; name: string; minutes: number; sets: number; kcal: number }
  | { kind: 'plan'; planName: string; dayName: string; exercises: number }
  | { kind: 'none' };

export function WorkoutTodayCard({
  workout,
  streakWeeks,
  onStart,
  onOpen,
}: {
  workout: WorkoutToday;
  streakWeeks: number;
  onStart: () => void;
  onOpen: () => void;
}) {
  const streak =
    streakWeeks > 1 ? (
      <View style={styles.chip}>
        <MaterialCommunityIcons name="fire" size={13} color="#F97316" />
        <Text style={styles.chipText}>{streakWeeks}-week streak</Text>
      </View>
    ) : null;
  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.pressed]} onPress={onOpen} accessibilityRole="button" accessibilityLabel="Open Gym">
      <CardHeader icon="dumbbell" title="Workout" right={streak} />
      <View style={styles.row}>
        {workout.kind === 'done' ? <MaterialCommunityIcons name="check-circle" size={26} color={colors.success} /> : null}
        <View style={styles.rowText}>
          <Text style={styles.title} numberOfLines={1}>
            {workout.kind === 'done' ? workout.name : workout.kind === 'plan' ? workout.dayName : 'No workout yet today'}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {workout.kind === 'done'
              ? [workout.minutes > 0 ? `${workout.minutes} min` : null, `${workout.sets} sets`, workout.kcal > 0 ? `≈${workout.kcal} kcal` : null].filter(Boolean).join(' · ')
              : workout.kind === 'plan'
                ? `${workout.planName} · ${workout.exercises} exercises`
                : 'Start one, or ask Vyana AI for a plan.'}
          </Text>
        </View>
        {workout.kind !== 'done' ? (
          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            onPress={onStart}
            accessibilityRole="button"
            accessibilityLabel={workout.kind === 'plan' ? `Start ${workout.dayName}` : 'Start a workout'}
          >
            <MaterialCommunityIcons name="play" size={16} color={colors.background} />
            <Text style={styles.buttonText}>Start</Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

// ─── Food ─────────────────────────────────────────────────────────────────────

export function FoodTodayCard({
  slots,
  kcal,
  protein,
  proteinGoal,
  onLog,
  onOpenProtein,
}: {
  slots: MealSlot[];
  kcal: number;
  protein: number;
  proteinGoal: number;
  /** A meal to log, or null for any food. */
  onLog: (meal: MealSlot['type'] | null) => void;
  onOpenProtein: () => void;
}) {
  const proteinText = `${Math.round(protein)}${proteinGoal > 0 ? ` / ${proteinGoal}` : ''} g`;
  return (
    <View style={styles.card}>
      <CardHeader icon="food-apple-outline" title="Food" right={kcal > 0 ? <Text style={styles.headerMeta}>{kcal.toLocaleString()} kcal eaten</Text> : null} />

      <Pressable onPress={onOpenProtein} style={styles.proteinBlock} accessibilityRole="button" accessibilityLabel={`Protein ${proteinText}. Open protein`}>
        <View style={styles.proteinRow}>
          <Text style={styles.proteinLabel}>Protein</Text>
          <Text style={styles.proteinValue}>{proteinText}</Text>
        </View>
        {proteinGoal > 0 ? <ProgressBar value={protein / proteinGoal} color={protein >= proteinGoal ? colors.success : colors.primary} /> : null}
      </Pressable>

      <View style={styles.meals}>
        {slots.map((slot) => (
          <View key={slot.type} style={styles.mealRow}>
            <Text style={styles.mealLabel}>{slot.label}</Text>
            {slot.state === 'logged' ? (
              <>
                <Text style={styles.mealItems} numberOfLines={1}>
                  {slot.items.join(', ')}
                </Text>
                <Text style={styles.mealKcal}>{slot.kcal > 0 ? `${slot.kcal} kcal` : `${slot.protein} g`}</Text>
              </>
            ) : slot.state === 'due' ? (
              <Pressable onPress={() => onLog(slot.type)} hitSlop={8} style={styles.mealAction} accessibilityRole="button" accessibilityLabel={`Log ${slot.label.toLowerCase()}`}>
                <MaterialCommunityIcons name="plus-circle-outline" size={16} color={colors.primary} />
                <Text style={styles.link}>Log {slot.label.toLowerCase()}</Text>
              </Pressable>
            ) : (
              <Text style={styles.mealLater}>Later</Text>
            )}
          </View>
        ))}
      </View>

      <Pressable style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]} onPress={() => onLog(null)} accessibilityRole="button" accessibilityLabel="Log food">
        <MaterialCommunityIcons name="plus" size={18} color={colors.primary} />
        <Text style={styles.outlineButtonText}>Food</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.75,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  kicker: {
    color: colors.primary,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  headerMeta: {
    color: colors.mutedText,
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
    gap: 1,
  },
  title: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 16,
  },
  meta: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  time: {
    color: colors.text,
    fontFamily: 'Poppins_500Medium',
    fontSize: 13,
  },
  overdue: {
    color: colors.warning,
  },
  link: {
    color: colors.primary,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(249,115,22,0.12)',
  },
  chipText: {
    color: '#FDBA74',
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 11,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  buttonText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
  },
  proteinBlock: {
    gap: 6,
  },
  proteinRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  proteinLabel: {
    color: colors.text,
    fontFamily: 'Poppins_500Medium',
    fontSize: 13,
  },
  proteinValue: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
  },
  meals: {
    gap: 2,
  },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 30,
  },
  mealLabel: {
    width: 76,
    color: colors.mutedText,
    fontFamily: 'Poppins_500Medium',
    fontSize: 13,
  },
  mealItems: {
    flex: 1,
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
  },
  mealKcal: {
    color: colors.mutedText,
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
  },
  mealAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  mealLater: {
    color: 'rgba(107,114,128,0.6)',
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
  },
  outlineButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(6,182,212,0.45)',
    backgroundColor: 'rgba(6,182,212,0.08)',
  },
  outlineButtonText: {
    color: colors.primary,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
});
