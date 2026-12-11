import { useState } from 'react';
import { Modal, Pressable, View, StyleSheet, ImageBackground, TextInput } from 'react-native';
import { GestureHandlerRootView, ScrollView } from 'react-native-gesture-handler';
import { Text, Button } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ProgressRing } from '../ProgressRing';
import { colors, radius, spacing } from '../../constants/theme';
import { calculateCalorieBreakdown } from '../../utils/metrics';

const calorieImg = require('../../../assets/calorie.png');

type CaloriesModalProps = {
  visible: boolean;
  onClose: () => void;
  totalCalories: number;
  calorieGoal: number;
  caloriesFromSteps: number;
  /** Today's gym workouts, with an estimate of what each burned. */
  workouts?: { name: string; minutes: number; kcal: number }[];
  onSaveGoal: (goal: number) => void;
};

export function CaloriesModal({
  visible,
  onClose,
  totalCalories,
  calorieGoal,
  caloriesFromSteps,
  workouts = [],
  onSaveGoal,
}: CaloriesModalProps) {
  const [goalInput, setGoalInput] = useState(calorieGoal.toString());
  const { active, resting } = calculateCalorieBreakdown(totalCalories, caloriesFromSteps);

  const handleSaveGoal = () => {
    const val = parseInt(goalInput, 10);
    if (!isNaN(val) && val > 0) onSaveGoal(val);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.container} onPress={(e) => e.stopPropagation()}>
          <ImageBackground source={calorieImg} style={styles.bgImage} imageStyle={styles.bgImageStyle} resizeMode="cover">
            <LinearGradient colors={['rgba(0,0,0,0.4)', 'rgba(12,16,22,0.8)', colors.background]} locations={[0, 0.35, 0.65]} style={styles.bgVignette} />
          </ImageBackground>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>Calories</Text>
              <Pressable onPress={onClose} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            {/* Ring + Breakdown */}
            <View style={styles.mainRow}>
              <ProgressRing current={totalCalories} goal={calorieGoal} size={100} strokeWidth={10} accent={colors.secondary} label={`${totalCalories} kcal`} />
              <View style={styles.statsCol}>
                <View style={styles.statRow}>
                  <MaterialCommunityIcons name="lightning-bolt" size={14} color={colors.secondary} />
                  <Text style={styles.statText}>Active: {active} kcal</Text>
                </View>
                <View style={styles.statRow}>
                  <MaterialCommunityIcons name="sleep" size={14} color={colors.mutedText} />
                  <Text style={styles.statText}>Resting: {resting} kcal</Text>
                </View>
                <View style={styles.statRow}>
                  <MaterialCommunityIcons name="target" size={14} color={colors.primary} />
                  <Text style={styles.statText}>Goal: {calorieGoal} kcal</Text>
                </View>
              </View>
            </View>

            {/* Calorie Breakdown Card */}
            <View style={styles.breakdownCard}>
              <Text style={styles.breakdownTitle}>Breakdown</Text>
              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownLabel}>Active (from steps)</Text>
                <Text style={[styles.breakdownValue, { color: colors.secondary }]}>{active} kcal</Text>
              </View>
              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownLabel}>Resting (BMR)</Text>
                <Text style={[styles.breakdownValue, { color: colors.mutedText }]}>{resting} kcal</Text>
              </View>
              <View style={[styles.breakdownRow, { borderBottomWidth: 0 }]}>
                <Text style={styles.breakdownLabel}>Total</Text>
                <Text style={[styles.breakdownValue, { color: colors.text }]}>{totalCalories} kcal</Text>
              </View>
            </View>

            {workouts.length > 0 ? (
              <View style={styles.breakdownCard}>
                <Text style={styles.breakdownTitle}>Workouts today</Text>
                {workouts.map((workout, index) => (
                  <View key={`${workout.name}-${index}`} style={[styles.breakdownRow, index === workouts.length - 1 && { borderBottomWidth: 0 }]}>
                    <Text style={[styles.breakdownLabel, { flex: 1 }]} numberOfLines={1}>
                      {workout.name} · {workout.minutes} min
                    </Text>
                    <Text style={[styles.breakdownValue, { color: colors.primary }]}>≈ {workout.kcal} kcal</Text>
                  </View>
                ))}
                <Text style={styles.workoutNote}>
                  Estimated from workout time and your weight. The total above comes from Health Connect.
                </Text>
              </View>
            ) : null}

            {/* Inline Goal Setter */}
            <View style={styles.goalRow}>
              <Text style={styles.goalLabel}>Daily Goal</Text>
              <TextInput
                style={styles.goalInput}
                value={goalInput}
                onChangeText={setGoalInput}
                keyboardType="number-pad"
                placeholderTextColor={colors.mutedText}
              />
              <Button mode="contained" onPress={handleSaveGoal} compact style={styles.goalBtn} labelStyle={styles.goalBtnLabel}>
                Set
              </Button>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  container: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  scrollContent: { gap: spacing.md, paddingBottom: spacing.md },
  bgImage: { position: 'absolute', top: -30, left: -30, right: -30, height: 220 },
  bgImageStyle: { opacity: 0.4, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  bgVignette: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  closeBtn: { padding: spacing.xs },
  mainRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
  statsCol: { flex: 1, gap: spacing.sm },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  statText: { color: colors.text, fontSize: 13, fontFamily: 'Poppins_600SemiBold' },
  breakdownCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  breakdownTitle: { fontSize: 13, fontWeight: '600', color: colors.mutedText, marginBottom: spacing.sm },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  breakdownLabel: { fontSize: 13, color: colors.text },
  breakdownValue: { fontSize: 13, fontWeight: '600' },
  workoutNote: { fontSize: 11, color: colors.mutedText, marginTop: spacing.xs },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  goalLabel: { color: colors.mutedText, fontSize: 12, fontFamily: 'Poppins_500Medium' },
  goalInput: {
    flex: 1,
    backgroundColor: colors.cardElevated,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    color: colors.text,
    fontSize: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  goalBtn: { backgroundColor: colors.secondary, borderRadius: radius.sm },
  goalBtnLabel: { fontSize: 12 },
});
