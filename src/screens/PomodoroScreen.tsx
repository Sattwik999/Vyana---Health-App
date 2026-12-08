import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Dimensions,
  ImageBackground,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  interpolate,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '../constants/theme';

// ─── Types ───────────────────────────────────────────────────────────────────

type TimerPhase = 'focus' | 'shortBreak' | 'longBreak';

interface PomodoroSettings {
  focusDuration: number;
  shortBreakDuration: number;
  longBreakDuration: number;
  sessionsBeforeLongBreak: number;
  autoStartBreaks: boolean;
  autoStartPomodoro: boolean;
  soundEnabled: boolean;
}

const DEFAULT_SETTINGS: PomodoroSettings = {
  focusDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  sessionsBeforeLongBreak: 4,
  autoStartBreaks: false,
  autoStartPomodoro: false,
  soundEnabled: true,
};

const STORAGE_KEY_SETTINGS = '@pomodoro_settings';
const STORAGE_KEY_TODAY_SESSIONS = '@pomodoro_today_sessions';
const STORAGE_KEY_TODAY_DATE = '@pomodoro_today_date';

const backgroundImage = require('../../assets/pomodoro.png');

// ─── Phase Configuration ─────────────────────────────────────────────────────

const PHASE_COLORS: Record<TimerPhase, { accent: string; glow: string }> = {
  focus: { accent: '#FFFFFF', glow: 'rgba(255,255,255,0.05)' },
  shortBreak: { accent: '#A1A1AA', glow: 'rgba(255,255,255,0.03)' },
  longBreak: { accent: '#D4D4D8', glow: 'rgba(255,255,255,0.04)' },
};

