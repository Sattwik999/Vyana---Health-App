import { useCallback, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  ViewToken,
} from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { colors, radius, spacing } from '../constants/theme';
import { saveUserProfile } from '../services/offlineDatabase';
import { useUserStore } from '../store/useUserStore';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type OnboardingScreenProps = {
  onComplete: () => void;
};

type SlideKey = 'welcome' | 'nameGender' | 'body' | 'activity' | 'focus' | 'targets';

interface SlideData {
  key: SlideKey;
}

const SLIDES: SlideData[] = [
  { key: 'welcome' },
  { key: 'nameGender' },
  { key: 'body' },
  { key: 'activity' },
  { key: 'focus' },
  { key: 'targets' },
];

const TOTAL_FORM_STEPS = 5; // Steps 1-5 (welcome is step 0)

// Activity level options
const ACTIVITY_LEVELS = [
  { id: 'sedentary', label: 'Sedentary', desc: 'Little to no exercise', icon: 'sofa' },
  { id: 'light', label: 'Lightly Active', desc: '1–3 days/week', icon: 'walk' },
  { id: 'moderate', label: 'Moderate', desc: '3–5 days/week', icon: 'run' },
  { id: 'very_active', label: 'Very Active', desc: '6–7 days/week', icon: 'weight-lifter' },
  { id: 'athlete', label: 'Athlete', desc: 'Twice daily or intense', icon: 'fire' },
] as const;

// Fitness focus options
const FITNESS_GOALS = [
  { id: 'lose_fat', label: 'Lose Fat', desc: 'Cut body fat %', icon: 'trending-down', color: '#EF4444' },
  { id: 'build_muscle', label: 'Build Muscle', desc: 'Gain lean mass', icon: 'arm-flex', color: '#A78BFA' },
  { id: 'stay_healthy', label: 'Stay Healthy', desc: 'Balanced wellness', icon: 'heart-pulse', color: '#22C55E' },
  { id: 'gain_weight', label: 'Gain Weight', desc: 'Increase mass', icon: 'trending-up', color: '#F59E0B' },
  { id: 'endurance', label: 'Endurance', desc: 'Cardio & stamina', icon: 'lightning-bolt', color: '#06B6D4' },
] as const;

