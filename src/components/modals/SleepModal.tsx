import { useState } from 'react';
import { Modal, Pressable, View, TextInput, StyleSheet, ImageBackground, Alert } from 'react-native';
import { GestureHandlerRootView, ScrollView } from 'react-native-gesture-handler';
import { Text, Button } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ProgressRing } from '../ProgressRing';
import { colors, radius, spacing } from '../../constants/theme';
import type { SleepLogEntry } from '../../services/offlineDatabase';

const sleepImg = require('../../../assets/sleep.png');

type SleepModalProps = {
  visible: boolean;
  onClose: () => void;
  sleepHours: number;
  sleepGoal: number;
  sleepLogs: SleepLogEntry[];
  onLogSleep: (hours: number) => void;
  onDeleteLog: (id: number) => void;
  onSaveGoal: (goal: number) => void;
};

export function SleepModal({
  visible,
  onClose,
  sleepHours,
  sleepGoal,
  sleepLogs,
  onLogSleep,
  onDeleteLog,
  onSaveGoal,
}: SleepModalProps) {
  const [sleepInput, setSleepInput] = useState('');
  const [goalInput, setGoalInput] = useState(sleepGoal.toString());

  const remaining = Math.max(0, 24 - sleepHours);

  const handleLog = () => {
    const parsed = parseFloat(sleepInput);
    if (isNaN(parsed) || parsed <= 0) return;

    if (sleepHours + parsed > 24) {
      Alert.alert('Limit Reached', `You can only log up to ${remaining.toFixed(1)} more hours today (24h max).`);
      return;
    }

    onLogSleep(parsed);
    setSleepInput('');
  };

  const handleDelete = (log: SleepLogEntry) => {
    Alert.alert('Delete Log', `Remove ${log.sleep_hours}h entry?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDeleteLog(log.id) },
    ]);
  };

  const handleSaveGoal = () => {
    const val = parseFloat(goalInput);
    if (!isNaN(val) && val > 0) onSaveGoal(val);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.container} onPress={(e) => e.stopPropagation()}>
          <ImageBackground source={sleepImg} style={styles.bgImage} imageStyle={styles.bgImageStyle} resizeMode="cover">
            <LinearGradient colors={['rgba(0,0,0,0.4)', 'rgba(12,16,22,0.8)', colors.background]} locations={[0, 0.35, 0.65]} style={styles.bgVignette} />
          </ImageBackground>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>Sleep</Text>
              <Pressable onPress={onClose} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            {/* Ring + Info */}
            <View style={styles.mainRow}>
              <ProgressRing current={sleepHours} goal={sleepGoal} size={100} strokeWidth={10} accent={colors.secondary} label={`${sleepHours}h`} />
              <View style={styles.statsCol}>
                <View style={styles.statRow}>
                  <MaterialCommunityIcons name="target" size={14} color={colors.secondary} />
                  <Text style={styles.statText}>Goal: {sleepGoal}h</Text>
                </View>
                <View style={styles.statRow}>
                  <MaterialCommunityIcons name="moon-waning-crescent" size={14} color={colors.primary} />
                  <Text style={styles.statText}>Logged: {sleepHours}h / 24h</Text>
                </View>
                <View style={styles.statRow}>
                  <MaterialCommunityIcons name="clock-outline" size={14} color={colors.mutedText} />
                  <Text style={styles.statText}>Remaining: {remaining.toFixed(1)}h</Text>
                </View>
              </View>
            </View>

            {/* Log Sleep */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Log Sleep (max {remaining.toFixed(1)}h left)</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  value={sleepInput}
                  onChangeText={setSleepInput}
                  keyboardType="decimal-pad"
                  placeholder="Hours"
                  placeholderTextColor={colors.mutedText}
                />
                <Button mode="contained" onPress={handleLog} compact style={styles.actionBtn} labelStyle={styles.btnLabel}>
                  Log
                </Button>
              </View>
            </View>

            {/* Today's Logs */}
            {sleepLogs.length > 0 && (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Today's Logs</Text>
                {sleepLogs.map((log) => (
                  <View key={log.id} style={styles.logRow}>
                    <MaterialCommunityIcons name="sleep" size={14} color={colors.secondary} />
                    <Text style={styles.logText}>{log.sleep_hours}h</Text>
                    <Text style={styles.logTime}>
                      {new Date(log.logged_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                    <Pressable onPress={() => handleDelete(log)} style={styles.deleteBtn}>
                      <MaterialCommunityIcons name="trash-can-outline" size={16} color={colors.danger} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            {/* Goal Setter */}
            <View style={styles.goalRow}>
              <Text style={styles.goalLabel}>Daily Goal</Text>
              <TextInput
                style={styles.goalInput}
                value={goalInput}
                onChangeText={setGoalInput}
                keyboardType="decimal-pad"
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
  actionBtn: { backgroundColor: colors.secondary, borderRadius: radius.sm },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  logText: { color: colors.text, fontSize: 14, fontFamily: 'Poppins_600SemiBold' },
  logTime: { flex: 1, color: colors.mutedText, fontSize: 11 },
  deleteBtn: { padding: spacing.xs },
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
  goalBtn: { backgroundColor: colors.secondary, borderRadius: radius.sm },
  btnLabel: { fontSize: 12 },
});