const PHASE_LABELS: Record<TimerPhase, string> = {
  focus: 'Focus',
  shortBreak: 'Break',
  longBreak: 'Long Break',
};

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CIRCLE_SIZE = Math.min(SCREEN_WIDTH * 0.65, 260);
const STROKE_WIDTH = 6;
const CIRCLE_RADIUS = (CIRCLE_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

// ─── Main Component ──────────────────────────────────────────────────────────

export function PomodoroScreen() {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<PomodoroSettings>(DEFAULT_SETTINGS);
  const [phase, setPhase] = useState<TimerPhase>('focus');
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_SETTINGS.focusDuration * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [todaySessions, setTodaySessions] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [consecutiveFocus, setConsecutiveFocus] = useState(0);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const backgroundTimeRef = useRef<number | null>(null);
  const appStateRef = useRef(AppState.currentState);

  // Breathing animation for the timer ring glow
  const breathe = useSharedValue(0);

  useEffect(() => {
    if (isRunning) {
      breathe.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 2500, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 2500, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      );
    } else {
      breathe.value = withTiming(0.3, { duration: 800 });
    }
  }, [isRunning, breathe]);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(breathe.value, [0, 1], [0.2, 0.6]),
    transform: [{ scale: interpolate(breathe.value, [0, 1], [0.95, 1.05]) }],
  }));

  // ─── Persistence ─────────────────────────────────────────────────────────

  useEffect(() => {
    loadSettings();
    loadTodaySessions();
    setupNotifications();
  }, []);

  const loadSettings = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY_SETTINGS);
      if (stored) {
        const parsed = JSON.parse(stored) as PomodoroSettings;
        setSettings(parsed);
        setSecondsLeft(parsed.focusDuration * 60);
      }
    } catch {}
  };

  const saveSettings = async (newSettings: PomodoroSettings) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(newSettings));
    } catch {}
  };

  const loadTodaySessions = async () => {
    try {
      const storedDate = await AsyncStorage.getItem(STORAGE_KEY_TODAY_DATE);
      const today = new Date().toDateString();
      if (storedDate === today) {
        const count = await AsyncStorage.getItem(STORAGE_KEY_TODAY_SESSIONS);
        setTodaySessions(count ? parseInt(count, 10) : 0);
      } else {
        await AsyncStorage.setItem(STORAGE_KEY_TODAY_DATE, today);
        await AsyncStorage.setItem(STORAGE_KEY_TODAY_SESSIONS, '0');
        setTodaySessions(0);
      }
    } catch {}
  };

  const incrementTodaySessions = async () => {
    const newCount = todaySessions + 1;
    setTodaySessions(newCount);
    try {
      await AsyncStorage.setItem(STORAGE_KEY_TODAY_DATE, new Date().toDateString());
      await AsyncStorage.setItem(STORAGE_KEY_TODAY_SESSIONS, String(newCount));
    } catch {}
  };

  // ─── Notifications ───────────────────────────────────────────────────────

  const setupNotifications = async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status === 'granted') {
      // No `sound` key: an Android channel then uses the phone's default
      // notification sound. A channel's `sound` must name a bundled file, so
      // 'default' was looked up as a file and logged an error.
      await Notifications.setNotificationChannelAsync('pomodoro', {
        name: 'Pomodoro Timer',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
  };

  const scheduleCompletionNotification = async (phaseLabel: string) => {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Pomodoro Timer',
        body: `${phaseLabel} completed!`,
        sound: 'default',
      },
      trigger: null,
    });
  };

  // ─── Background Handling ─────────────────────────────────────────────────

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (appStateRef.current === 'active' && nextState.match(/inactive|background/)) {
        if (isRunning) backgroundTimeRef.current = Date.now();
      } else if (appStateRef.current.match(/inactive|background/) && nextState === 'active') {
        if (backgroundTimeRef.current && isRunning) {
          const elapsed = Math.floor((Date.now() - backgroundTimeRef.current) / 1000);
          backgroundTimeRef.current = null;
          setSecondsLeft((prev) => {
            const remaining = prev - elapsed;
            if (remaining <= 0) { handleTimerComplete(); return 0; }
            return remaining;
          });
        }
      }
      appStateRef.current = nextState;
    });
    return () => subscription.remove();
  }, [isRunning, phase, consecutiveFocus, settings]);

  // ─── Timer Logic ─────────────────────────────────────────────────────────

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) { clearInterval(intervalRef.current!); handleTimerComplete(); return 0; }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [isRunning]);

  const handleTimerComplete = useCallback(async () => {
    setIsRunning(false);
    try { await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
    if (settings.soundEnabled) {
      try { await scheduleCompletionNotification(PHASE_LABELS[phase]); } catch {}
    }

    if (phase === 'focus') {
      const newConsecutive = consecutiveFocus + 1;
      setConsecutiveFocus(newConsecutive);
      await incrementTodaySessions();
      setCompletedSessions((prev) => prev + 1);

      if (newConsecutive >= settings.sessionsBeforeLongBreak) {
        setPhase('longBreak');
        setSecondsLeft(settings.longBreakDuration * 60);
        setConsecutiveFocus(0);
        if (settings.autoStartBreaks) setIsRunning(true);
      } else {
        setPhase('shortBreak');
        setSecondsLeft(settings.shortBreakDuration * 60);
        if (settings.autoStartBreaks) setIsRunning(true);
      }
    } else {
      setPhase('focus');
      setSecondsLeft(settings.focusDuration * 60);
      if (settings.autoStartPomodoro) setIsRunning(true);
    }
  }, [phase, consecutiveFocus, settings, todaySessions]);

  // ─── Controls ────────────────────────────────────────────────────────────

  const togglePlay = () => setIsRunning(!isRunning);

  const resetTimer = () => {
    setIsRunning(false);
    setPhase('focus');
    setSecondsLeft(settings.focusDuration * 60);
    setConsecutiveFocus(0);
  };

  const skipPhase = () => {
    setIsRunning(false);
    if (phase === 'focus') {
      const n = consecutiveFocus + 1;
      setConsecutiveFocus(n);
      if (n >= settings.sessionsBeforeLongBreak) {
        setPhase('longBreak'); setSecondsLeft(settings.longBreakDuration * 60); setConsecutiveFocus(0);
      } else {
        setPhase('shortBreak'); setSecondsLeft(settings.shortBreakDuration * 60);
      }
    } else {
      setPhase('focus'); setSecondsLeft(settings.focusDuration * 60);
    }
  };

  // ─── Helpers ─────────────────────────────────────────────────────────────

  const totalSeconds = (() => {
    switch (phase) {
      case 'focus': return settings.focusDuration * 60;
      case 'shortBreak': return settings.shortBreakDuration * 60;
      case 'longBreak': return settings.longBreakDuration * 60;
    }
  })();

  const progress = secondsLeft / totalSeconds;
  const strokeDashoffset = CIRCUMFERENCE * (1 - progress);
  const accent = PHASE_COLORS[phase].accent;
  const glow = PHASE_COLORS[phase].glow;

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // ─── Settings ────────────────────────────────────────────────────────────

  const updateSetting = <K extends keyof PomodoroSettings>(key: K, value: PomodoroSettings[K]) => {
    const updated = { ...settings, [key]: value };
    setSettings(updated);
    saveSettings(updated);
    if (!isRunning) {
      if (key === 'focusDuration' && phase === 'focus') setSecondsLeft((value as number) * 60);
      else if (key === 'shortBreakDuration' && phase === 'shortBreak') setSecondsLeft((value as number) * 60);
      else if (key === 'longBreakDuration' && phase === 'longBreak') setSecondsLeft((value as number) * 60);
    }
  };

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <View style={styles.root}>
      <ImageBackground
        source={backgroundImage}
        style={styles.bgImage}
        resizeMode="cover"
      >
        {/* Dark overlay for readability */}
        <LinearGradient
          colors={['rgba(0,0,0,0.75)', 'rgba(0,0,0,0.85)', 'rgba(0,0,0,0.92)']}
          style={StyleSheet.absoluteFill}
        />

        <View style={[styles.content, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Pomodoro</Text>
            <Pressable onPress={() => setShowSettings(true)} hitSlop={12} style={styles.settingsBtn}>
              <MaterialCommunityIcons name="tune-variant" size={20} color="rgba(255,255,255,0.6)" />
            </Pressable>
          </View>

          {/* Phase Tabs */}
          <View style={styles.phaseTabs}>
            {(['focus', 'shortBreak', 'longBreak'] as TimerPhase[]).map((p) => (
              <Pressable
                key={p}
                onPress={() => {
                  if (!isRunning) {
                    setPhase(p);
                    const dur = p === 'focus' ? settings.focusDuration : p === 'shortBreak' ? settings.shortBreakDuration : settings.longBreakDuration;
                    setSecondsLeft(dur * 60);
                  }
                }}
                style={[styles.phaseTab, phase === p && { backgroundColor: `${PHASE_COLORS[p].accent}18` }]}
              >
                <Text style={[styles.phaseTabText, phase === p && { color: PHASE_COLORS[p].accent }]}>
                  {PHASE_LABELS[p]}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Session Progress Dots */}
          <View style={styles.sessionDots}>
            {Array.from({ length: settings.sessionsBeforeLongBreak }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  { backgroundColor: i < consecutiveFocus ? accent : 'rgba(255,255,255,0.12)' },
                ]}
              />
            ))}
          </View>

          {/* Timer */}
          <View style={styles.timerSection}>
            <Animated.View style={[styles.timerGlow, { backgroundColor: glow }, glowStyle]} />
            <View style={styles.timerRing}>
              <Svg width={CIRCLE_SIZE} height={CIRCLE_SIZE}>
                <Circle
                  cx={CIRCLE_SIZE / 2}
                  cy={CIRCLE_SIZE / 2}
                  r={CIRCLE_RADIUS}
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth={STROKE_WIDTH}
                  fill="transparent"
                />
                <Circle
                  cx={CIRCLE_SIZE / 2}
                  cy={CIRCLE_SIZE / 2}
                  r={CIRCLE_RADIUS}
                  stroke={accent}
                  strokeWidth={STROKE_WIDTH}
                  fill="transparent"
                  strokeDasharray={`${CIRCUMFERENCE}`}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  rotation="-90"
                  origin={`${CIRCLE_SIZE / 2}, ${CIRCLE_SIZE / 2}`}
                />
              </Svg>
              <View style={styles.timerCenter}>
                <Text style={styles.timerText}>{formatTime(secondsLeft)}</Text>
                <Text style={[styles.timerPhaseHint, { color: accent }]}>{PHASE_LABELS[phase]}</Text>
              </View>
            </View>
          </View>

          {/* Controls */}
          <View style={styles.controls}>
            <Pressable onPress={resetTimer} style={styles.controlBtn} accessibilityLabel="Reset timer">
              <MaterialCommunityIcons name="restart" size={22} color="rgba(255,255,255,0.7)" />
            </Pressable>

            <Pressable onPress={togglePlay} style={[styles.playBtn, { borderColor: accent }]} accessibilityLabel={isRunning ? 'Pause' : 'Play'}>
              <MaterialCommunityIcons name={isRunning ? 'pause' : 'play'} size={32} color={accent} />
            </Pressable>

            <Pressable onPress={skipPhase} style={styles.controlBtn} accessibilityLabel="Skip phase">
              <MaterialCommunityIcons name="skip-next" size={22} color="rgba(255,255,255,0.7)" />
            </Pressable>
          </View>

          {/* Today's Sessions */}
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{todaySessions}</Text>
              <Text style={styles.statLabel}>Sessions today</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{todaySessions * settings.focusDuration}m</Text>
              <Text style={styles.statLabel}>Focus time</Text>
            </View>
          </View>
        </View>
      </ImageBackground>

      {/* Settings Modal */}
      <SettingsModal visible={showSettings} settings={settings} onClose={() => setShowSettings(false)} onUpdate={updateSetting} />
    </View>
  );
}


