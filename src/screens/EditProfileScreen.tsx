import { useEffect, useMemo, useState, useRef } from 'react';
import { Alert, Pressable, StyleSheet, View, ActivityIndicator, ScrollView, Keyboard, Platform } from 'react-native';
import { Text, TextInput, SegmentedButtons, Avatar } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { Paths, File as ExpoFile, Directory } from 'expo-file-system';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { ChoiceChips } from '../components/onboarding/fields';
import {
  ACTIVITY_LEVELS,
  GENDERS,
  GOALS,
  HEALTH_NOTES,
  MEMORY_QUESTIONS,
  answerToMemoryValue,
  memoryValueToAnswer,
} from '../constants/profileOptions';
import { colors, radius, spacing } from '../constants/theme';
import { getUserMemories, getUserProfile, saveUserMemories, saveUserProfile } from '../services/offlineDatabase';
import { useUserStore } from '../store/useUserStore';

// ─── Persistent Image Helper ──────────────────────────────────────────────────

async function persistProfileImage(tempUri: string): Promise<string> {
  const profileDir = new Directory(Paths.document, 'profile');
  if (!profileDir.exists) {
    profileDir.create();
  }
  const destFile = new ExpoFile(profileDir, 'avatar.jpg');
  if (destFile.exists) {
    destFile.delete();
  }
  const sourceFile = new ExpoFile(tempUri);
  sourceFile.copy(destFile);
  return destFile.uri;
}

// ─── EditProfileScreen ────────────────────────────────────────────────────────

