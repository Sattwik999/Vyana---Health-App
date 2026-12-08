import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeIn } from 'react-native-reanimated';

import { colors, spacing } from '../constants/theme';
import type { AgentAction } from '../services/agent/agent';

type Props = {
  actions: AgentAction[];
  /** Omit while the agent is still working (Undo becomes available once it has answered). */
  onUndo?: (actionId: string) => void;
};

/** The changes the chat made, each with Undo. Sits under the assistant's reply. */
export function AgentActionList({ actions, onUndo }: Props) {
  if (actions.length === 0) return null;

  return (
    <Animated.View entering={FadeIn.duration(250)} style={styles.list} accessibilityLabel="Changes made">
      {actions.map((action) => (
        <View key={action.id} style={[styles.row, action.undone && styles.rowUndone]}>
          <MaterialCommunityIcons
            name={action.undone ? 'undo-variant' : 'check-circle'}
            size={17}
            color={action.undone ? colors.mutedText : colors.success}
          />
          <Text style={[styles.summary, action.undone && styles.summaryUndone]} numberOfLines={2}>
            {action.summary}
          </Text>
          {action.undone ? (
            <Text style={styles.undoneLabel}>Undone</Text>
          ) : onUndo ? (
            <Pressable
              onPress={() => onUndo(action.id)}
              hitSlop={8}
              style={styles.undoButton}
              accessibilityRole="button"
              accessibilityLabel={`Undo: ${action.summary}`}
            >
              <Text style={styles.undoText}>Undo</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  list: {
    // Line up with the assistant bubble (avatar 30 + gap).
    marginLeft: 30 + spacing.sm,
    marginTop: 2,
    gap: 6,
    maxWidth: '88%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.28)',
    backgroundColor: 'rgba(34,197,94,0.07)',
  },
  rowUndone: {
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  summary: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Poppins_400Regular',
  },
  summaryUndone: {
    color: colors.mutedText,
    textDecorationLine: 'line-through',
  },
  undoButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  undoText: {
    color: colors.text,
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  undoneLabel: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
});