// ─── Settings Modal Component ────────────────────────────────────────────────

interface SettingsModalProps {
  visible: boolean;
  settings: PomodoroSettings;
  onClose: () => void;
  onUpdate: <K extends keyof PomodoroSettings>(key: K, value: PomodoroSettings[K]) => void;
}

function SettingsModal({ visible, settings, onClose, onUpdate }: SettingsModalProps) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Settings</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <MaterialCommunityIcons name="close" size={24} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionLabel}>Durations (minutes)</Text>
            <DurationRow label="Focus" value={settings.focusDuration} onChange={(v) => onUpdate('focusDuration', v)} min={1} max={120} />
            <DurationRow label="Short Break" value={settings.shortBreakDuration} onChange={(v) => onUpdate('shortBreakDuration', v)} min={1} max={30} />
            <DurationRow label="Long Break" value={settings.longBreakDuration} onChange={(v) => onUpdate('longBreakDuration', v)} min={1} max={60} />
            <DurationRow label="Sessions before Long Break" value={settings.sessionsBeforeLongBreak} onChange={(v) => onUpdate('sessionsBeforeLongBreak', v)} min={2} max={10} />

            <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>Behavior</Text>
            <ToggleRow label="Auto-start breaks" value={settings.autoStartBreaks} onChange={(v) => onUpdate('autoStartBreaks', v)} />
            <ToggleRow label="Auto-start next focus" value={settings.autoStartPomodoro} onChange={(v) => onUpdate('autoStartPomodoro', v)} />
            <ToggleRow label="Sound enabled" value={settings.soundEnabled} onChange={(v) => onUpdate('soundEnabled', v)} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ─── Duration Row ────────────────────────────────────────────────────────────