export function EditProfileScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const setFromProfile = useUserStore((s) => s.setFromProfile);
  const scrollRef = useRef<ScrollView>(null);

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('male');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [unitSystem, setUnitSystem] = useState('metric');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [activityLevel, setActivityLevel] = useState('moderate');
  const [goal, setGoal] = useState('stay_healthy');
  // What the AI coach remembers: answer ids per question, plus free-text health notes.
  const [memoryAnswers, setMemoryAnswers] = useState<Record<string, string[]>>({});
  const [healthNotes, setHealthNotes] = useState('');
  const [stepGoal, setStepGoal] = useState('');
  const [calorieGoal, setCalorieGoal] = useState('');
  const [proteinGoal, setProteinGoal] = useState('');
  const [sleepGoal, setSleepGoal] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const [profile, memories] = await Promise.all([getUserProfile(), getUserMemories().catch(() => [])]);
        if (!mounted || !profile) return;
        const memoryByKey = Object.fromEntries(memories.map((m) => [m.key, m.value]));
        setMemoryAnswers(
          Object.fromEntries(MEMORY_QUESTIONS.map((q) => [q.key, memoryValueToAnswer(q, memoryByKey[q.key])])),
        );
        setHealthNotes(memoryByKey[HEALTH_NOTES.key] ?? '');
        setName(profile.name || '');
        setAge(profile.age ? String(profile.age) : '');
        setGender(profile.gender || 'male');
        setUnitSystem(profile.unitSystem || 'metric');
        setHeight(profile.height ? String(profile.height) : '');
        setWeight(profile.weight ? String(profile.weight) : '');
        setActivityLevel(profile.activityLevel);
        setGoal(profile.goal);
        setImageUri(profile.imageUri || null);
        setStepGoal(profile.stepGoal ? String(profile.stepGoal) : '');
        setCalorieGoal(profile.calorieGoal ? String(profile.calorieGoal) : '');
        setProteinGoal(profile.proteinGoal ? String(profile.proteinGoal) : '');
        setSleepGoal(profile.sleepGoal ? String(profile.sleepGoal) : '');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => { mounted = false; };
  }, []);

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled) {
        const persistedUri = await persistProfileImage(result.assets[0].uri);
        setImageUri(persistedUri);
      }
    } catch {
      Alert.alert('Error', 'Could not open image picker.');
    }
  };

  const canSave = useMemo(() => {
    return name.trim().length > 0 && Number(age) > 0 && Number(height) > 0 && Number(weight) > 0;
  }, [age, height, name, weight]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const profile = {
        name: name.trim(),
        age: Number(age),
        gender,
        unitSystem,
        height: Number(height),
        weight: Number(weight),
        activityLevel,
        goal,
        imageUri,
        isProfileComplete: true,
        stepGoal: Number(stepGoal) || 0,
        calorieGoal: Number(calorieGoal) || 0,
        proteinGoal: Number(proteinGoal) || 0,
        sleepGoal: Number(sleepGoal) || 0,
      };
      await saveUserProfile(profile);
      await saveUserMemories([
        ...MEMORY_QUESTIONS.map((q) => ({
          key: q.key,
          label: q.label,
          value: answerToMemoryValue(q, memoryAnswers[q.key] ?? []),
        })),
        { key: HEALTH_NOTES.key, label: HEALTH_NOTES.label, value: healthNotes },
      ]);
      // Updates the dashboard greeting, avatar and goals straight away.
      setFromProfile(profile);
      Alert.alert('Saved', 'Profile updated successfully.');
      navigation.goBack();
    } catch {
      Alert.alert('Error', 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const heightAffix = unitSystem === 'metric' ? 'cm' : 'in';
  const weightAffix = unitSystem === 'metric' ? 'kg' : 'lbs';

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Edit Profile</Text>
        <Pressable
          onPress={handleSave}
          disabled={!canSave || saving}
          style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.7 }, (!canSave || saving) && { opacity: 0.4 }]}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.saveBtnText}>Save</Text>
          )}
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 300 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {/* Avatar */}
        <Pressable onPress={pickImage} style={styles.avatarSection}>
          {imageUri ? (
            <Avatar.Image size={80} source={{ uri: imageUri }} style={styles.avatar} />
          ) : (
            <Avatar.Text
              size={80}
              label={name ? name.substring(0, 2).toUpperCase() : 'ME'}
              style={[styles.avatar, { backgroundColor: `${colors.primary}20` }]}
              color={colors.primary}
            />
          )}
          <Text style={styles.changePhotoText}>Change Photo</Text>
        </Pressable>

        {/* Basic Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Basic Info</Text>
          <TextInput
            mode="outlined" label="Name" value={name} onChangeText={setName}
            style={styles.input} outlineStyle={styles.outline} textColor={colors.text} dense
          />
          <View style={styles.row}>
            <TextInput
              mode="outlined" label="Age" value={age}
              onChangeText={(v) => setAge(v.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              style={[styles.input, { flex: 1 }]} outlineStyle={styles.outline} textColor={colors.text}
              right={<TextInput.Affix text="yr" />} dense
            />
          </View>
          <Text style={styles.label}>Gender</Text>
          <ChoiceChips
            options={GENDERS}
            selected={[gender]}
            onChange={(ids) => ids[0] && setGender(ids[0])}
          />
        </View>

        {/* Body Metrics */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Body Metrics</Text>
          <SegmentedButtons
            value={unitSystem} onValueChange={setUnitSystem} density="small"
            buttons={[
              { value: 'metric', label: 'Metric' },
              { value: 'imperial', label: 'Imperial' },
            ]}
          />
          <View style={styles.row}>
            <TextInput
              mode="outlined" label="Height" value={height}
              onChangeText={(v) => setHeight(v.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              style={[styles.input, { flex: 1 }]} outlineStyle={styles.outline} textColor={colors.text}
              right={<TextInput.Affix text={heightAffix} />} dense
            />
            <TextInput
              mode="outlined" label="Weight" value={weight}
              onChangeText={(v) => setWeight(v.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              style={[styles.input, { flex: 1 }]} outlineStyle={styles.outline} textColor={colors.text}
              right={<TextInput.Affix text={weightAffix} />} dense
            />
          </View>
        </View>

        {/* Goals */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Fitness Goals</Text>
          <Text style={styles.label}>Focus</Text>
          <ChoiceChips options={GOALS} selected={[goal]} onChange={(ids) => ids[0] && setGoal(ids[0])} />
          <Text style={styles.label}>Activity Level</Text>
          <ChoiceChips
            options={ACTIVITY_LEVELS}
            selected={[activityLevel]}
            onChange={(ids) => ids[0] && setActivityLevel(ids[0])}
          />
        </View>

        {/* What the AI coach remembers */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About You</Text>
          <Text style={styles.sectionHint}>Your AI coach uses these to personalise meals, workouts and sleep tips.</Text>
          {MEMORY_QUESTIONS.map((question) => (
            <View key={question.key} style={styles.memoryQuestion}>
              <Text style={styles.label}>{question.label}</Text>
              <ChoiceChips
                options={question.options}
                selected={memoryAnswers[question.key] ?? []}
                multi={question.multi}
                onChange={(ids) => setMemoryAnswers((current) => ({ ...current, [question.key]: ids }))}
              />
            </View>
          ))}
          <TextInput
            mode="outlined"
            label="Health notes (optional)"
            value={healthNotes}
            onChangeText={setHealthNotes}
            placeholder="e.g. knee pain, lactose intolerance"
            multiline
            maxLength={300}
            style={styles.input}
            outlineStyle={styles.outline}
            textColor={colors.text}
          />
        </View>

        {/* Daily Targets */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily Targets</Text>
          <View style={styles.row}>
            <TextInput
              mode="outlined" label="Steps" value={stepGoal}
              onChangeText={(v) => setStepGoal(v.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              style={[styles.input, { flex: 1 }]} outlineStyle={styles.outline} textColor={colors.text} dense
            />
            <TextInput
              mode="outlined" label="Calories" value={calorieGoal}
              onChangeText={(v) => setCalorieGoal(v.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              style={[styles.input, { flex: 1 }]} outlineStyle={styles.outline} textColor={colors.text}
              right={<TextInput.Affix text="kcal" />} dense
            />
          </View>
          <View style={styles.row}>
            <TextInput
              mode="outlined" label="Protein" value={proteinGoal}
              onChangeText={(v) => setProteinGoal(v.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              style={[styles.input, { flex: 1 }]} outlineStyle={styles.outline} textColor={colors.text}
              right={<TextInput.Affix text="g" />} dense
            />
            <TextInput
              mode="outlined" label="Sleep" value={sleepGoal}
              onChangeText={(v) => setSleepGoal(v.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              style={[styles.input, { flex: 1 }]} outlineStyle={styles.outline} textColor={colors.text}
              right={<TextInput.Affix text="hr" />} dense
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingWrap: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontFamily: 'Poppins_700Bold',
    color: colors.text,
  },
  saveBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  saveBtnText: {
    color: colors.background,
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  avatarSection: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatar: {
    borderWidth: 2,
    borderColor: colors.card,
  },
  changePhotoText: {
    color: colors.primary,
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  section: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
  },
  label: {
    color: colors.mutedText,
    fontSize: 12,
    // Poppins_500Medium is not loaded in App.tsx, so it fell back to the system font.
    fontFamily: 'Poppins_600SemiBold',
    marginTop: spacing.xs,
  },
  sectionHint: {
    color: colors.mutedText,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: 'Poppins_400Regular',
  },
  memoryQuestion: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    fontSize: 14,
  },
  outline: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
