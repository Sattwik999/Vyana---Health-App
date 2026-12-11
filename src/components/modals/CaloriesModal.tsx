import { useEffect, useState } from 'react';
import { Modal, Pressable, View, StyleSheet, ImageBackground, TextInput } from 'react-native';
import { GestureHandlerRootView, ScrollView } from 'react-native-gesture-handler';
import { Text, Button } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ProgressRing } from '../ProgressRing';
import { colors, radius, spacing } from '../../constants/theme';
import { CalorieFoodLog } from './CalorieFoodLog';
import type { MealLogEntry } from '../../services/offlineDatabase';

const calorieImg = require('../../../assets/calorie.png');

type CaloriesModalProps = {
  visible: boolean;
  onClose: () => void;
  totalCalories: number | null;
  calorieGoal: number;
  source: string;
  meals: MealLogEntry[];
  date: string;
  onMealSaved: () => Promise<void>;
  onLogFood?: () => void;
  /** Today's gym workouts, with an estimate of what each burned. */
  workouts?: { name: string; minutes: number; kcal: number }[];
  onSaveGoal: (goal: number) => void;
};

export function CaloriesModal({
  visible,
  onClose,
  totalCalories,
  calorieGoal,
  source, meals, date, onMealSaved, onLogFood,
  workouts = [],
  onSaveGoal,
}: CaloriesModalProps) {
  const [goalInput, setGoalInput] = useState(calorieGoal.toString());
  useEffect(() => {
    if (visible) setGoalInput(calorieGoal.toString());
  }, [visible, calorieGoal]);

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

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>Calories</Text>
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close calories" style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            <View style={styles.mainRow}>
              {totalCalories !== null && calorieGoal > 0 &&
                <ProgressRing current={totalCalories} goal={calorieGoal} size={90} strokeWidth={8} accent={colors.secondary} label="burn goal" />}
              <View style={styles.statsCol}>
                <Text style={styles.statText}>Calories burned</Text>
                <Text style={styles.title}>{totalCalories === null ? 'No data today' : `${totalCalories.toLocaleString()} kcal`}</Text>
                {totalCalories !== null && <Text style={styles.breakdownLabel}>{source} · activity and rest</Text>}
              </View>
            </View>
            {visible && <CalorieFoodLog key={date} date={date} meals={meals} onSaved={onMealSaved} onChat={onLogFood} />}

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
                  Estimated from workout duration and body weight. Health Connect may already include these workouts.
                </Text>
              </View>
            ) : null}

            {/* Inline Goal Setter */}
            <View style={styles.goalRow}>
              <Text style={styles.goalLabel}>Daily burn goal (kcal)</Text>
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