function DurationRow({ label, value, onChange, min, max }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number }) {
  return (
    <View style={styles.settingRow}>
      <Text style={styles.settingLabel}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable onPress={() => onChange(Math.max(min, value - 1))} style={styles.stepperBtn}>
          <MaterialCommunityIcons name="minus" size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.stepperValue}>{value}</Text>
        <Pressable onPress={() => onChange(Math.min(max, value + 1))} style={styles.stepperBtn}>
          <MaterialCommunityIcons name="plus" size={16} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

// ─── Toggle Row ──────────────────────────────────────────────────────────────

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable style={styles.settingRow} onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <Text style={styles.settingLabel}>{label}</Text>
      <View style={[styles.toggle, { backgroundColor: value ? colors.primary : 'rgba(255,255,255,0.1)' }]}>
        <View style={[styles.toggleKnob, { transform: [{ translateX: value ? 18 : 2 }] }]} />
      </View>
    </Pressable>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
  bgImage: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    justifyContent: 'space-between',
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 22,
    color: colors.text,
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },

  // Phase Tabs
  phaseTabs: {
    flexDirection: 'row',
    alignSelf: 'center',
    gap: spacing.xs,
    padding: 4,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  phaseTab: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 12,
  },
  phaseTabText: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
    color: 'rgba(255,255,255,0.4)',
  },

  // Session Dots
  sessionDots: {
    flexDirection: 'row',
    alignSelf: 'center',
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  // Timer
  timerSection: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerGlow: {
    position: 'absolute',
    width: CIRCLE_SIZE + 60,
    height: CIRCLE_SIZE + 60,
    borderRadius: 999,
  },
  timerRing: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerCenter: {
    position: 'absolute',
    alignItems: 'center',
    gap: 4,
  },
  timerText: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 52,
    color: colors.text,
    letterSpacing: 2,
  },
  timerPhaseHint: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  // Controls
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxl,
  },
  controlBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  playBtn: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 2,
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.03)',
    gap: spacing.lg,
  },
  statCard: {
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 20,
    color: colors.text,
  },
  statLabel: {
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
    color: 'rgba(255,255,255,0.4)',
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#111318',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
    maxHeight: '75%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  modalTitle: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 20,
    color: colors.text,
  },
  sectionLabel: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
    color: 'rgba(255,255,255,0.4)',
    marginBottom: spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  settingLabel: {
    fontFamily: 'Poppins_400Regular',
    fontSize: 14,
    color: colors.text,
    flex: 1,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  stepperBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperValue: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
    color: colors.text,
    minWidth: 28,
    textAlign: 'center',
  },
  toggle: {
    width: 44,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
  },
  toggleKnob: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFF',
  },
});
