import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Constants from 'expo-constants';
import { useCallback, useState, type ComponentProps } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Avatar, Text } from 'react-native-paper';

import { ScreenContainer } from '../components/ScreenContainer';
import { ACTIVITY_LEVELS, GOALS, labelFor } from '../constants/profileOptions';
import { colors, radius, spacing } from '../constants/theme';
import { useStepTracker } from '../hooks/useStepTracker';
import type { RootStackParamList } from '../navigation/types';
import { getUserMemories, getUserProfile, saveUserMemories, type UserMemoryEntry } from '../services/offlineDatabase';
import { useUserStore } from '../store/useUserStore';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { WATER_GOAL_GLASSES } from '../utils/today';

type NavProp = NativeStackNavigationProp<RootStackParamList>;
type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Facts the chat saved with "remember" can be removed here; onboarding answers are edited in Edit profile. */
const isFromChat = (memory: UserMemoryEntry) => memory.key.startsWith('chat_');

/** WHO adult ranges, in neutral words. */
function bmiRange(bmi: number) {
  if (bmi < 18.5) return 'Below healthy range';
  if (bmi < 25) return 'Healthy range';
  return 'Above healthy range';
}

/** You: your details, your goals, what the coach remembers, and settings. Activity and workouts live on Home and in the Gym. */
export function ProfileScreen() {
  const navigation = useNavigation<NavProp>();
  const user = useUserStore((s) => s.user);
  const workoutCount = useWorkoutStore((s) => s.sessions.length);
  const health = useStepTracker(7);

  const [profile, setProfile] = useState<Awaited<ReturnType<typeof getUserProfile>>>(null);
  const [memories, setMemories] = useState<UserMemoryEntry[]>([]);

  // Reload after Edit profile or a chat that saved something.
  const load = useCallback(() => {
    let active = true;
    Promise.all([getUserProfile(), getUserMemories().catch(() => [])]).then(([p, m]) => {
      if (!active) return;
      setProfile(p);
      setMemories(m);
    });
    return () => {
      active = false;
    };
  }, []);
  useFocusEffect(load);

  const name = profile?.name || 'You';
  const unitSystem = profile?.unitSystem || 'metric';
  const metric = unitSystem === 'metric';
  const heightVal = profile?.height || 0;
  const weightVal = profile?.weight || 0;
  const bmi = heightVal && weightVal ? (metric ? weightVal : weightVal * 0.453592) / ((metric ? heightVal : heightVal * 2.54) / 100) ** 2 : null;
  const goal = GOALS.find((g) => g.id === profile?.goal);
  const meta = [
    profile?.age ? `${profile.age} yrs` : null,
    profile?.gender ? profile.gender.charAt(0).toUpperCase() + profile.gender.slice(1) : null,
    heightVal ? `${heightVal} ${metric ? 'cm' : 'in'}` : null,
  ].filter(Boolean);

  const forget = (memory: UserMemoryEntry) => {
    Alert.alert('Forget this?', `Vyana AI will no longer use: "${memory.value}"`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Forget',
        style: 'destructive',
        onPress: async () => {
          await saveUserMemories([{ ...memory, value: '' }]);
          setMemories((current) => current.filter((m) => m.key !== memory.key));
        },
      },
    ]);
  };

  const healthText = health.connected
    ? 'Connected: steps, calories and distance'
    : health.healthConnectStatus === 'not_installed'
      ? 'Install Health Connect to track steps'
      : health.healthConnectStatus === 'not_supported' || health.healthConnectStatus === 'not_android' || Platform.OS !== 'android'
        ? 'Not available on this phone'
        : 'Not connected';
  const healthAction = health.connected
    ? { label: 'Manage', run: () => void health.openSettings() }
    : health.healthConnectStatus === 'not_installed'
      ? { label: 'Install', run: () => void health.installHealthConnect() }
      : Platform.OS === 'android' && health.healthConnectStatus !== 'not_supported'
        ? { label: health.connecting ? 'Connecting…' : 'Connect', run: () => void health.connect() }
        : null;

  return (
    <ScreenContainer>
      {/* ─── You ─── */}
      <View style={styles.header}>
        <Pressable onPress={() => navigation.navigate('EditProfile')} style={styles.avatarRing} accessibilityRole="button" accessibilityLabel="Edit profile">
          {profile?.imageUri ? (
            <Avatar.Image size={90} source={{ uri: profile.imageUri }} />
          ) : (
            <Avatar.Text size={90} label={name.substring(0, 2).toUpperCase()} style={{ backgroundColor: `${colors.primary}18` }} color={colors.primary} />
          )}
        </Pressable>
        <Text style={styles.name}>{name}</Text>
        {meta.length ? <Text style={styles.meta}>{meta.join('  •  ')}</Text> : null}
        {goal ? (
          <View style={[styles.goalChip, { borderColor: `${goal.color}55`, backgroundColor: `${goal.color}14` }]}>
            <MaterialCommunityIcons name={goal.icon as IconName} size={14} color={goal.color} />
            <Text style={[styles.goalChipText, { color: goal.color }]}>{goal.label}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.statsRow}>
        <Stat value={weightVal ? String(weightVal) : '--'} label={metric ? 'kg' : 'lbs'} />
        <View style={styles.statDivider} />
        <Stat value={bmi ? bmi.toFixed(1) : '--'} label={bmi ? `BMI · ${bmiRange(bmi)}` : 'BMI'} />
        <View style={styles.statDivider} />
        <Stat value={labelFor(ACTIVITY_LEVELS, profile?.activityLevel) || '--'} label="Activity" small />
      </View>

      {/* ─── Goals ─── */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Daily goals</Text>
          <Pressable onPress={() => navigation.navigate('EditProfile')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Change goals">
            <Text style={styles.link}>Change</Text>
          </Pressable>
        </View>
        <View style={styles.goalsGrid}>
          <Goal icon="shoe-print" label="Steps" value={user?.stepGoal ? user.stepGoal.toLocaleString() : '—'} />
          <Goal icon="fire" label="Calories burned" value={user?.calorieGoal ? `${user.calorieGoal.toLocaleString()} kcal` : '—'} />
          <Goal icon="food-drumstick" label="Protein" value={user?.proteinGoal ? `${user.proteinGoal} g` : '—'} />
          <Goal icon="power-sleep" label="Sleep" value={user?.sleepGoal ? `${user.sleepGoal} h` : '—'} />
          <Goal icon="cup-water" label="Water" value={`${WATER_GOAL_GLASSES} glasses`} />
        </View>
      </View>

      {/* ─── What the coach remembers ─── */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>What Vyana AI knows about you</Text>
          <Pressable onPress={() => navigation.navigate('EditProfile')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Edit your answers">
            <Text style={styles.link}>Edit</Text>
          </Pressable>
        </View>
        {memories.length === 0 ? (
          <Text style={styles.muted}>Nothing yet. Tell Vyana AI about your diet, an injury or what you like, and it will remember.</Text>
        ) : (
          memories.map((memory) => (
            <View key={memory.key} style={styles.memoryRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.memoryLabel}>{isFromChat(memory) ? 'From a chat' : memory.label}</Text>
                <Text style={styles.memoryValue}>{memory.value}</Text>
              </View>
              {isFromChat(memory) ? (
                <Pressable onPress={() => forget(memory)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Forget: ${memory.value}`}>
                  <MaterialCommunityIcons name="close-circle-outline" size={20} color={colors.mutedText} />
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </View>

      {/* ─── Settings and data ─── */}
      <View style={[styles.section, styles.listSection]}>
        <Row icon="heart-pulse" iconColor={colors.success} title="Health Connect" subtitle={healthText} action={healthAction} />
        <Row icon="chat-processing-outline" title="Chat history" subtitle="Your past conversations with Vyana AI" onPress={() => navigation.navigate('ChatHistory')} />
        <Row
          icon="dumbbell"
          title="Workout history"
          subtitle={workoutCount === 0 ? 'No workouts yet' : `${workoutCount} workout${workoutCount === 1 ? '' : 's'} · progress is in the Gym`}
          onPress={() => navigation.navigate('SavedWorkouts', { mode: 'history' })}
        />
        <Row icon="account-edit-outline" title="Edit profile" subtitle="Details, goals, diet and health notes" onPress={() => navigation.navigate('EditProfile')} last />
      </View>

      <View style={styles.privacy}>
        <MaterialCommunityIcons name="shield-lock-outline" size={16} color={colors.mutedText} />
        <Text style={styles.privacyText}>
          Your data is saved only on this phone: no account, no cloud. To answer, Vyana AI sends your message with a summary of your profile and
          recent activity to its AI service. Weather sends your location to Open-Meteo.
        </Text>
      </View>
      <Text style={styles.version}>Vyana {Constants.expoConfig?.version ?? ''}</Text>
    </ScreenContainer>
  );
}

function Stat({ value, label, small = false }: { value: string; label: string; small?: boolean }) {
  return (
    <View style={styles.statItem}>
      <Text style={[styles.statValue, small && styles.statValueSmall]} numberOfLines={small ? 2 : 1} adjustsFontSizeToFit={!small}>
        {value}
      </Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function Goal({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={styles.goal}>
      <MaterialCommunityIcons name={icon} size={16} color={colors.primary} />
      <Text style={styles.goalValue}>{value}</Text>
      <Text style={styles.goalLabel}>{label}</Text>
    </View>
  );
}

function Row({
  icon,
  iconColor = colors.primary,
  title,
  subtitle,
  onPress,
  action,
  last = false,
}: {
  icon: IconName;
  iconColor?: string;
  title: string;
  subtitle: string;
  onPress?: () => void;
  action?: { label: string; run: () => void } | null;
  last?: boolean;
}) {
  const content = (
    <>
      <View style={[styles.rowIcon, { backgroundColor: `${iconColor}18` }]}>
        <MaterialCommunityIcons name={icon} size={18} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSubtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
      {action ? (
        <Pressable style={styles.rowButton} onPress={action.run} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${action.label} ${title}`}>
          <Text style={styles.rowButtonText}>{action.label}</Text>
        </Pressable>
      ) : onPress ? (
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.mutedText} />
      ) : null}
    </>
  );
  return onPress ? (
    <Pressable style={({ pressed }) => [styles.row, !last && styles.rowBorder, pressed && { opacity: 0.7 }]} onPress={onPress} accessibilityRole="button" accessibilityLabel={title}>
      {content}
    </Pressable>
  ) : (
    <View style={[styles.row, !last && styles.rowBorder]}>{content}</View>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    gap: 6,
    paddingTop: spacing.md,
  },
  avatarRing: {
    width: 98,
    height: 98,
    borderRadius: 49,
    borderWidth: 3,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  name: {
    fontSize: 22,
    fontFamily: 'Poppins_700Bold',
    color: colors.text,
    marginTop: spacing.sm,
  },
  meta: {
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    color: colors.mutedText,
  },
  goalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  goalChipText: {
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  statValue: {
    color: colors.text,
    fontSize: 18,
    fontFamily: 'Poppins_700Bold',
  },
  statValueSmall: {
    fontSize: 12,
    lineHeight: 15,
    textAlign: 'center',
  },
  statLabel: {
    color: colors.mutedText,
    fontSize: 10,
    fontFamily: 'Poppins_400Regular',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: colors.border,
  },
  section: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  listSection: {
    paddingVertical: spacing.xs,
    gap: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
  link: {
    color: colors.primary,
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  muted: {
    color: colors.mutedText,
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
  },
  goalsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  goal: {
    flexBasis: '30%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  goalValue: {
    color: colors.text,
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  goalLabel: {
    color: colors.mutedText,
    fontSize: 10,
    fontFamily: 'Poppins_400Regular',
  },
  memoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  memoryLabel: {
    color: colors.mutedText,
    fontSize: 11,
    fontFamily: 'Poppins_500Medium',
  },
  memoryValue: {
    color: colors.text,
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
  rowSubtitle: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  rowButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: `${colors.primary}55`,
    backgroundColor: `${colors.primary}14`,
  },
  rowButtonText: {
    color: colors.primary,
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  privacy: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  privacyText: {
    flex: 1,
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
    lineHeight: 18,
  },
  version: {
    color: 'rgba(107,114,128,0.6)',
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
});
