import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { useAudioPlayer } from 'expo-audio';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenContainer } from '../components/ScreenContainer';
import { colors, radius, spacing } from '../constants/theme';
import {
  insertMeditationLog,
  getMeditationHistory,
  type MeditationLogEntry,
} from '../services/offlineDatabase';

const meditationDurations = [5, 10, 15, 20] as const;
const moodOptions = [
  { key: 'great', label: 'Great', icon: 'emoticon-excited-outline' },
  { key: 'good', label: 'Good', icon: 'emoticon-happy-outline' },
  { key: 'okay', label: 'Okay', icon: 'emoticon-neutral-outline' },
  { key: 'low', label: 'Low', icon: 'emoticon-sad-outline' },
] as const;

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
        id: step.id,
        label: step.label,
        hint: step.hint,
        secondsLeft: runningTotal - position,
      };
    }
  }

  const lastStep = breathCycle[breathCycle.length - 1];
  return {
    id: lastStep.id,
    label: lastStep.label,
    hint: lastStep.hint,
    secondsLeft: lastStep.seconds,
  };
}

export function WellnessScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const omPlayer = useAudioPlayer(require('../../assets/om.mp3'));
  const [roomOpen, setRoomOpen] = useState<null | 'meditation' | 'yoga'>(null);
  const [selectedMinutes, setSelectedMinutes] = useState<(typeof meditationDurations)[number]>(10);
  const [remainingSeconds, setRemainingSeconds] = useState(selectedMinutes * 60);
  const [isMeditating, setIsMeditating] = useState(false);
  const [sessionFinished, setSessionFinished] = useState(false);
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [sessionSaved, setSessionSaved] = useState(false);
  const [recentSessions, setRecentSessions] = useState<MeditationLogEntry[]>([]);

  // Animated values
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0.5)).current;

  const loadRecentSessions = async () => {
    try {
      const logs = await getMeditationHistory(7);
      setRecentSessions(logs);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadRecentSessions();
  }, []);

  const resetOmPlayer = async () => {
    try {
      if (!omPlayer.isLoaded) return;
      omPlayer.pause();
      await omPlayer.seekTo(0);
    } catch {
      // Player may be released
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
      navigation.setOptions({ tabBarStyle: undefined });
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

  // Pulse animation for OM orb
  useEffect(() => {
    if (isMeditating) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 4000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 4000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );
      const glow = Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 4000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0.5,
            duration: 4000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      glow.start();
      return () => {
        pulse.stop();
        glow.stop();
      };
    } else {
      pulseAnim.setValue(1);
      glowAnim.setValue(0.5);
    }
  }, [isMeditating]);

  // Timer countdown
  useEffect(() => {
    if (!isMeditating) return undefined;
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
    setSessionSaved(false);
    setSelectedMood(null);
    setRemainingSeconds(selectedMinutes * 60);
  };

  const startMeditation = async () => {
    setRemainingSeconds(selectedMinutes * 60);
    setSessionFinished(false);
    setSessionSaved(false);
    setSelectedMood(null);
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

  const saveSession = async () => {
    if (!selectedMood) return;
    const actualMinutes = Math.round(elapsedSeconds / 60) || selectedMinutes;
    await insertMeditationLog(actualMinutes, selectedMood);
    setSessionSaved(true);
    await loadRecentSessions();
  };

  const closeRoom = async () => {
    await stopMeditation();
    setRoomOpen(null);
  };

  // ─── Yoga state ──────────────────────────────────────────────────────────────
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState('');
  const [purpose, setPurpose] = useState<'flexibility' | 'strength' | 'relaxation'>('flexibility');
  const [yogaPlan, setYogaPlan] = useState<Array<{ name: string; duration: number; desc?: string }>>([]);
  const [currentPoseIndex, setCurrentPoseIndex] = useState(0);
  const [yogaRemainingSeconds, setYogaRemainingSeconds] = useState(0);
  const [isPracticingYoga, setIsPracticingYoga] = useState(false);

  function generateYogaPlan(ageNum: number, weightNum: number, purposeType: string) {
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
  };

  const stopYoga = () => {
    setIsPracticingYoga(false);
    setYogaRemainingSeconds(yogaPlan.length ? yogaPlan[currentPoseIndex].duration : 0);
  };


  // ═══════════════════════════════════════════════════════════════════════════════
  // LANDING PAGE
  // ═══════════════════════════════════════════════════════════════════════════════
  if (!roomOpen) {
    return (
      <ImageBackground
        source={require('../../assets/om.png')}
        style={styles.fullScreen}
        resizeMode="cover"
        imageStyle={{ opacity: 0.06 }}
      >
        <LinearGradient
          colors={['rgba(11,15,20,0.95)', 'rgba(11,15,20,0.85)', 'rgba(11,15,20,0.97)']}
          style={StyleSheet.absoluteFill}
        />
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

          {/* Recent Sessions */}
          {recentSessions.length > 0 && (
            <View style={styles.recentCard}>
              <View style={styles.recentHeader}>
                <MaterialCommunityIcons name="history" size={18} color={colors.primary} />
                <Text variant="titleSmall" style={styles.recentTitle}>Recent Sessions</Text>
              </View>
              {recentSessions.slice(0, 4).map((session) => (
                <View key={session.id} style={styles.recentRow}>
                  <View style={styles.recentLeft}>
                    <MaterialCommunityIcons
                      name={
                        session.mood === 'great' ? 'emoticon-excited-outline'
                          : session.mood === 'good' ? 'emoticon-happy-outline'
                            : session.mood === 'okay' ? 'emoticon-neutral-outline'
                              : 'emoticon-sad-outline'
                      }
                      size={18}
                      color={colors.primary}
                    />
                    <Text variant="bodyMedium" style={styles.recentText}>
                      {session.duration_minutes} min • {session.mood}
                    </Text>
                  </View>
                  <Text variant="bodySmall" style={styles.recentDate}>{session.date}</Text>
                </View>
              ))}
            </View>
          )}
        </ScreenContainer>
      </ImageBackground>
    );
  }


  // ═══════════════════════════════════════════════════════════════════════════════
  // MEDITATION ROOM — Full screen immersive, no overlap
  // ═══════════════════════════════════════════════════════════════════════════════
  if (roomOpen === 'meditation') {
    return (
      <ImageBackground
        source={require('../../assets/om.png')}
        style={styles.fullScreen}
        resizeMode="cover"
        imageStyle={{ opacity: 0.12 }}
      >
        <LinearGradient
          colors={['rgba(11,15,20,0.92)', 'rgba(11,15,20,0.7)', 'rgba(11,15,20,0.95)']}
          style={StyleSheet.absoluteFill}
        />
        <ScrollView
          style={styles.fullScreen}
          contentContainerStyle={[
            styles.roomScroll,
            { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xxl },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.roomHeader}>
            <View>
              <Text variant="headlineSmall" style={styles.roomTitle}>Meditation Room</Text>
              <Text variant="bodySmall" style={styles.roomSubtitle}>Breathe • Focus • Let go</Text>
            </View>
            <Pressable onPress={() => void closeRoom()} style={styles.closeBtn}>
              <MaterialCommunityIcons name="close" size={20} color={colors.text} />
            </Pressable>
          </View>

          {/* Quote */}
          <View style={styles.quoteCard}>
            <MaterialCommunityIcons name="format-quote-open" size={18} color={colors.primary} style={{ marginBottom: 4 }} />
            <Text variant="bodyMedium" style={styles.quoteText}>
              Quiet the mind, and the soul will speak.{'\n'}Breathe in, let go, and find your peace.
            </Text>
          </View>

          {/* Duration Selector */}
          <View style={styles.sectionCard}>
            <Text variant="labelMedium" style={styles.sectionLabel}>Duration</Text>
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
                        setSessionSaved(false);
                        setRemainingSeconds(minutes * 60);
                      }
                    }}
                    style={[
                      styles.durationPill,
                      isSelected && styles.durationPillActive,
                      isMeditating && !isSelected && styles.durationPillDisabled,
                    ]}
                    disabled={isMeditating}
                  >
                    <Text style={[styles.durationText, isSelected && styles.durationTextActive]}>
                      {minutes}
                    </Text>
                    <Text style={[styles.durationUnit, isSelected && styles.durationTextActive]}>
                      min
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* OM Orb + Timer */}
          <View style={styles.timerSection}>
            <Animated.View
              style={[
                styles.omOrb,
                { transform: [{ scale: pulseAnim }], opacity: glowAnim },
                isMeditating && styles.omOrbActive,
              ]}
            >
              <Image
                source={require('../../assets/om.png')}
                style={styles.omOrbImage}
                resizeMode="contain"
              />
            </Animated.View>

            <Text variant="displayMedium" style={styles.timerText}>
              {formatTime(remainingSeconds)}
            </Text>

            <Text variant="titleMedium" style={styles.phaseLabel}>
              {isMeditating ? cycleStep.label : sessionFinished ? '✓ Complete' : 'Ready'}
            </Text>
            {isMeditating && (
              <Text variant="bodySmall" style={styles.phaseHint}>
                {cycleStep.hint} • {cycleStep.secondsLeft}s
              </Text>
            )}
          </View>

          {/* Breath Cycle Indicators */}
          {!sessionFinished && (
            <View style={styles.breathRow}>
              {breathCycle.map((step) => {
                const isActive = isMeditating && cycleStep.id === step.id;
                return (
                  <View key={step.id} style={[styles.breathCard, isActive && styles.breathCardActive]}>
                    <Text style={[styles.breathName, isActive && styles.breathNameActive]}>
                      {step.label}
                    </Text>
                    <Text style={styles.breathSec}>{step.seconds}s</Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Mood Selector (after finish) */}
          {sessionFinished && !sessionSaved && (
            <View style={styles.moodCard}>
              <Text variant="titleSmall" style={styles.moodTitle}>How do you feel?</Text>
              <View style={styles.moodRow}>
                {moodOptions.map((mood) => {
                  const isSelected = selectedMood === mood.key;
                  return (
                    <Pressable
                      key={mood.key}
                      onPress={() => setSelectedMood(mood.key)}
                      style={[styles.moodItem, isSelected && styles.moodItemSelected]}
                    >
                      <MaterialCommunityIcons
                        name={mood.icon as any}
                        size={28}
                        color={isSelected ? colors.primary : colors.mutedText}
                      />
                      <Text style={[styles.moodLabel, isSelected && { color: colors.primary }]}>
                        {mood.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable
                onPress={() => void saveSession()}
                disabled={!selectedMood}
                style={[styles.saveBtn, !selectedMood && { opacity: 0.4 }]}
              >
                <MaterialCommunityIcons name="check-circle" size={20} color={colors.background} />
                <Text style={styles.saveBtnText}>Save Session</Text>
              </Pressable>
            </View>
          )}

          {/* Saved Confirmation */}
          {sessionSaved && (
            <View style={styles.savedCard}>
              <MaterialCommunityIcons name="check-decagram" size={36} color={colors.success} />
              <Text variant="titleMedium" style={styles.savedText}>
                Session logged!
              </Text>
              <Text variant="bodySmall" style={styles.savedSubtext}>
                Your AI assistant will use this for personalized advice.
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionRow}>
            {!sessionFinished ? (
              <>
                <Pressable
                  onPress={isMeditating ? stopMeditation : startMeditation}
                  style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.85 }]}
                >
                  <MaterialCommunityIcons
                    name={isMeditating ? 'stop-circle-outline' : 'play-circle'}
                    size={22}
                    color={colors.background}
                  />
                  <Text style={styles.actionBtnText}>
                    {isMeditating ? 'Stop' : 'Meditate'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setSelectedMinutes(10);
                    setRemainingSeconds(10 * 60);
                    setSessionFinished(false);
                    setSessionSaved(false);
                    setIsMeditating(false);
                  }}
                  style={({ pressed }) => [styles.actionBtnOutline, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.actionBtnOutlineText}>Reset</Text>
                </Pressable>
              </>
            ) : sessionSaved ? (
              <>
                <Pressable
                  onPress={() => {
                    setSessionFinished(false);
                    setSessionSaved(false);
                    setSelectedMood(null);
                    setRemainingSeconds(selectedMinutes * 60);
                  }}
                  style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.85 }]}
                >
                  <MaterialCommunityIcons name="restart" size={20} color={colors.background} />
                  <Text style={styles.actionBtnText}>Again</Text>
                </Pressable>
                <Pressable
                  onPress={() => void closeRoom()}
                  style={({ pressed }) => [styles.actionBtnOutline, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.actionBtnOutlineText}>Exit</Text>
                </Pressable>
              </>
            ) : null}
          </View>
        </ScrollView>
      </ImageBackground>
    );
  }


  // ═══════════════════════════════════════════════════════════════════════════════
  // YOGA ROOM
  // ═══════════════════════════════════════════════════════════════════════════════
  return (
    <ImageBackground
      source={require('../../assets/om.png')}
      style={styles.fullScreen}
      resizeMode="cover"
      imageStyle={{ opacity: 0.08 }}
    >
      <LinearGradient
        colors={['rgba(11,15,20,0.94)', 'rgba(11,15,20,0.8)', 'rgba(11,15,20,0.96)']}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        style={styles.fullScreen}
        contentContainerStyle={[
          styles.roomScroll,
          { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xxl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.roomHeader}>
          <View>
            <Text variant="headlineSmall" style={styles.roomTitle}>Yoga Room</Text>
            <Text variant="bodySmall" style={styles.roomSubtitle}>Move • Stretch • Restore</Text>
          </View>
          <Pressable onPress={() => void closeRoom()} style={styles.closeBtn}>
            <MaterialCommunityIcons name="close" size={20} color={colors.text} />
          </Pressable>
        </View>

        {/* Form */}
        <View style={styles.sectionCard}>
          <Text variant="labelMedium" style={styles.sectionLabel}>Your Details</Text>
          <View style={{ gap: spacing.sm }}>
            <TextInput
              label="Age"
              value={age}
              onChangeText={setAge}
              keyboardType="numeric"
              mode="outlined"
              dense
              style={{ backgroundColor: 'transparent' }}
            />
            <TextInput
              label="Weight (kg)"
              value={weight}
              onChangeText={setWeight}
              keyboardType="numeric"
              mode="outlined"
              dense
              style={{ backgroundColor: 'transparent' }}
            />
          </View>

          <Text variant="labelMedium" style={[styles.sectionLabel, { marginTop: spacing.md }]}>Focus</Text>
          <View style={styles.purposeRow}>
            {(['flexibility', 'strength', 'relaxation'] as const).map((p) => (
              <Pressable
                key={p}
                onPress={() => setPurpose(p)}
                style={[styles.purposePill, purpose === p && styles.purposePillActive]}
              >
                <Text style={[styles.purposeText, purpose === p && { color: colors.primary }]}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={[styles.actionRow, { marginTop: spacing.md }]}>
            <Pressable
              onPress={createPlanFromForm}
              style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.actionBtnText}>Generate Plan</Text>
            </Pressable>
            <Pressable
              onPress={() => { setAge(''); setWeight(''); setYogaPlan([]); setCurrentPoseIndex(0); }}
              style={({ pressed }) => [styles.actionBtnOutline, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.actionBtnOutlineText}>Clear</Text>
            </Pressable>
          </View>
        </View>

        {/* Yoga Plan */}
        {yogaPlan.length > 0 && (
          <>
            <View style={styles.timerSection}>
              <Text variant="titleLarge" style={styles.phaseLabel}>
                {yogaPlan[currentPoseIndex].name}
              </Text>
              <Text variant="displayMedium" style={styles.timerText}>
                {formatTime(yogaRemainingSeconds)}
              </Text>
              <Text variant="bodySmall" style={styles.phaseHint}>
                {yogaPlan[currentPoseIndex].desc}
              </Text>
            </View>

            <View style={styles.sectionCard}>
              <Text variant="labelMedium" style={styles.sectionLabel}>Sequence</Text>
              {yogaPlan.map((p, idx) => (
                <View key={p.name + idx} style={styles.poseRow}>
                  <View style={styles.poseLeft}>
                    <View style={[styles.poseDot, idx === currentPoseIndex && styles.poseDotActive]} />
                    <Text style={[styles.poseName, idx === currentPoseIndex && { color: colors.primary }]}>
                      {p.name}
                    </Text>
                  </View>
                  <Text style={styles.poseDuration}>{formatTime(p.duration)}</Text>
                </View>
              ))}
            </View>

            <View style={styles.actionRow}>
              <Pressable
                onPress={isPracticingYoga ? stopYoga : startYoga}
                style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.85 }]}
              >
                <MaterialCommunityIcons
                  name={isPracticingYoga ? 'stop-circle-outline' : 'play-circle'}
                  size={22}
                  color={colors.background}
                />
                <Text style={styles.actionBtnText}>{isPracticingYoga ? 'Stop' : 'Start'}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setCurrentPoseIndex(0);
                  setYogaRemainingSeconds(yogaPlan.length ? yogaPlan[0].duration : 0);
                  setIsPracticingYoga(false);
                }}
                style={({ pressed }) => [styles.actionBtnOutline, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.actionBtnOutlineText}>Reset</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </ImageBackground>
  );
}


const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
  },

  // ─── Landing ─────────────────────────────────────────────────────────────────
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
  heroRow: {
    flexDirection: 'column',
    gap: spacing.md,
  },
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
  heroButtonText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
  },

  // ─── Recent Sessions ─────────────────────────────────────────────────────────
  recentCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  recentTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  recentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  recentLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  recentText: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
  },
  recentDate: {
    color: colors.mutedText,
  },

  // ─── Room Shared ─────────────────────────────────────────────────────────────
  roomScroll: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  roomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roomTitle: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
  },
  roomSubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    marginTop: 2,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },

  // ─── Quote ───────────────────────────────────────────────────────────────────
  quoteCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(6,182,212,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(6,182,212,0.15)',
  },
  quoteText: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontStyle: 'italic',
    lineHeight: 22,
  },

  // ─── Section Card ────────────────────────────────────────────────────────────
  sectionCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    gap: spacing.sm,
  },
  sectionLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontSize: 11,
  },

  // ─── Duration Pills ──────────────────────────────────────────────────────────
  durationRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  durationPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  durationPillActive: {
    backgroundColor: 'rgba(6,182,212,0.12)',
    borderColor: 'rgba(6,182,212,0.4)',
  },
  durationPillDisabled: {
    opacity: 0.4,
  },
  durationText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
  },
  durationTextActive: {
    color: colors.primary,
  },
  durationUnit: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 11,
  },

  // ─── Timer / OM Orb ──────────────────────────────────────────────────────────
  timerSection: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  omOrb: {
    width: 100,
    height: 100,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6,182,212,0.08)',
    borderWidth: 2,
    borderColor: 'rgba(6,182,212,0.25)',
  },
  omOrbActive: {
    backgroundColor: 'rgba(6,182,212,0.15)',
    borderColor: 'rgba(6,182,212,0.6)',
    shadowColor: '#06B6D4',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 10,
  },
  omOrbImage: {
    width: 50,
    height: 50,
    tintColor: colors.primary,
  },
  timerText: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    letterSpacing: 2,
  },
  phaseLabel: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    textAlign: 'center',
  },
  phaseHint: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
  },

  // ─── Breath Cards ────────────────────────────────────────────────────────────
  breathRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  breathCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    gap: 4,
  },
  breathCardActive: {
    backgroundColor: 'rgba(6,182,212,0.1)',
    borderColor: 'rgba(6,182,212,0.4)',
  },
  breathName: {
    color: colors.mutedText,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
  },
  breathNameActive: {
    color: colors.primary,
  },
  breathSec: {
    color: colors.primary,
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
  },

  // ─── Mood ────────────────────────────────────────────────────────────────────
  moodCard: {
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    gap: spacing.md,
  },
  moodTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  moodRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  moodItem: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  moodItemSelected: {
    borderColor: 'rgba(6,182,212,0.5)',
    backgroundColor: 'rgba(6,182,212,0.08)',
  },
  moodLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_500Medium',
    fontSize: 11,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderRadius: 999,
    backgroundColor: colors.primary,
    marginTop: spacing.xs,
  },
  saveBtnText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },

  // ─── Saved ───────────────────────────────────────────────────────────────────
  savedCard: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(34,197,94,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.2)',
  },
  savedText: {
    color: colors.success,
    fontFamily: 'Poppins_600SemiBold',
  },
  savedSubtext: {
    color: colors.mutedText,
    textAlign: 'center',
  },

  // ─── Action Buttons ──────────────────────────────────────────────────────────
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  actionBtnText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  actionBtnOutline: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnOutlineText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },

  // ─── Yoga ────────────────────────────────────────────────────────────────────
  purposeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  purposePill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  purposePillActive: {
    borderColor: 'rgba(6,182,212,0.4)',
    backgroundColor: 'rgba(6,182,212,0.08)',
  },
  purposeText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_500Medium',
    fontSize: 13,
  },
  poseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  poseLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  poseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  poseDotActive: {
    backgroundColor: colors.primary,
  },
  poseName: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
  },
  poseDuration: {
    color: colors.mutedText,
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
  },
});
