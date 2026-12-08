import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  type TextInput,
} from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';

import { AuroraBackground, HeroSparkle } from '../components/onboarding/AuroraBackground';
import { OnboardingProvider, useOnboarding } from '../components/onboarding/OnboardingContext';
import { ChoiceCardGrid, ChoiceChips, FieldLabel, FormField, OptionList, TargetField } from '../components/onboarding/fields';
import {
  FORM_STEPS,
  STEPS,
  buildMemories,
  buildProfileInput,
  isStepValid,
  profileErrors,
  recommendedTargetAnswers,
  targetsBasis,
} from '../components/onboarding/onboardingLogic';
import {
  ACTIVITY_LEVELS,
  BED_QUESTION,
  CUISINE_QUESTION,
  DIET_QUESTION,
  EXPERIENCE_QUESTION,
  GENDERS,
  GOALS,
  WAKE_QUESTION,
  WORKOUT_PLACE_QUESTION,
  labelFor,
  type ActivityId,
  type GenderId,
  type GoalId,
} from '../constants/profileOptions';
import { colors } from '../constants/theme';
import { getHealthConnectStatus, openHealthConnectPlayStore } from '../services/healthConnect';
import { saveUserMemories, saveUserProfile } from '../services/offlineDatabase';
import { requestPermissions as connectHealthConnect } from '../services/stepTracker';
import { useUserStore } from '../store/useUserStore';

type OnboardingScreenProps = {
  onComplete: () => void;
};

export function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  return (
    <OnboardingProvider>
      <OnboardingFlow onComplete={onComplete} />
    </OnboardingProvider>
  );
}

