import { useState, useEffect } from 'react';
import { View, TextInput, StyleSheet } from 'react-native';
import { Text, Button } from 'react-native-paper';
import { colors, radius, spacing } from '../constants/theme';
import { parseGoalInput } from '../utils/metrics';

type GoalSetterProps = {
  currentGoal: number;
  unit: string;
  accent?: string;
  onSave: (newGoal: number) => void;
};

export function GoalSetter({
  currentGoal,
  unit,
  accent = colors.primary,
  onSave,
}: GoalSetterProps) {
  const [input, setInput] = useState(currentGoal.toString());

  useEffect(() => {
    setInput(currentGoal.toString());
  }, [currentGoal]);

  const handleSave = () => {
    const parsed = parseGoalInput(input);
    if (parsed !== null) {
      onSave(parsed);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Daily Goal</Text>
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { borderColor: `${accent}55` }]}
          value={input}
          onChangeText={setInput}
          keyboardType="numeric"
          placeholderTextColor={colors.mutedText}
        />
        <Text style={styles.unit}>{unit}</Text>
      </View>
      <Button
        mode="contained"
        onPress={handleSave}
        style={{ backgroundColor: accent, borderRadius: radius.md }}
      >
        Update Goal
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.card,
    borderRadius: radius.md,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.mutedText,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  input: {
    flex: 1,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: 16,
  },
  unit: {
    marginLeft: spacing.sm,
    color: colors.mutedText,
    fontSize: 14,
  },
});
