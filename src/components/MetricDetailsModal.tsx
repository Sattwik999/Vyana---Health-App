import React, { useState, useEffect } from 'react';
import { Modal, View, StyleSheet, Pressable, TextInput, Dimensions } from 'react-native';
import { Text, Button, Card } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../constants/theme';

interface MetricDetailsModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  unit: string;
  currentGoal: number;
  historyData: { day: string; value: number }[];
  accentColor?: string;
  onSaveGoal: (newGoal: number) => void;
}

export function MetricDetailsModal({
  visible,
  onClose,
  title,
  unit,
  currentGoal,
  historyData,
  accentColor = colors.primary,
  onSaveGoal,
}: MetricDetailsModalProps) {
  const [goalInput, setGoalInput] = useState(currentGoal.toString());

  // Reset input when modal opens or goal changes
  useEffect(() => {
    setGoalInput(currentGoal.toString());
  }, [currentGoal, visible]);

  const handleSave = () => {
    const numericGoal = parseInt(goalInput.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(numericGoal) && numericGoal > 0) {
      onSaveGoal(numericGoal);
      onClose();
    }
  };

  // Calculate 7-day average
  const total = historyData.reduce((sum, item) => sum + item.value, 0);
  const average = Math.round(total / (historyData.length || 1));
  const maxHistoryValue = Math.max(...historyData.map((d) => d.value), currentGoal);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.modalContainer} onPress={(e) => e.stopPropagation()}>
          
          <View style={styles.header}>
            <Text variant="titleLarge" style={styles.title}>{title} Insights</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <MaterialCommunityIcons name="close" size={24} color={colors.text} />
            </Pressable>
          </View>

          {/* 7-Day Graph Area */}
          <Card style={styles.chartCard} mode="contained">
            <Text variant="labelLarge" style={styles.chartTitle}>Past 7 Days</Text>
            <View style={styles.chartContainer}>
              {historyData.map((data, index) => {
                const heightPercentage = maxHistoryValue > 0 ? (data.value / maxHistoryValue) * 100 : 0;
                return (
                  <View key={index} style={styles.barColumn}>
                    <View style={styles.barBackground}>
                      <View 
                        style={[styles.barFill, { height: `${heightPercentage}%`, backgroundColor: accentColor }]} 
                      />
                    </View>
                    <Text style={styles.dayLabel}>{data.day}</Text>
                  </View>
                );
              })}
            </View>
            <View style={styles.averageRow}>
              <MaterialCommunityIcons name="chart-bell-curve-cumulative" size={16} color={colors.mutedText} />
              <Text style={styles.averageText}>
                7-Day Average: <Text style={{ color: accentColor, fontWeight: 'bold' }}>{average.toLocaleString()} {unit}</Text>
              </Text>
            </View>
          </Card>

          {/* Goal Setting Area */}
          <Text variant="titleMedium" style={styles.sectionTitle}>Set Daily Goal</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={[styles.input, { borderColor: `${accentColor}55` }]}
              value={goalInput}
              onChangeText={setGoalInput}
              keyboardType="numeric"
              placeholderTextColor={colors.mutedText}
            />
            <Text style={styles.unitText}>{unit}</Text>
          </View>

          <Button 
            mode="contained" 
            onPress={handleSave} 
            style={[styles.saveButton, { backgroundColor: accentColor }]}
          >
            Update Goal
          </Button>

        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#121212', // Match your dark theme background
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    minHeight: '55%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
  },
  closeBtn: {
    padding: spacing.xs,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 999,
  },
  chartCard: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: spacing.md,
    borderRadius: radius.lg,
    marginBottom: spacing.lg,
  },
  chartTitle: {
    color: colors.mutedText,
    marginBottom: spacing.md,
    fontFamily: 'Poppins_600SemiBold',
  },
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 120,
    marginBottom: spacing.md,
  },
  barColumn: {
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  barBackground: {
    width: 12,
    height: 100,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 999,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 999,
  },
  dayLabel: {
    color: colors.mutedText,
    fontSize: 10,
    fontFamily: 'Poppins_400Regular',
  },
  averageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
  },
  averageText: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    marginBottom: spacing.sm,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  input: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    color: colors.text,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 18,
    fontFamily: 'Poppins_600SemiBold',
    borderWidth: 1,
  },
  unitText: {
    color: colors.mutedText,
    fontSize: 16,
    fontFamily: 'Poppins_600SemiBold',
    width: 50,
  },
  saveButton: {
    borderRadius: radius.md,
    paddingVertical: 4,
  },
});