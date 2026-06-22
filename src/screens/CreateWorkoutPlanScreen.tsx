import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  View,
  Modal,
} from 'react-native';
import { Text, TextInput } from 'react-native-paper';

import { ScreenContainer } from '../components/ScreenContainer';
import { colors, radius, spacing } from '../constants/theme';
import type {
  DifficultyLevel,
  ExerciseInPlan,
  PlanCategory,
  WorkoutDay,
  WorkoutPlan,
} from '../data/workoutPlans';
import type { RootStackParamList } from '../navigation/types';
import { useWorkoutPlanStore } from '../store/useWorkoutPlanStore';
import {
  exerciseSections,
  workoutCategories,
  type ExerciseTemplate,
  type WorkoutCategory,
} from '../utils/exerciseCatalog';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

const categoryOptions: PlanCategory[] = [
  'Strength', 'Hypertrophy', 'Endurance', 'Fat Loss', 'Powerlifting',
];
const difficultyOptions: DifficultyLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

type Step = 'info' | 'days' | 'exercises';

export function CreateWorkoutPlanScreen() {
  const navigation = useNavigation<NavProp>();
  const addCustomPlan = useWorkoutPlanStore((s) => s.addCustomPlan);

  const [step, setStep] = useState<Step>('info');
  const [planName, setPlanName] = useState('');
  const [planDescription, setPlanDescription] = useState('');
  const [category, setCategory] = useState<PlanCategory>('Hypertrophy');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Intermediate');
  const [durationWeeks, setDurationWeeks] = useState('8');
  const [days, setDays] = useState<WorkoutDay[]>([]);
  const [currentDayName, setCurrentDayName] = useState('');
  const [currentDayFocus, setCurrentDayFocus] = useState('');
  const [editingDayIndex, setEditingDayIndex] = useState<number | null>(null);

  // Exercise picker state
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerCategory, setPickerCategory] = useState<WorkoutCategory | 'All'>('All');

  const filteredSections = exerciseSections
    .map((section) => ({
      ...section,
      data: section.data.filter((exercise) => {
        const catMatch = pickerCategory === 'All' || exercise.category === pickerCategory;
        const queryMatch = !pickerQuery.trim() ||
          exercise.name.toLowerCase().includes(pickerQuery.toLowerCase()) ||
          exercise.focus.toLowerCase().includes(pickerQuery.toLowerCase());
        return catMatch && queryMatch;
      }),
    }))
    .filter((section) => section.data.length > 0);

  const addDay = () => {
    if (!currentDayName.trim()) {
      Alert.alert('Required', 'Please enter a day name');
      return;
    }
    const newDay: WorkoutDay = {
      id: `custom-day-${Date.now()}`,
      dayName: currentDayName.trim(),
      focus: currentDayFocus.trim() || 'General',
      exercises: [],
    };
    setDays((prev) => [...prev, newDay]);
    setCurrentDayName('');
    setCurrentDayFocus('');
  };

  const removeDay = (index: number) => {
    setDays((prev) => prev.filter((_, i) => i !== index));
  };

  const addExerciseToDay = (template: ExerciseTemplate) => {
    if (editingDayIndex === null) return;

    const newExercise: ExerciseInPlan = {
      id: `custom-ex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: template.name,
      sets: 3,
      reps: '10-12',
      restSeconds: 90,
      muscleGroup: template.focus,
      equipment: template.equipment,
      imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=400',
      instructions: [
        `Perform ${template.name} with proper form`,
        'Control the weight throughout the movement',
        'Focus on the mind-muscle connection',
        'Breathe out on exertion, in on return',
      ],
    };

    setDays((prev) =>
      prev.map((day, idx) =>
        idx === editingDayIndex
          ? { ...day, exercises: [...day.exercises, newExercise] }
          : day
      )
    );
    setPickerVisible(false);
    setPickerQuery('');
    setPickerCategory('All');
  };

  const removeExerciseFromDay = (dayIndex: number, exerciseId: string) => {
    setDays((prev) =>
      prev.map((day, idx) =>
        idx === dayIndex
          ? { ...day, exercises: day.exercises.filter((e) => e.id !== exerciseId) }
          : day
      )
    );
  };

  const updateExerciseInDay = (
    dayIndex: number,
    exerciseId: string,
    field: 'sets' | 'reps' | 'restSeconds',
    value: string
  ) => {
    setDays((prev) =>
      prev.map((day, idx) => {
        if (idx !== dayIndex) return day;
        return {
          ...day,
          exercises: day.exercises.map((e) => {
            if (e.id !== exerciseId) return e;
            if (field === 'sets') return { ...e, sets: Number(value) || 1 };
            if (field === 'restSeconds') return { ...e, restSeconds: Number(value) || 60 };
            return { ...e, reps: value };
          }),
        };
      })
    );
  };

  const savePlan = () => {
    if (!planName.trim()) {
      Alert.alert('Required', 'Please enter a plan name');
      return;
    }
    if (days.length === 0) {
      Alert.alert('Required', 'Add at least one workout day');
      return;
    }
    const hasExercises = days.some((d) => d.exercises.length > 0);
    if (!hasExercises) {
      Alert.alert('Required', 'Add at least one exercise to a day');
      return;
    }

    const newPlan: WorkoutPlan = {
      id: `custom-plan-${Date.now()}`,
      name: planName.trim(),
      description: planDescription.trim() || `Custom ${category} workout plan`,
      category,
      difficulty,
      durationWeeks: Number(durationWeeks) || 8,
      daysPerWeek: days.length,
      days,
      imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600',
      source: 'Custom Plan',
      isCustom: true,
      createdAt: new Date().toISOString(),
    };

    addCustomPlan(newPlan);
    navigation.goBack();
  };

  const renderInfoStep = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.stepContent}>
      <Text style={styles.stepTitle}>Plan Details</Text>
      <Text style={styles.stepSubtitle}>Name your plan and set basic parameters</Text>

      <TextInput
        mode="outlined"
        label="Plan Name"
        value={planName}
        onChangeText={setPlanName}
        placeholder="e.g. My Push Pull Legs"
        placeholderTextColor={colors.mutedText}
        style={styles.input}
        outlineStyle={styles.inputOutline}
        textColor={colors.text}
      />

      <TextInput
        mode="outlined"
        label="Description (optional)"
        value={planDescription}
        onChangeText={setPlanDescription}
        placeholder="Brief description of your plan"
        placeholderTextColor={colors.mutedText}
        multiline
        numberOfLines={3}
        style={styles.input}
        outlineStyle={styles.inputOutline}
        textColor={colors.text}
      />

      <Text style={styles.fieldLabel}>Category</Text>
      <View style={styles.optionRow}>
        {categoryOptions.map((opt) => (
          <Pressable
            key={opt}
            style={[styles.optionChip, category === opt && styles.optionChipActive]}
            onPress={() => setCategory(opt)}
          >
            <Text style={[styles.optionText, category === opt && styles.optionTextActive]}>
              {opt}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.fieldLabel}>Difficulty</Text>
      <View style={styles.optionRow}>
        {difficultyOptions.map((opt) => (
          <Pressable
            key={opt}
            style={[styles.optionChip, difficulty === opt && styles.optionChipActive]}
            onPress={() => setDifficulty(opt)}
          >
            <Text style={[styles.optionText, difficulty === opt && styles.optionTextActive]}>
              {opt}
            </Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        mode="outlined"
        label="Duration (weeks)"
        value={durationWeeks}
        onChangeText={(t) => setDurationWeeks(t.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        style={styles.input}
        outlineStyle={styles.inputOutline}
        textColor={colors.text}
      />

      <Pressable
        style={({ pressed }) => [styles.nextButton, pressed && styles.pressed]}
        onPress={() => setStep('days')}
      >
        <Text style={styles.nextButtonText}>Next: Add Workout Days</Text>
        <MaterialCommunityIcons name="arrow-right" size={20} color={colors.background} />
      </Pressable>
    </ScrollView>
  );

  const renderDaysStep = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.stepContent}>
      <Text style={styles.stepTitle}>Workout Days</Text>
      <Text style={styles.stepSubtitle}>Add the days in your split (e.g. Push, Pull, Legs)</Text>

      {days.map((day, index) => (
        <View key={day.id} style={styles.dayCard}>
          <View style={styles.dayCardHeader}>
            <View style={styles.dayCardInfo}>
              <Text style={styles.dayCardName}>{day.dayName}</Text>
              <Text style={styles.dayCardFocus}>{day.focus} • {day.exercises.length} exercises</Text>
            </View>
            <Pressable onPress={() => removeDay(index)} hitSlop={10}>
              <MaterialCommunityIcons name="close-circle-outline" size={22} color={colors.danger} />
            </Pressable>
          </View>
        </View>
      ))}

      <View style={styles.addDaySection}>
        <TextInput
          mode="outlined"
          label="Day Name"
          value={currentDayName}
          onChangeText={setCurrentDayName}
          placeholder="e.g. Day 1 - Push"
          placeholderTextColor={colors.mutedText}
          style={styles.input}
          outlineStyle={styles.inputOutline}
          textColor={colors.text}
        />
        <TextInput
          mode="outlined"
          label="Focus (optional)"
          value={currentDayFocus}
          onChangeText={setCurrentDayFocus}
          placeholder="e.g. Chest, Shoulders, Triceps"
          placeholderTextColor={colors.mutedText}
          style={styles.input}
          outlineStyle={styles.inputOutline}
          textColor={colors.text}
        />
        <Pressable
          style={({ pressed }) => [styles.addDayButton, pressed && styles.pressed]}
          onPress={addDay}
        >
          <MaterialCommunityIcons name="plus" size={20} color={colors.text} />
          <Text style={styles.addDayButtonText}>Add Day</Text>
        </Pressable>
      </View>

      <View style={styles.navButtons}>
        <Pressable
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          onPress={() => setStep('info')}
        >
          <MaterialCommunityIcons name="arrow-left" size={20} color={colors.text} />
          <Text style={styles.backButtonText}>Back</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [
            styles.nextButton,
            days.length === 0 && styles.disabledButton,
            pressed && styles.pressed,
          ]}
          onPress={() => days.length > 0 && setStep('exercises')}
        >
          <Text style={styles.nextButtonText}>Next: Add Exercises</Text>
          <MaterialCommunityIcons name="arrow-right" size={20} color={colors.background} />
        </Pressable>
      </View>
    </ScrollView>
  );

  const renderExercisesStep = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.stepContent}>
      <Text style={styles.stepTitle}>Add Exercises</Text>
      <Text style={styles.stepSubtitle}>Tap a day to add exercises from the catalog</Text>

      {days.map((day, dayIndex) => (
        <View key={day.id} style={styles.exerciseDayCard}>
          <View style={styles.exerciseDayHeader}>
            <Text style={styles.exerciseDayName}>{day.dayName}</Text>
            <Pressable
              style={styles.addExBtn}
              onPress={() => {
                setEditingDayIndex(dayIndex);
                setPickerVisible(true);
              }}
            >
              <MaterialCommunityIcons name="plus" size={16} color={colors.primary} />
              <Text style={styles.addExBtnText}>Add</Text>
            </Pressable>
          </View>

          {day.exercises.length === 0 ? (
            <Text style={styles.noExercisesText}>No exercises yet - tap Add</Text>
          ) : (
            day.exercises.map((exercise) => (
              <View key={exercise.id} style={styles.miniExerciseRow}>
                <View style={styles.miniExerciseInfo}>
                  <Text style={styles.miniExerciseName}>{exercise.name}</Text>
                  <View style={styles.miniExerciseMeta}>
                    <TextInput
                      mode="flat"
                      value={exercise.sets.toString()}
                      onChangeText={(v) => updateExerciseInDay(dayIndex, exercise.id, 'sets', v)}
                      keyboardType="number-pad"
                      style={styles.miniInput}
                      textColor={colors.text}
                      underlineColor="transparent"
                      activeUnderlineColor={colors.primary}
                    />
                    <Text style={styles.miniLabel}>sets ×</Text>
                    <TextInput
                      mode="flat"
                      value={exercise.reps}
                      onChangeText={(v) => updateExerciseInDay(dayIndex, exercise.id, 'reps', v)}
                      style={styles.miniInput}
                      textColor={colors.text}
                      underlineColor="transparent"
                      activeUnderlineColor={colors.primary}
                    />
                    <Text style={styles.miniLabel}>reps</Text>
                  </View>
                </View>
                <Pressable onPress={() => removeExerciseFromDay(dayIndex, exercise.id)} hitSlop={8}>
                  <MaterialCommunityIcons name="close" size={18} color={colors.mutedText} />
                </Pressable>
              </View>
            ))
          )}
        </View>
      ))}

      <View style={styles.navButtons}>
        <Pressable
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          onPress={() => setStep('days')}
        >
          <MaterialCommunityIcons name="arrow-left" size={20} color={colors.text} />
          <Text style={styles.backButtonText}>Back</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.saveButton, pressed && styles.pressed]}
          onPress={savePlan}
        >
          <MaterialCommunityIcons name="check" size={20} color={colors.background} />
          <Text style={styles.saveButtonText}>Save Plan</Text>
        </Pressable>
      </View>
    </ScrollView>
  );

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
        </Pressable>
        <Text variant="titleLarge" style={styles.headerTitle}>
          Create Plan
        </Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Step indicator */}
      <View style={styles.stepIndicator}>
        {(['info', 'days', 'exercises'] as Step[]).map((s, idx) => (
          <View key={s} style={styles.stepDotRow}>
            <View style={[styles.stepDot, step === s && styles.stepDotActive]} />
            {idx < 2 && <View style={styles.stepLine} />}
          </View>
        ))}
      </View>

      {step === 'info' && renderInfoStep()}
      {step === 'days' && renderDaysStep()}
      {step === 'exercises' && renderExercisesStep()}

      {/* Exercise Picker Modal */}
      <Modal visible={pickerVisible} animationType="slide" onRequestClose={() => setPickerVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Pressable onPress={() => setPickerVisible(false)} hitSlop={10}>
                <Text style={styles.modalAction}>Cancel</Text>
              </Pressable>
              <Text style={styles.modalTitle}>Add Exercise</Text>
              <View style={{ width: 48 }} />
            </View>

            <TextInput
              mode="outlined"
              value={pickerQuery}
              onChangeText={setPickerQuery}
              placeholder="Search exercises..."
              placeholderTextColor={colors.mutedText}
              left={<TextInput.Icon icon="magnify" />}
              style={styles.searchInput}
              outlineStyle={styles.searchOutline}
              textColor={colors.text}
            />

            <FlatList
              horizontal
              data={['All' as const, ...workoutCategories]}
              keyExtractor={(item) => item}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
              renderItem={({ item }) => (
                <Pressable
                  style={[styles.filterChip, pickerCategory === item && styles.filterChipActive]}
                  onPress={() => setPickerCategory(item)}
                >
                  <Text style={[styles.filterChipText, pickerCategory === item && styles.filterChipTextActive]}>
                    {item}
                  </Text>
                </Pressable>
              )}
            />

            <SectionList
              sections={filteredSections}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.pickerList}
              keyboardShouldPersistTaps="handled"
              renderSectionHeader={({ section }) => (
                <Text style={styles.sectionHeader}>{section.title}</Text>
              )}
              renderItem={({ item }) => (
                <Pressable
                  style={({ pressed }) => [styles.pickerRow, pressed && { opacity: 0.7 }]}
                  onPress={() => addExerciseToDay(item)}
                >
                  <View style={styles.pickerInfo}>
                    <Text style={styles.pickerName}>{item.name}</Text>
                    <Text style={styles.pickerMeta}>{item.focus} • {item.equipment}</Text>
                  </View>
                  <MaterialCommunityIcons name="plus-circle-outline" size={24} color={colors.primary} />
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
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
  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
  },
  stepDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  stepDotActive: {
    backgroundColor: colors.primary,
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  stepLine: {
    width: 40,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginHorizontal: 4,
  },
  stepContent: {
    gap: spacing.md,
    paddingBottom: 40,
  },
  stepTitle: {
    color: colors.text,
    fontSize: 20,
    fontFamily: 'Poppins_700Bold',
  },
  stepSubtitle: {
    color: colors.mutedText,
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    marginTop: -8,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  inputOutline: {
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  fieldLabel: {
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
    marginTop: spacing.sm,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  optionChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  optionText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
  },
  optionTextActive: {
    color: colors.background,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    marginTop: spacing.md,
  },
  nextButtonText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
  },
  disabledButton: {
    opacity: 0.4,
  },
  dayCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  dayCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayCardInfo: {
    gap: 2,
  },
  dayCardName: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  dayCardFocus: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  addDaySection: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  addDayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  addDayButtonText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  navButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  backButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  backButtonText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  saveButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  saveButtonText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
  },
  exerciseDayCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  exerciseDayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  exerciseDayName: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  addExBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(34,197,94,0.1)',
  },
  addExBtnText: {
    color: colors.primary,
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  noExercisesText: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    paddingVertical: spacing.sm,
  },
  miniExerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  miniExerciseInfo: {
    flex: 1,
    gap: 2,
  },
  miniExerciseName: {
    color: colors.text,
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  miniExerciseMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniInput: {
    width: 36,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 6,
    textAlign: 'center',
    fontSize: 12,
  },
  miniLabel: {
    color: colors.mutedText,
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
  },
  pressed: {
    opacity: 0.84,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: '#0A0A0B',
  },
  modalSheet: {
    flex: 1,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalAction: {
    color: colors.secondary,
    fontFamily: 'Poppins_600SemiBold',
  },
  modalTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 18,
  },
  searchInput: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  searchOutline: {
    borderWidth: 0,
    borderRadius: radius.lg,
  },
  chipRow: {
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  filterChipActive: {
    backgroundColor: colors.primary,
  },
  filterChipText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
  },
  filterChipTextActive: {
    color: colors.background,
  },
  pickerList: {
    gap: spacing.xs,
    paddingBottom: spacing.xl,
  },
  sectionHeader: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    paddingTop: spacing.sm,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  pickerInfo: {
    flex: 1,
    gap: 2,
  },
  pickerName: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  pickerMeta: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
});
