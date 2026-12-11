import { useState } from 'react';
import { Modal, Pressable, View, TextInput, StyleSheet, ImageBackground } from 'react-native';
import { GestureHandlerRootView, ScrollView } from 'react-native-gesture-handler';
import { Text, Button } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ProgressRing } from '../ProgressRing';
import { colors, radius, spacing } from '../../constants/theme';
import type { DailyProteinSummary, MealLogEntry } from '../../services/offlineDatabase';

const proteinImg = require('../../../assets/protein.png');

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** A YYYY-MM-DD key as a local date (new Date(key) would read it as UTC). */
const localDate = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

type ProteinModalProps = {
  visible: boolean;
  onClose: () => void;
  proteinTotal: number;
  proteinGoal: number;
  todayMeals: MealLogEntry[];
  /** The last 7 days, oldest first, today included. */
  history?: DailyProteinSummary[];
  onAddProtein: (grams: number) => void;
  onAddMeal: (name: string, grams: number) => void;
  onDeleteMeal: (id: number) => void;
  onSaveGoal: (goal: number) => void;
};

export function ProteinModal({
  visible,
  onClose,
  proteinTotal,
  proteinGoal,
  todayMeals,
  history = [],
  onAddProtein,
  onAddMeal,
  onDeleteMeal,
  onSaveGoal,
}: ProteinModalProps) {
  const [proteinInput, setProteinInput] = useState('');
  const [mealName, setMealName] = useState('');
  const [mealGrams, setMealGrams] = useState('');
  const [goalInput, setGoalInput] = useState(proteinGoal.toString());
  const [openDay, setOpenDay] = useState<string | null>(null);
  const historyMax = Math.max(proteinGoal, ...history.map((day) => day.totalGrams), 1);
  const openDayData = history.find((day) => day.date === openDay);

  const handleAddProtein = () => {
    const grams = parseInt(proteinInput.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(grams) && grams > 0) {
      onAddProtein(grams);
      setProteinInput('');
    }
  };

  const handleAddMeal = () => {
    const grams = parseInt(mealGrams.replace(/[^0-9]/g, ''), 10);
    const name = mealName.trim();
    if (name.length > 0 && !isNaN(grams) && grams > 0) {
      onAddMeal(name, grams);
      setMealName('');
      setMealGrams('');
    }
  };

  const handleSaveGoal = () => {
    const val = parseInt(goalInput, 10);
    if (!isNaN(val) && val > 0) onSaveGoal(val);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.container} onPress={(e) => e.stopPropagation()}>
          <ImageBackground source={proteinImg} style={styles.bgImage} imageStyle={styles.bgImageStyle} resizeMode="cover">
            <LinearGradient colors={['rgba(0,0,0,0.4)', 'rgba(12,16,22,0.8)', colors.background]} locations={[0, 0.35, 0.65]} style={styles.bgVignette} />
          </ImageBackground>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>Protein</Text>
              <Pressable onPress={onClose} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            {/* Ring + Info */}
            <View style={styles.mainRow}>
              <ProgressRing current={proteinTotal} goal={proteinGoal} size={100} strokeWidth={10} accent={colors.primary} label={`${proteinTotal}g`} />
              <View style={styles.statsCol}>
                <View style={styles.statRow}>
                  <MaterialCommunityIcons name="target" size={14} color={colors.primary} />
                  <Text style={styles.statText}>Goal: {proteinGoal}g</Text>
                </View>
                <View style={styles.statRow}>
                  <MaterialCommunityIcons name="food-drumstick" size={14} color={colors.secondary} />
                  <Text style={styles.statText}>{todayMeals.length} meals logged</Text>
                </View>
                <View style={styles.statRow}>
                  <MaterialCommunityIcons name="percent" size={14} color={colors.mutedText} />
                  <Text style={styles.statText}>{proteinGoal > 0 ? Math.round((proteinTotal / proteinGoal) * 100) : 0}% complete</Text>
                </View>
              </View>
            </View>

            {/* Quick Add Protein */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Quick Add Protein</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  value={proteinInput}
                  onChangeText={setProteinInput}
                  keyboardType="number-pad"
                  placeholder="Grams"
                  placeholderTextColor={colors.mutedText}
                />
                <Button mode="contained" onPress={handleAddProtein} compact style={styles.actionBtn} labelStyle={styles.btnLabel}>
                  Add
                </Button>
              </View>
            </View>

            {/* Add Meal */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Add Meal</Text>
              <TextInput
                style={[styles.input, { marginBottom: spacing.sm }]}
                value={mealName}
                onChangeText={setMealName}
                placeholder="Meal name"
                placeholderTextColor={colors.mutedText}
              />
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  value={mealGrams}
                  onChangeText={setMealGrams}
                  keyboardType="number-pad"
                  placeholder="Protein grams"
                  placeholderTextColor={colors.mutedText}
                />
                <Button mode="contained" onPress={handleAddMeal} compact style={styles.actionBtn} labelStyle={styles.btnLabel}>
                  Add
                </Button>
              </View>
            </View>

            {/* Today's Meals */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Today's Meals</Text>
              {todayMeals.length === 0 ? (
                <Text style={styles.emptyText}>No meals logged today</Text>
              ) : (
                todayMeals.map((meal) => (
                  <View key={meal.id} style={styles.mealRow}>
                    <Text style={styles.mealName} numberOfLines={1}>{meal.meal_name}</Text>
                    <Text style={styles.mealGrams}>{meal.protein_grams}g</Text>
                    <Pressable
                      onPress={() => onDeleteMeal(meal.id)}
                      style={styles.mealDeleteBtn}
                      hitSlop={6}
                    >
                      <MaterialCommunityIcons name="close-circle-outline" size={16} color={colors.danger} />
                    </Pressable>
                  </View>
                ))
              )}
            </View>

            {/* Last 7 days */}
            {history.length > 0 ? (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Last 7 days</Text>
                <View style={styles.historyRow}>
                  {history.map((day) => {
                    const date = localDate(day.date);
                    const met = proteinGoal > 0 && day.totalGrams >= proteinGoal;
                    const isOpen = openDay === day.date;
                    return (
                      <Pressable
                        key={day.date}
                        style={styles.historyBarWrap}
                        onPress={() => setOpenDay(isOpen ? null : day.date)}
                        accessibilityRole="button"
                        accessibilityLabel={`${WEEKDAYS[date.getDay()]}: ${Math.round(day.totalGrams)} grams of protein`}
                      >
                        <Text style={styles.historyValue}>{day.totalGrams > 0 ? Math.round(day.totalGrams) : ''}</Text>
                        <View
                          style={[
                            styles.historyBar,
                            { height: Math.max(4, (day.totalGrams / historyMax) * 70), backgroundColor: isOpen ? colors.secondary : met ? colors.success : colors.primary },
                          ]}
                        />
                        <Text style={[styles.historyDay, isOpen && { color: colors.text }]}>{WEEKDAYS[date.getDay()].charAt(0)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.historyNote}>
                  {proteinGoal > 0 ? `Green days met your ${proteinGoal} g goal. ` : ''}Tap a day to see its meals.
                </Text>
                {openDayData ? (
                  <View style={styles.historyDetail}>
                    <Text style={styles.historyDetailTitle}>
                      {WEEKDAYS[localDate(openDayData.date).getDay()]} · {Math.round(openDayData.totalGrams * 10) / 10} g
                    </Text>
                    {openDayData.meals.length === 0 ? (
                      <Text style={styles.emptyText}>No meals logged</Text>
                    ) : (
                      openDayData.meals.map((meal) => (
                        <View key={meal.id} style={styles.mealRow}>
                          <Text style={styles.mealName} numberOfLines={1}>
                            {meal.meal_name}
                          </Text>
                          <Text style={styles.mealGrams}>{meal.protein_grams}g</Text>
                        </View>
                      ))
                    )}
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Goal Setter */}
            <View style={styles.goalRow}>
              <Text style={styles.goalLabel}>Daily Goal</Text>
              <TextInput
                style={styles.goalInput}
                value={goalInput}
                onChangeText={setGoalInput}
                keyboardType="number-pad"
                placeholderTextColor={colors.mutedText}
              />
              <Button mode="contained" onPress={handleSaveGoal} compact style={styles.goalBtn} labelStyle={styles.btnLabel}>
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
    maxHeight: '90%',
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
  sectionCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 104,
  },
  historyBarWrap: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  historyBar: { width: 18, borderRadius: 6 },
  historyValue: { fontSize: 10, color: colors.mutedText },
  historyDay: { fontSize: 11, color: colors.mutedText, fontWeight: '600' },
  historyNote: { fontSize: 11, color: colors.mutedText, marginTop: spacing.sm },
  historyDetail: { marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  historyDetailTitle: { fontSize: 13, color: colors.text, fontWeight: '600', marginBottom: 4 },
  sectionTitle: { fontSize: 13, fontWeight: '600', color: colors.mutedText, marginBottom: spacing.sm },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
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
  actionBtn: { backgroundColor: colors.primary, borderRadius: radius.sm },
  emptyText: { color: colors.mutedText, fontSize: 13, textAlign: 'center', paddingVertical: spacing.sm },
  mealRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  mealName: { color: colors.text, fontSize: 13, flex: 1 },
  mealGrams: { color: colors.primary, fontSize: 13, fontWeight: '600', marginRight: spacing.sm },
  mealDeleteBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  goalBtn: { backgroundColor: colors.primary, borderRadius: radius.sm },
  btnLabel: { fontSize: 12 },
});
