import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { useAudioPlayer } from 'expo-audio';

import { ScreenContainer } from '../components/ScreenContainer';
import { colors, radius, spacing } from '../constants/theme';

const meditationDurations = [5, 10, 15, 20] as const;
const breathCycle = [
  { id: 'inhale', label: 'Inhale', seconds: 4, hint: 'Fill the lungs softly' },
  { id: 'hold', label: 'Hold', seconds: 4, hint: 'Stay steady and relaxed' },
  { id: 'exhale', label: 'Exhale', seconds: 6, hint: 'Release a little longer' },
] as const;

const cycleLength = breathCycle.reduce((total, step) => total + step.seconds, 0);

function formatTime(totalSeconds: number) {
  const safeSeconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(safeSeconds / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (safeSeconds % 60).toString().padStart(2, '0');

  return `${minutes}:${seconds}`;
}

function getCycleStep(elapsedSeconds: number) {
  const position = elapsedSeconds % cycleLength;
  let runningTotal = 0;

  for (const step of breathCycle) {
    runningTotal += step.seconds;
    if (position < runningTotal) {
      return {
        label: step.label,
        hint: step.hint,
        secondsLeft: runningTotal - position,
      };
    }
  }

  const lastStep = breathCycle[breathCycle.length - 1];
  return {
    label: lastStep.label,
    hint: lastStep.hint,
    secondsLeft: lastStep.seconds,
  };
}

export function WellnessScreen() {
  const navigation = useNavigation();
  const omPlayer = useAudioPlayer(require('../../assets/om.mp3'));
  const [roomOpen, setRoomOpen] = useState<null | 'meditation' | 'yoga'>(null);
  const [selectedMinutes, setSelectedMinutes] = useState<(typeof meditationDurations)[number]>(10);
  const [remainingSeconds, setRemainingSeconds] = useState(selectedMinutes * 60);
  const [isMeditating, setIsMeditating] = useState(false);
  const [sessionFinished, setSessionFinished] = useState(false);

  const resetOmPlayer = async () => {
    try {
      if (!omPlayer.isLoaded) {
        return;
      }

      omPlayer.pause();
      await omPlayer.seekTo(0);
    } catch {
      // The player may already be released when navigating away.
    }
  };

  useEffect(() => {
    omPlayer.volume = 0.45;
    omPlayer.loop = true;
  }, [omPlayer]);

  useEffect(() => {
    navigation.setOptions({
      tabBarStyle: roomOpen ? { display: 'none' } : undefined,
    });

    return () => {
      navigation.setOptions({
        tabBarStyle: undefined,
      });
    };
  }, [navigation, roomOpen]);

  useEffect(() => {
    return () => {
      void resetOmPlayer();
    };
  }, [omPlayer]);

  useEffect(() => {
    if (!isMeditating && !sessionFinished) {
      setRemainingSeconds(selectedMinutes * 60);
    }
  }, [isMeditating, selectedMinutes, sessionFinished]);

  useEffect(() => {
    if (!isMeditating) {
      return undefined;
    }
    const timer = setInterval(() => {
      setRemainingSeconds((current) => {
        if (current <= 1) {
          setIsMeditating(false);
          setSessionFinished(true);
          void resetOmPlayer();
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isMeditating]);

  const totalSeconds = selectedMinutes * 60;
  const elapsedSeconds = Math.max(0, totalSeconds - remainingSeconds);
  const cycleStep = getCycleStep(elapsedSeconds);

  const openRoom = (room: 'meditation' | 'yoga') => {
    setRoomOpen(room);
    setIsMeditating(false);
    setSessionFinished(false);
    setRemainingSeconds(selectedMinutes * 60);
  };

  const startMeditation = async () => {
    setRemainingSeconds(selectedMinutes * 60);
    setSessionFinished(false);
    setIsMeditating(true);

    omPlayer.seekTo(0).catch(() => undefined);
    omPlayer.play();
  };

  const stopMeditation = async () => {
    setIsMeditating(false);
    setSessionFinished(false);
    setRemainingSeconds(selectedMinutes * 60);

    await resetOmPlayer();
  };

  const closeRoom = async () => {
    await stopMeditation();
    setRoomOpen(null);
  };

  // Yoga-specific state
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState('');
  const [purpose, setPurpose] = useState<'flexibility' | 'strength' | 'relaxation'>('flexibility');
  const [yogaPlan, setYogaPlan] = useState<Array<{ name: string; duration: number; desc?: string }>>([]);
  const [currentPoseIndex, setCurrentPoseIndex] = useState(0);
  const [yogaRemainingSeconds, setYogaRemainingSeconds] = useState(0);
  const [isPracticingYoga, setIsPracticingYoga] = useState(false);
  const [yogaSessionFinished, setYogaSessionFinished] = useState(false);

  function generateYogaPlan(ageNum: number, weightNum: number, purposeType: string) {
    // Simple heuristic: reduce durations for older users or higher weight
    const intensityModifier = ageNum >= 60 || weightNum >= 100 ? 0.8 : ageNum >= 45 || weightNum >= 85 ? 0.9 : 1;

    const basePlans: Record<string, Array<{ name: string; duration: number; desc: string }>> = {
      flexibility: [
        { name: 'Child Pose (Balasana)', duration: Math.round(60 * intensityModifier), desc: 'Gentle stretch to start' },
        { name: 'Cat-Cow', duration: Math.round(60 * intensityModifier), desc: 'Warm up the spine' },
        { name: 'Downward Dog', duration: Math.round(90 * intensityModifier), desc: 'Stretch hamstrings and back' },
        { name: 'Low Lunge', duration: Math.round(90 * intensityModifier), desc: 'Open hips and quads' },
        { name: 'Seated Forward Fold', duration: Math.round(120 * intensityModifier), desc: 'Deep hamstring stretch' },
      ],
      strength: [
        { name: 'Plank', duration: Math.round(45 * intensityModifier), desc: 'Core activation' },
        { name: 'Chaturanga (Knees ok)', duration: Math.round(30 * intensityModifier), desc: 'Build arm strength' },
        { name: 'Warrior II', duration: Math.round(60 * intensityModifier), desc: 'Leg strength and endurance' },
        { name: 'Chair Pose', duration: Math.round(60 * intensityModifier), desc: 'Quads and glutes' },
        { name: 'Bridge Pose', duration: Math.round(60 * intensityModifier), desc: 'Posterior chain' },
      ],
      relaxation: [
        { name: 'Legs Up the Wall', duration: Math.round(120 * intensityModifier), desc: 'Gentle inversion for relaxation' },
        { name: 'Reclined Bound Angle', duration: Math.round(120 * intensityModifier), desc: 'Open the hips gently' },
        { name: 'Supine Twist', duration: Math.round(90 * intensityModifier), desc: 'Release the spine' },
        { name: 'Savasana', duration: Math.round(180 * intensityModifier), desc: 'Deep rest to finish' },
      ],
    };

    return basePlans[purposeType] ?? basePlans.flexibility;
  }

  const createPlanFromForm = () => {
    const a = Number(age) || 30;
    const w = Number(weight) || 75;
    const plan = generateYogaPlan(a, w, purpose);
    setYogaPlan(plan);
    setCurrentPoseIndex(0);
    setYogaSessionFinished(false);
    setIsPracticingYoga(false);
    setYogaRemainingSeconds(plan.length ? plan[0].duration : 0);
  };

  useEffect(() => {
    if (!isPracticingYoga) return undefined;

    const timer = setInterval(() => {
      setYogaRemainingSeconds((current) => {
        if (current <= 1) {
          const next = currentPoseIndex + 1;
          if (next >= yogaPlan.length) {
            setIsPracticingYoga(false);
            setYogaSessionFinished(true);
            return 0;
          }
          setCurrentPoseIndex(next);
          return yogaPlan[next].duration;
        }
        return current - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isPracticingYoga, currentPoseIndex, yogaPlan]);

  const startYoga = () => {
    if (!yogaPlan.length) return;
    setYogaRemainingSeconds(yogaPlan[currentPoseIndex].duration);
    setIsPracticingYoga(true);
    setYogaSessionFinished(false);
  };

  const stopYoga = () => {
    setIsPracticingYoga(false);
    setYogaSessionFinished(false);
    setYogaRemainingSeconds(yogaPlan.length ? yogaPlan[currentPoseIndex].duration : 0);
  };

  if (!roomOpen) {
    return (
      <ScreenContainer>
        <View style={styles.screenHeader}>
          <Text variant="labelLarge" style={styles.heroKicker}>
            Wellness
          </Text>
        </View>

        <View style={styles.heroRow}>
          <Pressable style={styles.hero} onPress={() => openRoom('meditation')}>
            <Image source={require('../../assets/meditation.png')} style={styles.heroImage} resizeMode="cover" />
            <View style={styles.heroContent}>
              <Text variant="headlineSmall" style={styles.heroTitle}>
                Meditation Room
              </Text>
              <Text variant="bodyMedium" style={styles.heroSubtitle}>
                Choose a time, enter the room, and follow a gentle OM-led meditation.
              </Text>
              <View style={styles.heroButton}>
                <MaterialCommunityIcons name="meditation" size={22} color={colors.background} />
                <Text variant="labelLarge" style={styles.heroButtonText}>
                  Meditate
                </Text>
              </View>
            </View>
          </Pressable>

          <Pressable style={styles.hero} onPress={() => openRoom('yoga')}>
            <Image source={require('../../assets/yoga.png')} style={styles.heroImage} resizeMode="cover" />
            <View style={styles.heroContent}>
              <Text variant="headlineSmall" style={styles.heroTitle}>
                Yoga Room
              </Text>
              <Text variant="bodyMedium" style={styles.heroSubtitle}>
                Choose a time, enter the room, and follow a gentle OM-led yoga flow.
              </Text>
              <View style={styles.heroButton}>
                <MaterialCommunityIcons name="yoga" size={22} color={colors.background} />
                <Text variant="labelLarge" style={styles.heroButtonText}>
                  Practice
                </Text>
              </View>
            </View>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.roomCard}>
        <View style={styles.roomHeader}>
          <View>
            <Text variant="headlineSmall" style={styles.roomTitle}>
              {roomOpen === 'yoga' ? 'Yoga Room' : 'Meditation Room'}
              </Text>
          </View>
          <Pressable onPress={() => void closeRoom()} style={styles.closeButton}>
            <MaterialCommunityIcons name="close" size={18} color={colors.text} />
          </Pressable>
        </View>

        {roomOpen === 'yoga' ? (
          <>
            <View style={styles.quoteCard}>
              <Text variant="bodyMedium" style={styles.quoteText}>
                "A short, thoughtful yoga sequence tailored to your body and goals. Enter your details to create a curated plan."
              </Text>
            </View>

            <View style={{ gap: spacing.sm }}>
              <TextInput
                label="Age"
                value={age}
                onChangeText={setAge}
                keyboardType="numeric"
                mode="outlined"
                style={{ backgroundColor: 'transparent' }}
              />
              <TextInput
                label="Weight (kg)"
                value={weight}
                onChangeText={setWeight}
                keyboardType="numeric"
                mode="outlined"
                style={{ backgroundColor: 'transparent' }}
              />

              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Pressable onPress={() => setPurpose('flexibility')} style={({ pressed }) => [{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: purpose === 'flexibility' ? colors.primary : colors.border, backgroundColor: purpose === 'flexibility' ? 'rgba(59,130,246,0.06)' : 'transparent' }, pressed && { opacity: 0.85 }]}>
                  <Text style={{ color: colors.text }}>Flexibility</Text>
                </Pressable>
                <Pressable onPress={() => setPurpose('strength')} style={({ pressed }) => [{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: purpose === 'strength' ? colors.primary : colors.border, backgroundColor: purpose === 'strength' ? 'rgba(59,130,246,0.06)' : 'transparent' }, pressed && { opacity: 0.85 }]}>
                  <Text style={{ color: colors.text }}>Strength</Text>
                </Pressable>
                <Pressable onPress={() => setPurpose('relaxation')} style={({ pressed }) => [{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: purpose === 'relaxation' ? colors.primary : colors.border, backgroundColor: purpose === 'relaxation' ? 'rgba(59,130,246,0.06)' : 'transparent' }, pressed && { opacity: 0.85 }]}>
                  <Text style={{ color: colors.text }}>Relaxation</Text>
                </Pressable>
              </View>

              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Pressable onPress={createPlanFromForm} style={({ pressed }) => [styles.primaryAction, pressed && styles.primaryActionPressed]}>
                  <Text variant="labelLarge" style={styles.primaryActionText}>Generate Plan</Text>
                </Pressable>
                <Pressable onPress={() => { setAge(''); setWeight(''); setYogaPlan([]); setCurrentPoseIndex(0); }} style={({ pressed }) => [styles.secondaryAction, pressed && styles.secondaryActionPressed]}>
                  <Text variant="labelLarge" style={styles.secondaryActionText}>Clear</Text>
                </Pressable>
              </View>
            </View>

            {yogaPlan.length > 0 && (
              <>
                <View style={[styles.timerPanel, { marginTop: spacing.md }]}>
                  <Text variant="headlineSmall" style={styles.phaseTitle}>{yogaPlan[currentPoseIndex].name}</Text>
                  <Text variant="displaySmall" style={styles.timerText}>{formatTime(yogaRemainingSeconds)}</Text>
                  <Text variant="bodyMedium" style={styles.phaseSubtitle}>{yogaPlan[currentPoseIndex].desc}</Text>
                </View>

                <View style={{ marginTop: spacing.md }}>
                  {yogaPlan.map((p, idx) => (
                    <View key={p.name + idx} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
                      <Text style={{ color: idx === currentPoseIndex ? colors.primary : colors.text }}>{p.name}</Text>
                      <Text style={{ color: colors.mutedText }}>{formatTime(p.duration)}</Text>
                    </View>
                  ))}
                </View>

                <View style={[styles.actionRow, { marginTop: spacing.md }]}> 
                  <Pressable onPress={isPracticingYoga ? stopYoga : startYoga} style={({ pressed }) => [styles.primaryAction, pressed && styles.primaryActionPressed]}>
                    <MaterialCommunityIcons name={isPracticingYoga ? 'stop-circle-outline' : 'play-circle'} size={22} color={colors.background} />
                    <Text variant="labelLarge" style={styles.primaryActionText}>{isPracticingYoga ? 'Stop' : 'Start'}</Text>
                  </Pressable>

                  <Pressable onPress={() => { setCurrentPoseIndex(0); setYogaRemainingSeconds(yogaPlan.length ? yogaPlan[0].duration : 0); setIsPracticingYoga(false); setYogaSessionFinished(false); }} style={({ pressed }) => [styles.secondaryAction, pressed && styles.secondaryActionPressed]}>
                    <Text variant="labelLarge" style={styles.secondaryActionText}>Reset</Text>
                  </Pressable>
                </View>
              </>
            )}
          </>
        ) : (
          <>

        <View style={styles.quoteCard}>
          <Text variant="bodyMedium" style={styles.quoteText}>
            "Quiet the mind, and the soul will speak. Breathe in, let go, and find your peace"
          </Text>
        </View>

        <View style={styles.durationRow}>
          {meditationDurations.map((minutes) => {
            const isSelected = selectedMinutes === minutes;

            return (
              <Pressable
                key={minutes}
                onPress={() => {
                  if (!isMeditating) {
                    setSelectedMinutes(minutes);
                    setSessionFinished(false);
                    setRemainingSeconds(minutes * 60);
                  }
                }}
                style={({ pressed }) => [
                  styles.durationPill,
                  isSelected && styles.durationPillSelected,
                  pressed && !isMeditating && styles.durationPillPressed,
                  isMeditating && styles.durationPillDisabled,
                ]}
                disabled={isMeditating}
              >
                <Text variant="titleSmall" style={[styles.durationLabel, isSelected && styles.durationLabelSelected]}>
                  {minutes} min
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.timerPanel}>
          <View style={styles.chantOrb}>
            <Text variant="headlineMedium" style={styles.chantText}>
              OM
            </Text>
            <Text variant="labelSmall" style={styles.chantCaption}>
              Chant loop active during the session
            </Text>
          </View>

          <Text variant="displaySmall" style={styles.timerText}>
            {formatTime(remainingSeconds)}
          </Text>

          <Text variant="titleMedium" style={styles.phaseTitle}>
            {isMeditating ? cycleStep.label : 'Ready to begin'}
          </Text>
          <Text variant="bodyMedium" style={styles.phaseSubtitle}>
            {isMeditating
              ? `${cycleStep.hint} • hold this phase for ${cycleStep.secondsLeft}s`
              : 'Tap meditate to begin the guided inhale, hold, and exhale rhythm.'}
          </Text>
        </View>

        <View style={styles.breathCard}>
          {breathCycle.map((step) => (
            <View key={step.id} style={styles.breathStep}>
              <Text variant="labelLarge" style={styles.breathLabel}>
                {step.label}
              </Text>
              <Text variant="headlineSmall" style={styles.breathDuration}>
                {step.seconds}s
              </Text>
              <Text variant="bodySmall" style={styles.breathHint}>
                {step.hint}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.actionRow}>
          <Pressable
            onPress={isMeditating ? stopMeditation : startMeditation}
            style={({ pressed }) => [styles.primaryAction, pressed && styles.primaryActionPressed]}
          >
            <MaterialCommunityIcons
              name={isMeditating ? 'stop-circle-outline' : 'play-circle'}
              size={22}
              color={colors.background}
            />
            <Text variant="labelLarge" style={styles.primaryActionText}>
              {isMeditating ? 'Stop' : 'Meditate'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setSelectedMinutes(10);
              setRemainingSeconds(10 * 60);
              setSessionFinished(false);
              setIsMeditating(false);
            }}
            style={({ pressed }) => [styles.secondaryAction, pressed && styles.secondaryActionPressed]}
          >
            <Text variant="labelLarge" style={styles.secondaryActionText}>
              Reset to 10 min
            </Text>
          </Pressable>
        </View>
            </>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.xl,
    backgroundColor: 'rgba(59,130,246,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.22)',
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: 140,
  },
  heroContent: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  heroRow: {
    flexDirection: 'column',
    gap: spacing.md,
  },
  screenHeader: {
    gap: 2,
  },
  heroKicker: {
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  heroTitle: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
  },
  heroSubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
  },
  heroButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  heroButtonPressed: {
    opacity: 0.85,
  },
  heroButtonText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
  },
  roomCard: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  roomHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  roomTitle: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  roomSubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    lineHeight: 22,
  },
  quoteCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.18)',
    backgroundColor: 'rgba(59,130,246,0.08)',
  },
  quoteText: {
    color: colors.text,
    fontFamily: 'Poppins_500Medium',
    lineHeight: 22,
    fontStyle: 'italic',
  },
  durationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  durationPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  durationPillSelected: {
    backgroundColor: 'rgba(34,197,94,0.16)',
    borderColor: 'rgba(34,197,94,0.45)',
  },
  durationPillPressed: {
    opacity: 0.9,
  },
  durationPillDisabled: {
    opacity: 0.6,
  },
  durationLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_600SemiBold',
  },
  durationLabelSelected: {
    color: colors.text,
  },
  timerPanel: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.2)',
    backgroundColor: 'rgba(34,197,94,0.06)',
  },
  chantOrb: {
    width: 120,
    height: 120,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  chantText: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
  },
  chantCaption: {
    marginTop: 2,
    color: colors.mutedText,
    textAlign: 'center',
  },
  timerText: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
  },
  phaseTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    textAlign: 'center',
  },
  phaseSubtitle: {
    color: colors.mutedText,
    textAlign: 'center',
    lineHeight: 22,
  },
  breathCard: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  breathStep: {
    flex: 1,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.03)',
    gap: 2,
  },
  breathLabel: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  breathDuration: {
    color: colors.primary,
    fontFamily: 'Poppins_700Bold',
  },
  breathHint: {
    color: colors.mutedText,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  primaryAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  primaryActionPressed: {
    opacity: 0.86,
  },
  primaryActionText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
  },
  secondaryAction: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.03)',
    justifyContent: 'center',
  },
  secondaryActionPressed: {
    opacity: 0.9,
  },
  secondaryActionText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
});