function OnboardingFlow({ onComplete }: OnboardingScreenProps) {
  const insets = useSafeAreaInsets();
  const { answers, update, stepIndex, setStepIndex, restored, clearDraft } = useOnboarding();
  const setFromProfile = useUserStore((s) => s.setFromProfile);
  const scrollRef = useRef<ScrollView>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const step = STEPS[Math.min(stepIndex, STEPS.length - 1)];
  const formIndex = FORM_STEPS.indexOf(step);
  const canContinue = isStepValid(step, answers);

  // Recommend targets on arriving at that step, unless the user already has
  // targets for this exact profile (and may have edited them).
  useEffect(() => {
    if (step !== 'targets') return;
    const basis = targetsBasis(answers);
    if (answers.targets && answers.targetsBasis === basis) return;
    update({ targets: recommendedTargetAnswers(answers), targetsBasis: basis });
    // Only when the step is entered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  function goTo(index: number, dir: 1 | -1) {
    setDirection(dir);
    setStepIndex(index);
    setSaveError(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  // Android back button steps back through onboarding instead of closing the app.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stepIndex > 0 && step !== 'done') {
        goTo(stepIndex - 1, -1);
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  });

  async function saveProfile() {
    setSaving(true);
    setSaveError(null);
    try {
      const profile = buildProfileInput(answers);
      await saveUserProfile(profile);
      await saveUserMemories(buildMemories(answers));
      setFromProfile(profile);
      await clearDraft();
      goTo(stepIndex + 1, 1);
    } catch (error) {
      console.error('Onboarding save error:', error);
      setSaveError('Could not save your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  function handlePrimary() {
    if (step === 'targets') void saveProfile();
    else if (step === 'done') onComplete();
    else goTo(stepIndex + 1, 1);
  }

  if (!restored) {
    return <View style={styles.container} />;
  }

  const primaryLabel =
    step === 'welcome' ? 'Get started' : step === 'targets' ? 'Save my plan' : step === 'done' ? 'Go to dashboard' : 'Continue';
  const hero = step === 'welcome' || step === 'done';

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <AuroraBackground variant={hero ? 'hero' : 'calm'} />

      {formIndex >= 0 ? (
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Pressable
              onPress={() => goTo(stepIndex - 1, -1)}
              style={styles.backButton}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <MaterialCommunityIcons name="chevron-left" size={24} color={colors.text} />
            </Pressable>
            <BrandMark compact />
            <Text style={styles.stepCount}>
              {formIndex + 1} of {FORM_STEPS.length}
            </Text>
          </View>
          <View style={styles.progressRow}>
            {FORM_STEPS.map((key, index) => (
              <View key={key} style={[styles.progressSegment, index <= formIndex && styles.progressSegmentDone]} />
            ))}
          </View>
        </View>
      ) : null}

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={[styles.content, hero && styles.contentHero]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            key={step}
            entering={(direction === 1 ? FadeInRight : FadeInLeft).duration(260)}
            style={hero ? styles.heroStep : undefined}
          >
            {step === 'welcome' && <WelcomeStep />}
            {step === 'goal' && <GoalStep />}
            {step === 'profile' && <ProfileStep onSubmit={() => canContinue && goTo(stepIndex + 1, 1)} />}
            {step === 'activity' && <ActivityStep />}
            {step === 'food' && <FoodStep />}
            {step === 'training' && <TrainingStep />}
            {step === 'rhythm' && <RhythmStep />}
            {step === 'targets' && <TargetsStep />}
            {step === 'done' && <DoneStep />}
          </Animated.View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
          {saveError ? <Text style={styles.saveError}>{saveError}</Text> : null}
          <Pressable
            onPress={handlePrimary}
            disabled={!canContinue || saving}
            style={({ pressed }) => [
              styles.primaryButton,
              (!canContinue || saving) && styles.primaryButtonDisabled,
              pressed && styles.primaryButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canContinue || saving }}
          >
            {saving ? (
              <ActivityIndicator color={BUTTON_TEXT} />
            ) : (
              <Text style={styles.primaryButtonText}>{primaryLabel}</Text>
            )}
          </Pressable>
          {step === 'welcome' ? (
            <Text style={styles.finePrint}>No account needed. Everything is saved on this phone.</Text>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

// ═══ Steps ═══════════════════════════════════════════════════════════════════

function WelcomeStep() {
  return (
    <>
      <BrandMark />
      <View style={styles.heroArt}>
        <HeroSparkle size={240} />
      </View>
      <View>
        <Text style={styles.heroTitle}>Your health,{'\n'}all in one place</Text>
        <Text style={styles.subtitle}>
          Track steps, food, sleep and workouts, with an AI coach that gets to know you.
        </Text>
      </View>
    </>
  );
}

function GoalStep() {
  const { answers, update } = useOnboarding();
  return (
    <>
      <StepHeading
        title="What's your goal?"
        subtitle="Choose your main focus so Vyana can tailor your targets, workouts and tips."
      />
      <ChoiceCardGrid options={GOALS} selected={answers.goal} onSelect={(id) => update({ goal: id as GoalId })} />
    </>
  );
}

function ProfileStep({ onSubmit }: { onSubmit: () => void }) {
  const { answers, update } = useOnboarding();
  const errors = profileErrors(answers);
  const ageRef = useRef<TextInput>(null);
  const heightRef = useRef<TextInput>(null);
  const weightRef = useRef<TextInput>(null);

  return (
    <>
      <StepHeading title="Tell us about you" subtitle="This sets up your profile and works out your daily targets." />
      <View style={styles.form}>
        <FormField
          label="Full name"
          required
          icon="account-outline"
          value={answers.name}
          onChangeText={(name) => update({ name })}
          placeholder="Your name"
          autoCapitalize="words"
          autoComplete="name"
          returnKeyType="next"
          onSubmitEditing={() => ageRef.current?.focus()}
          maxLength={40}
          error={errors.name}
        />

        <View>
          <FieldLabel label="Gender" required />
          <ChoiceChips
            options={GENDERS}
            selected={answers.gender ? [answers.gender] : []}
            onChange={(ids) => update({ gender: (ids[0] as GenderId) ?? null })}
          />
        </View>

        <FormField
          ref={ageRef}
          label="Age"
          required
          icon="cake-variant-outline"
          value={answers.age}
          onChangeText={(age) => update({ age: age.replace(/[^0-9]/g, '') })}
          placeholder="e.g. 24"
          keyboardType="number-pad"
          suffix="years"
          returnKeyType="next"
          onSubmitEditing={() => heightRef.current?.focus()}
          maxLength={3}
          error={errors.age}
        />

        <View style={styles.row}>
          <View style={styles.rowItem}>
            <FormField
              ref={heightRef}
              label="Height"
              required
              icon="human-male-height"
              value={answers.height}
              onChangeText={(height) => update({ height: height.replace(/[^0-9.]/g, '') })}
              placeholder="170"
              keyboardType="decimal-pad"
              suffix="cm"
              returnKeyType="next"
              onSubmitEditing={() => weightRef.current?.focus()}
              maxLength={5}
            />
          </View>
          <View style={styles.rowItem}>
            <FormField
              ref={weightRef}
              label="Weight"
              required
              icon="scale-bathroom"
              value={answers.weight}
              onChangeText={(weight) => update({ weight: weight.replace(/[^0-9.]/g, '') })}
              placeholder="65"
              keyboardType="decimal-pad"
              suffix="kg"
              returnKeyType="done"
              onSubmitEditing={onSubmit}
              maxLength={5}
            />
          </View>
        </View>
        {errors.height || errors.weight ? (
          <Text style={styles.inlineError}>{errors.height ?? errors.weight}</Text>
        ) : null}
      </View>
    </>
  );
}

function ActivityStep() {
  const { answers, update } = useOnboarding();
  return (
    <>
      <StepHeading title="How active are you?" subtitle="Pick what best describes a normal week." />
      <OptionList
        options={ACTIVITY_LEVELS}
        selected={answers.activity}
        onSelect={(id) => update({ activity: id as ActivityId })}
      />
    </>
  );
}

function FoodStep() {
  const { answers, update } = useOnboarding();
  return (
    <>
      <StepHeading title="How do you eat?" subtitle="So meal ideas and protein tips fit your plate." />
      <View style={styles.form}>
        <View>
          <FieldLabel label="Your diet" required />
          <ChoiceChips options={DIET_QUESTION.options} selected={answers.diet} onChange={(diet) => update({ diet })} />
        </View>
        <View>
          <FieldLabel label="Cuisines you love" hint="Pick any" />
          <ChoiceChips
            options={CUISINE_QUESTION.options}
            selected={answers.cuisines}
            multi
            onChange={(cuisines) => update({ cuisines })}
          />
        </View>
      </View>
    </>
  );
}

function TrainingStep() {
  const { answers, update } = useOnboarding();
  return (
    <>
      <StepHeading title="How do you train?" subtitle="So workouts match your level and the space you have." />
      <View style={styles.form}>
        <View>
          <FieldLabel label="Experience" required />
          <OptionList
            options={EXPERIENCE_QUESTION.options}
            selected={answers.experience[0] ?? null}
            onSelect={(id) => update({ experience: [id] })}
          />
        </View>
        <View>
          <FieldLabel label="Where do you work out?" required />
          <ChoiceChips
            options={WORKOUT_PLACE_QUESTION.options}
            selected={answers.workoutPlace}
            onChange={(workoutPlace) => update({ workoutPlace })}
          />
        </View>
      </View>
    </>
  );
}

function RhythmStep() {
  const { answers, update } = useOnboarding();
  return (
    <>
      <StepHeading
        title="Your daily rhythm"
        subtitle="Helps Vyana time reminders and give better sleep advice. Everything here is optional."
      />
      <View style={styles.form}>
        <View>
          <FieldLabel label="You usually wake up" />
          <ChoiceChips options={WAKE_QUESTION.options} selected={answers.wakeTime} onChange={(wakeTime) => update({ wakeTime })} />
        </View>
        <View>
          <FieldLabel label="You usually go to bed" />
          <ChoiceChips options={BED_QUESTION.options} selected={answers.bedTime} onChange={(bedTime) => update({ bedTime })} />
        </View>
        <View>
          <FormField
            label="Anything your coach should know?"
            icon="medical-bag"
            value={answers.healthNotes}
            onChangeText={(healthNotes) => update({ healthNotes })}
            placeholder="e.g. knee pain, lactose intolerance, high BP"
            multiline
            maxLength={300}
          />
          <Text style={styles.privacyNote}>
            Saved on this phone. It's shared with the AI coach only when you chat, so its advice stays safe for you.
          </Text>
        </View>
      </View>
    </>
  );
}

function TargetsStep() {
  const { answers, update } = useOnboarding();
  const targets = answers.targets;
  if (!targets) return null;

  const setTarget = (key: keyof typeof targets) => (value: string) =>
    update({ targets: { ...targets, [key]: value.replace(/[^0-9.]/g, '') } });

  return (
    <>
      <StepHeading
        title="Your daily targets"
        subtitle="Recommended from your age, body, activity and goal. Adjust anything that doesn't feel right."
      />
      <View style={styles.form}>
        <TargetField icon="shoe-print" label="Steps" hint="Daily walking goal" unit="steps" accent="#06B6D4" value={targets.steps} onChangeText={setTarget('steps')} />
        <TargetField icon="fire" label="Calories burned" hint="Whole day, resting included" unit="kcal" accent="#F97316" value={targets.calories} onChangeText={setTarget('calories')} />
        <TargetField icon="food-drumstick-outline" label="Protein" hint="From your meals" unit="g" accent="#A78BFA" value={targets.protein} onChangeText={setTarget('protein')} />
        <TargetField icon="moon-waning-crescent" label="Sleep" hint="Per night" unit="hrs" accent="#3B82F6" value={targets.sleep} onChangeText={setTarget('sleep')} />
        <Pressable
          onPress={() => update({ targets: recommendedTargetAnswers(answers) })}
          style={styles.resetLink}
          hitSlop={6}
          accessibilityRole="button"
        >
          <MaterialCommunityIcons name="restore" size={16} color={colors.primary} />
          <Text style={styles.resetLinkText}>Reset to recommended</Text>
        </Pressable>
      </View>
    </>
  );
}

function DoneStep() {
  const { answers } = useOnboarding();
  const firstName = answers.name.trim().split(/\s+/)[0];
  const remembered = buildMemories(answers).filter((m) => m.value && m.key !== 'healthNotes');

  return (
    <>
      <View style={styles.doneBadge}>
        <MaterialCommunityIcons name="check-bold" size={34} color={BUTTON_TEXT} />
      </View>
      <Text style={styles.heroTitle}>You're all set, {firstName}!</Text>
      <Text style={styles.subtitle}>Here's your plan. You can change any of it later in Profile.</Text>

      <View style={styles.summaryCard}>
        <SummaryRow icon="flag-outline" label="Goal" value={labelFor(GOALS, answers.goal)} />
        <View style={styles.summaryStats}>
          <SummaryStat value={answers.targets?.steps} unit="steps" />
          <SummaryStat value={answers.targets?.calories} unit="kcal" />
          <SummaryStat value={answers.targets?.protein} unit="g protein" />
          <SummaryStat value={answers.targets?.sleep} unit="hrs sleep" />
        </View>
        {remembered.length > 0 ? (
          <View style={styles.memoryBlock}>
            <Text style={styles.memoryTitle}>Your coach will remember</Text>
            <View style={styles.memoryChips}>
              {remembered.map((m) => (
                <View key={m.key} style={styles.memoryChip}>
                  <Text style={styles.memoryChipText}>{m.value}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>

      {Platform.OS === 'android' ? <HealthConnectCard /> : null}
    </>
  );
}

function HealthConnectCard() {
  const [state, setState] = useState<'idle' | 'connecting' | 'connected' | 'not_installed' | 'failed'>('idle');

  async function connect() {
    setState('connecting');
    const granted = await connectHealthConnect();
    if (granted) setState('connected');
    else setState(getHealthConnectStatus() === 'not_installed' ? 'not_installed' : 'failed');
  }

  return (
    <View style={styles.hcCard}>
      <View style={styles.hcIcon}>
        <MaterialCommunityIcons name="heart-pulse" size={22} color={colors.success} />
      </View>
      <View style={styles.hcText}>
        <Text style={styles.hcTitle}>Sync steps with Health Connect</Text>
        <Text style={styles.hcDesc}>
          {state === 'connected'
            ? 'Connected. Your steps, distance and calories will show on the dashboard.'
            : state === 'not_installed'
              ? 'Health Connect isn’t installed on this phone yet.'
              : state === 'failed'
                ? 'Not connected. You can connect any time from the dashboard.'
                : 'See steps, distance and calories update on your dashboard.'}
        </Text>
      </View>
      {state === 'connected' ? (
        <MaterialCommunityIcons name="check-circle" size={26} color={colors.success} />
      ) : (
        <Pressable
          onPress={state === 'not_installed' ? openHealthConnectPlayStore : connect}
          disabled={state === 'connecting'}
          style={styles.hcButton}
          accessibilityRole="button"
        >
          {state === 'connecting' ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={styles.hcButtonText}>{state === 'not_installed' ? 'Install' : 'Connect'}</Text>
          )}
        </Pressable>
      )}
    </View>
  );
}

// ═══ Small pieces ════════════════════════════════════════════════════════════

function BrandMark({ compact }: { compact?: boolean }) {
  return (
    <View style={[styles.brand, compact && styles.brandCompact]} accessibilityRole="header" accessibilityLabel="Vyana">
      <Image
        source={require('../../assets/app-icon.png')}
        style={compact ? styles.brandIconCompact : styles.brandIcon}
        accessibilityIgnoresInvertColors
      />
      <Text style={compact ? styles.brandTextCompact : styles.brandText}>Vyana</Text>
    </View>
  );
}

function StepHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.heading}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

function SummaryRow({ icon, label, value }: { icon: 'flag-outline'; label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <MaterialCommunityIcons name={icon} size={18} color={colors.primary} />
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

function SummaryStat({ value, unit }: { value?: string; unit: string }) {
  return (
    <View style={styles.summaryStat}>
      <Text style={styles.summaryStatValue}>{value ? Number(value).toLocaleString('en-IN') : '–'}</Text>
      <Text style={styles.summaryStatUnit}>{unit}</Text>
    </View>
  );
}

// ═══ Styles ══════════════════════════════════════════════════════════════════

const BUTTON_TEXT = '#04131A';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 8,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  stepCount: {
    minWidth: 42,
    textAlign: 'right',
    color: colors.mutedText,
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  progressRow: {
    flexDirection: 'row',
    gap: 6,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  progressSegmentDone: {
    backgroundColor: colors.primary,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 24,
  },
  contentHero: {
    flexGrow: 1,
  },
  heroStep: {
    flex: 1,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandCompact: {
    gap: 8,
  },
  brandIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
  },
  brandIconCompact: {
    width: 26,
    height: 26,
    borderRadius: 8,
  },
  brandText: {
    color: colors.text,
    fontSize: 26,
    fontFamily: 'Poppins_700Bold',
    letterSpacing: -0.5,
  },
  brandTextCompact: {
    color: colors.text,
    fontSize: 18,
    fontFamily: 'Poppins_700Bold',
    letterSpacing: -0.3,
  },
  heroArt: {
    flex: 1,
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  heroTitle: {
    color: colors.text,
    fontSize: 34,
    lineHeight: 42,
    fontFamily: 'Poppins_700Bold',
    letterSpacing: -0.5,
  },
  heading: {
    marginBottom: 24,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    lineHeight: 36,
    fontFamily: 'Poppins_700Bold',
    letterSpacing: -0.4,
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 15,
    lineHeight: 23,
    fontFamily: 'Poppins_400Regular',
    marginTop: 8,
  },
  form: {
    gap: 22,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  rowItem: {
    flex: 1,
  },
  inlineError: {
    marginTop: -14,
    color: colors.danger,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  privacyNote: {
    color: colors.mutedText,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: 'Poppins_400Regular',
    marginTop: 8,
  },
  resetLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  resetLinkText: {
    color: colors.primary,
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
    textDecorationLine: 'underline',
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    gap: 12,
  },
  saveError: {
    color: colors.danger,
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
  },
  primaryButton: {
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  primaryButtonDisabled: {
    opacity: 0.35,
  },
  primaryButtonPressed: {
    opacity: 0.85,
  },
  primaryButtonText: {
    color: BUTTON_TEXT,
    fontSize: 16,
    fontFamily: 'Poppins_600SemiBold',
  },
  finePrint: {
    color: colors.mutedText,
    fontSize: 12.5,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
  },
  doneBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    marginTop: 24,
    marginBottom: 24,
  },
  summaryCard: {
    marginTop: 24,
    padding: 18,
    gap: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(17,17,22,0.75)',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryLabel: {
    color: colors.mutedText,
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
  },
  summaryValue: {
    flex: 1,
    textAlign: 'right',
    color: colors.text,
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
  },
  summaryStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  summaryStat: {
    width: '47.5%',
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  summaryStatValue: {
    color: colors.text,
    fontSize: 20,
    fontFamily: 'Poppins_700Bold',
  },
  summaryStatUnit: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  memoryBlock: {
    gap: 8,
  },
  memoryTitle: {
    color: colors.mutedText,
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  memoryChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  memoryChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(129,140,248,0.14)',
  },
  memoryChipText: {
    color: '#C7D2FE',
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  hcCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.25)',
    backgroundColor: 'rgba(34,197,94,0.06)',
  },
  hcIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34,197,94,0.14)',
  },
  hcText: {
    flex: 1,
  },
  hcTitle: {
    color: colors.text,
    fontSize: 14.5,
    fontFamily: 'Poppins_600SemiBold',
  },
  hcDesc: {
    color: colors.mutedText,
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: 'Poppins_400Regular',
  },
  hcButton: {
    minWidth: 82,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hcButtonText: {
    color: colors.primary,
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
});