export function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Form state
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | ''>('');
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [activityLevel, setActivityLevel] = useState('');
  const [fitnessGoal, setFitnessGoal] = useState('');
  const [stepGoal, setStepGoal] = useState('8000');
  const [calorieGoal, setCalorieGoal] = useState('2200');
  const [proteinGoal, setProteinGoal] = useState('120');
  const [sleepGoal, setSleepGoal] = useState('8');

  const [saving, setSaving] = useState(false);
  const updateGoals = useUserStore((s) => s.updateGoals);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index != null) {
        setCurrentIndex(viewableItems[0].index);
      }
    }
  ).current;

  const viewabilityConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

  const goNext = useCallback(() => {
    Keyboard.dismiss();
    if (currentIndex < SLIDES.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1, animated: true });
    }
  }, [currentIndex]);

  const goBack = useCallback(() => {
    Keyboard.dismiss();
    if (currentIndex > 0) {
      flatListRef.current?.scrollToIndex({ index: currentIndex - 1, animated: true });
    }
  }, [currentIndex]);

  const canProceed = useCallback(() => {
    switch (SLIDES[currentIndex]?.key) {
      case 'welcome':
        return true;
      case 'nameGender':
        return name.trim().length >= 2 && gender !== '';
      case 'body':
        return Number(age) > 0 && Number(height) > 0 && Number(weight) > 0;
      case 'activity':
        return activityLevel !== '';
      case 'focus':
        return fitnessGoal !== '';
      case 'targets':
        return (
          Number(stepGoal) > 0 &&
          Number(calorieGoal) > 0 &&
          Number(proteinGoal) > 0 &&
          Number(sleepGoal) > 0
        );
      default:
        return true;
    }
  }, [currentIndex, name, gender, age, height, weight, activityLevel, fitnessGoal, stepGoal, calorieGoal, proteinGoal, sleepGoal]);

  const handleFinish = async () => {
    if (saving) return;
    setSaving(true);

    try {
      await saveUserProfile({
        name: name.trim(),
        age: Number(age),
        height: Number(height),
        weight: Number(weight),
        gender,
        unitSystem: 'metric',
        activityLevel,
        goal: fitnessGoal,
        imageUri: null,
        stepGoal: Number(stepGoal),
        calorieGoal: Number(calorieGoal),
        proteinGoal: Number(proteinGoal),
        sleepGoal: Number(sleepGoal),
        isProfileComplete: true,
      });

      // Register user in AsyncStorage
      await AsyncStorage.setItem('vyana_user_registered', 'true');
      await AsyncStorage.setItem('vyana_user_name', name.trim());

      // Update Zustand store with goals
      updateGoals({
        stepGoal: Number(stepGoal),
        calorieGoal: Number(calorieGoal),
        proteinGoal: Number(proteinGoal),
        sleepGoal: Number(sleepGoal),
      });

      onComplete();
    } catch (error) {
      console.error('Onboarding save error:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleNext = () => {
    if (currentIndex === SLIDES.length - 1) {
      handleFinish();
    } else {
      goNext();
    }
  };

  // --- Progress bar ---
  const progress = currentIndex / SLIDES.length;

  // --- Slide Renderers ---

  const renderWelcomeSlide = () => (
    <View style={styles.slideContent}>
      {/* Glowing ring logo */}
      <View style={styles.glowRingOuter}>
        <View style={styles.glowRingInner}>
          <Animated.Image
            source={require('../../assets/logofinal.png')}
            resizeMode="cover"
            style={styles.welcomeLogo}
          />
        </View>
      </View>

      <Text style={styles.appName}>Vyana</Text>
      <Text style={styles.tagline}>Your body. Your rules. Your data.</Text>

      <View style={styles.featureList}>
        <FeatureBullet icon="shoe-print" text="Track steps, distance & calories" />
        <FeatureBullet icon="food-apple" text="Log protein & meals daily" />
        <FeatureBullet icon="dumbbell" text="Plan workouts & gym routines" />
        <FeatureBullet icon="robot" text="AI-powered wellness insights" />
      </View>
    </View>
  );

  const renderNameGenderSlide = () => (
    <View style={styles.slideContent}>
      <Text style={styles.slideTitle}>Hey there, fighter 👋</Text>
      <Text style={styles.slideSubtitle}>What should we call you?</Text>

      <View style={styles.inputGroup}>
        <TextInput
          mode="outlined"
          label="Your name"
          value={name}
          onChangeText={setName}
          style={styles.input}
          outlineStyle={styles.inputOutline}
          textColor={colors.text}
          placeholderTextColor={colors.mutedText}
          returnKeyType="done"
        />
      </View>

      <View style={styles.genderRow}>
        <GenderChip
          label="Male"
          icon="gender-male"
          selected={gender === 'male'}
          onPress={() => setGender('male')}
        />
        <GenderChip
          label="Female"
          icon="gender-female"
          selected={gender === 'female'}
          onPress={() => setGender('female')}
        />
        <GenderChip
          label="Other"
          icon="gender-non-binary"
          selected={gender === 'other'}
          onPress={() => setGender('other')}
        />
      </View>
    </View>
  );

  const renderBodySlide = () => (
    <View style={styles.slideContent}>
      <Text style={styles.slideTitle}>The basics</Text>
      <Text style={styles.slideSubtitle}>
        Helps us calculate better targets for you.
      </Text>
      <View style={styles.inputGroup}>
        <TextInput
          mode="outlined"
          label="Age"
          value={age}
          onChangeText={(v) => setAge(v.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          style={styles.input}
          outlineStyle={styles.inputOutline}
          textColor={colors.text}
          right={<TextInput.Affix text="years" textStyle={styles.affixText} />}
        />
        <View style={styles.inputRow}>
          <TextInput
            mode="outlined"
            label="Height"
            value={height}
            onChangeText={(v) => setHeight(v.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
            style={[styles.input, styles.inputHalf]}
            outlineStyle={styles.inputOutline}
            textColor={colors.text}
            right={<TextInput.Affix text="cm" textStyle={styles.affixText} />}
          />
          <TextInput
            mode="outlined"
            label="Weight"
            value={weight}
            onChangeText={(v) => setWeight(v.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
            style={[styles.input, styles.inputHalf]}
            outlineStyle={styles.inputOutline}
            textColor={colors.text}
            right={<TextInput.Affix text="kg" textStyle={styles.affixText} />}
          />
        </View>
      </View>
    </View>
  );

  const renderActivitySlide = () => (
    <ScrollView
      style={styles.scrollSlide}
      contentContainerStyle={styles.slideContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.slideTitle}>How active are you?</Text>
      <Text style={styles.slideSubtitle}>Pick the one that best describes your week.</Text>
      <View style={styles.optionsList}>
        {ACTIVITY_LEVELS.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => setActivityLevel(item.id)}
            style={[
              styles.optionCard,
              activityLevel === item.id && styles.optionCardSelected,
            ]}
          >
            <View style={styles.optionIconWrap}>
              <MaterialCommunityIcons
                name={item.icon as any}
                size={24}
                color={activityLevel === item.id ? colors.primary : colors.mutedText}
              />
            </View>
            <View style={styles.optionTextWrap}>
              <Text style={styles.optionLabel}>{item.label}</Text>
              <Text style={styles.optionDesc}>{item.desc}</Text>
            </View>
            {activityLevel === item.id && (
              <MaterialCommunityIcons name="check-circle" size={22} color={colors.primary} />
            )}
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );

  const renderFocusSlide = () => (
    <ScrollView
      style={styles.scrollSlide}
      contentContainerStyle={styles.slideContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.slideTitle}>What's your focus?</Text>
      <Text style={styles.slideSubtitle}>We'll tailor your experience around this.</Text>
      <View style={styles.optionsList}>
        {FITNESS_GOALS.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => setFitnessGoal(item.id)}
            style={[
              styles.optionCard,
              fitnessGoal === item.id && {
                borderColor: item.color,
                backgroundColor: `${item.color}0D`,
              },
            ]}
          >
            <View style={[styles.optionIconWrap, { backgroundColor: `${item.color}18` }]}>
              <MaterialCommunityIcons
                name={item.icon as any}
                size={24}
                color={item.color}
              />
            </View>
            <View style={styles.optionTextWrap}>
              <Text style={styles.optionLabel}>{item.label}</Text>
              <Text style={styles.optionDesc}>{item.desc}</Text>
            </View>
            {fitnessGoal === item.id && (
              <MaterialCommunityIcons name="check-circle" size={22} color={item.color} />
            )}
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );

  const renderTargetsSlide = () => (
    <ScrollView
      style={styles.scrollSlide}
      contentContainerStyle={styles.slideContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.slideTitle}>Set your daily targets</Text>
      <Text style={styles.slideSubtitle}>
        Sensible defaults — tweak them to match your lifestyle.
      </Text>
      <View style={styles.goalsGrid}>
        <GoalInputCard
          icon="shoe-print"
          label="Steps"
          value={stepGoal}
          onChangeText={(v) => setStepGoal(v.replace(/[^0-9]/g, ''))}
          unit="steps"
          accent="#06B6D4"
        />
        <GoalInputCard
          icon="fire"
          label="Calories"
          value={calorieGoal}
          onChangeText={(v) => setCalorieGoal(v.replace(/[^0-9]/g, ''))}
          unit="kcal"
          accent="#EF4444"
        />
        <GoalInputCard
          icon="food-drumstick"
          label="Protein"
          value={proteinGoal}
          onChangeText={(v) => setProteinGoal(v.replace(/[^0-9]/g, ''))}
          unit="grams"
          accent="#A78BFA"
        />
        <GoalInputCard
          icon="moon-waning-crescent"
          label="Sleep"
          value={sleepGoal}
          onChangeText={(v) => setSleepGoal(v.replace(/[^0-9.]/g, ''))}
          unit="hours"
          accent="#3B82F6"
        />
      </View>
    </ScrollView>
  );

  const renderSlide = ({ item }: { item: SlideData }) => {
    const needsScrollView = item.key === 'activity' || item.key === 'focus' || item.key === 'targets';

    if (needsScrollView) {
      return (
        <View style={[styles.slide, { width: SCREEN_WIDTH }]}>
          {item.key === 'activity' && renderActivitySlide()}
          {item.key === 'focus' && renderFocusSlide()}
          {item.key === 'targets' && renderTargetsSlide()}
        </View>
      );
    }

    return (
      <View style={[styles.slide, { width: SCREEN_WIDTH }]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.slideInner}
          keyboardVerticalOffset={100}
        >
          {item.key === 'welcome' && renderWelcomeSlide()}
          {item.key === 'nameGender' && renderNameGenderSlide()}
          {item.key === 'body' && renderBodySlide()}
        </KeyboardAvoidingView>
      </View>
    );
  };

  const isLast = currentIndex === SLIDES.length - 1;
  const isFirst = currentIndex === 0;
  const buttonLabel = isLast
    ? saving
      ? 'Setting up...'
      : "Let's crush it 💪"
    : 'Continue';
  const stepNumber = currentIndex; // 0 = welcome (no badge), 1-5 = form steps

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar barStyle="light-content" backgroundColor={colors.background} />

      {/* Progress bar */}
      <View style={styles.progressBarContainer}>
        <View style={[styles.progressBarFill, { width: `${progress * 100}%` }]} />
      </View>

      {/* Step badge */}
      {stepNumber > 0 && (
        <View style={styles.stepBadgeContainer}>
          <View style={styles.stepBadge}>
            <Text style={styles.stepBadgeText}>
              {stepNumber} of {TOTAL_FORM_STEPS}
            </Text>
          </View>
        </View>
      )}

      {/* Slides */}
      <FlatList
        ref={flatListRef}
        data={SLIDES}
        renderItem={renderSlide}
        horizontal
        pagingEnabled
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.key}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        style={styles.flatList}
      />

      {/* Bottom controls */}
      <View style={styles.bottomBar}>
        {!isFirst ? (
          <Pressable onPress={goBack} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={20} color={colors.mutedText} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
        ) : (
          <View style={styles.backPlaceholder} />
        )}

        <Pressable
          onPress={handleNext}
          disabled={!canProceed() || saving}
          style={({ pressed }) => [
            styles.nextButton,
            !canProceed() && styles.nextButtonDisabled,
            pressed && styles.nextButtonPressed,
          ]}
        >
          <Text style={styles.nextButtonText}>{buttonLabel}</Text>
          {!isLast && (
            <MaterialCommunityIcons name="arrow-right" size={18} color={colors.background} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

// --- Sub-components ---

function FeatureBullet({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.featureBullet}>
      <View style={styles.featureIconWrap}>
        <MaterialCommunityIcons name={icon as any} size={18} color={colors.primary} />
      </View>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

function GenderChip({
  label,
  icon,
  selected,
  onPress,
}: {
  label: string;
  icon: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.genderChip, selected && styles.genderChipSelected]}
    >
      <MaterialCommunityIcons
        name={icon as any}
        size={20}
        color={selected ? colors.primary : colors.mutedText}
      />
      <Text style={[styles.genderChipText, selected && styles.genderChipTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

function GoalInputCard({
  icon,
  label,
  value,
  onChangeText,
  unit,
  accent,
}: {
  icon: string;
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  unit: string;
  accent: string;
}) {
  return (
    <View style={styles.goalInputCard}>
      <View style={styles.goalInputHeader}>
        <View style={[styles.goalInputIcon, { backgroundColor: `${accent}18` }]}>
          <MaterialCommunityIcons name={icon as any} size={20} color={accent} />
        </View>
        <Text style={styles.goalInputLabel}>{label}</Text>
      </View>
      <TextInput
        mode="outlined"
        value={value}
        onChangeText={onChangeText}
        keyboardType="decimal-pad"
        style={styles.goalInputField}
        outlineStyle={styles.goalInputOutline}
        textColor={colors.text}
        right={<TextInput.Affix text={unit} textStyle={styles.affixText} />}
        dense
      />
    </View>
  );
}

// --- Styles ---

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  // Progress bar
  progressBarContainer: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },

  // Step badge
  stepBadgeContainer: {
    alignItems: 'center',
    marginTop: spacing.md,
  },
  stepBadge: {
    backgroundColor: 'rgba(6,182,212,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  stepBadgeText: {
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
    color: colors.primary,
  },

  // Slides
  flatList: {
    flex: 1,
  },
  slide: {
    flex: 1,
    justifyContent: 'center',
  },
  slideInner: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  scrollSlide: {
    flex: 1,
    paddingHorizontal: spacing.xl,
  },
  slideContent: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingBottom: spacing.xl,
  },

  // Welcome slide
  glowRingOuter: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(6,182,212,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#06B6D4',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
  glowRingInner: {
    width: 125,
    height: 125,
    borderRadius: 62.5,
    borderWidth: 2.5,
    borderColor: 'rgba(6,182,212,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  welcomeLogo: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  appName: {
    fontSize: 36,
    fontFamily: 'Poppins_700Bold',
    color: colors.text,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  tagline: {
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
    color: colors.primary,
    textAlign: 'center',
  },
  featureList: {
    width: '100%',
    gap: spacing.md,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  featureBullet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  featureIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(6,182,212,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
    color: colors.text,
    flex: 1,
  },

  // Shared slide elements
  slideTitle: {
    fontSize: 24,
    fontFamily: 'Poppins_700Bold',
    color: colors.text,
    textAlign: 'center',
  },
  slideSubtitle: {
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
    color: colors.mutedText,
    textAlign: 'center',
    lineHeight: 21,
    paddingHorizontal: spacing.sm,
  },

  // Inputs
  inputGroup: {
    width: '100%',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  inputOutline: {
    borderRadius: radius.lg,
    borderColor: colors.border,
  },
  inputRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  inputHalf: {
    flex: 1,
  },
  affixText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
  },

  // Gender chips
  genderRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  genderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  genderChipSelected: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(6,182,212,0.1)',
  },
  genderChipText: {
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
    color: colors.mutedText,
  },
  genderChipTextSelected: {
    color: colors.primary,
  },

  // Activity / Focus option cards
  optionsList: {
    width: '100%',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  optionCardSelected: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(6,182,212,0.08)',
  },
  optionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTextWrap: {
    flex: 1,
    gap: 2,
  },
  optionLabel: {
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
    color: colors.text,
  },
  optionDesc: {
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
    color: colors.mutedText,
  },

  // Goals/Targets
  goalsGrid: {
    width: '100%',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  goalInputCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  goalInputHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  goalInputIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalInputLabel: {
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
    color: colors.text,
  },
  goalInputField: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    height: 44,
  },
  goalInputOutline: {
    borderRadius: radius.sm,
    borderColor: colors.border,
  },

  // Bottom bar
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  backText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 14,
  },
  backPlaceholder: {
    width: 80,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: radius.xl,
  },
  nextButtonPressed: {
    opacity: 0.85,
  },
  nextButtonDisabled: {
    opacity: 0.4,
  },
  nextButtonText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
  },
});
