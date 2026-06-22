import { useState } from 'react';
import { Modal, Pressable, View, StyleSheet, ImageBackground, TextInput } from 'react-native';
import { GestureHandlerRootView, ScrollView } from 'react-native-gesture-handler';
import { Text, Button } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ProgressRing } from '../ProgressRing';
import { StepHistoryChart } from '../StepHistoryChart';
import { colors, radius, spacing } from '../../constants/theme';
import type { StepRecord } from '../../services/healthConnect';

const stepImg = require('../../../assets/step.png');

type StepsModalProps = {
  visible: boolean;
  onClose: () => void;
  steps: number;
  stepGoal: number;
  distanceKm: number;
  caloriesFromSteps: number;
  stepHistory: StepRecord[];
  historyLoading: boolean;
  onToggleDays: (days: number) => void;
  onSaveGoal: (goal: number) => void;
};

export function StepsModal({
  visible,
  onClose,
  steps,
  stepGoal,
  distanceKm,
  caloriesFromSteps,
  stepHistory,
  historyLoading,
  onToggleDays,
  onSaveGoal,
}: StepsModalProps) {
  const [goalInput, setGoalInput] = useState(stepGoal.toString());

  const handleSaveGoal = () => {
    const val = parseInt(goalInput, 10);
    if (!isNaN(val) && val > 0) onSaveGoal(val);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.container} onPress={(e) => e.stopPropagation()}>
          <ImageBackground source={stepImg} style={styles.bgImage} imageStyle={styles.bgImageStyle} resizeMode="cover">
            <LinearGradient colors={['rgba(0,0,0,0.4)', 'rgba(12,16,22,0.8)', colors.background]} locations={[0, 0.35, 0.65]} style={styles.bgVignette} />
          </ImageBackground>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>Steps</Text>
              <Pressable onPress={onClose} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            {/* Ring + Stats */}
            <View style={styles.mainRow}>
              <ProgressRing current={steps} goal={stepGoal} size={100} strokeWidth={10} accent={colors.primary} label={`${steps.toLocaleString()}`} />
              <View style={styles.statsCol}>
                <View style={styles.statRow}>
                  <MaterialCommunityIcons name="map-marker-distance" size={14} color={colors.primary} />
                  <Text style={styles.statText}>{distanceKm.toFixed(2)} km</Text>
                </View>
                <View style={styles.statRow}>
                  <MaterialCommunityIcons name="fire" size={14} color={colors.secondary} />
                  <Text style={styles.statText}>{caloriesFromSteps} kcal burned</Text>
                </View>
                <View style={styles.statRow}>
                  <MaterialCommunityIcons name="flag-checkered" size={14} color={colors.mutedText} />
                  <Text style={styles.statText}>{stepGoal.toLocaleString()} goal</Text>
                </View>
              </View>
            </View>

            {/* Step History Chart */}
            <StepHistoryChart
              history={stepHistory}
              stepGoal={stepGoal}
              loading={historyLoading}
              onToggleDays={onToggleDays}
            />

            {/* Inline Goal Setter */}
            <View style={styles.goalRow}>
              <Text style={styles.goalLabel}>Daily Goal</Text>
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
  goalBtnLabel: { fontSize: 12 },
});
