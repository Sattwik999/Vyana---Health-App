import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { colors, radius, spacing } from '../constants/theme';

type ProgressBarProps = {
  label: string;
  value: number;
  accent?: string;
  helperText?: string;
};

export function ProgressBar({ label, value, accent = colors.primary, helperText }: ProgressBarProps) {
  const percent = Math.max(0, Math.min(1, value));

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text variant="labelLarge" style={styles.label}>
          {label}
        </Text>
        <Text variant="labelLarge" style={styles.label}>
          {Math.round(percent * 100)}%
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percent * 100}%`, backgroundColor: accent }]} />
      </View>
      {helperText ? (
        <Text variant="bodySmall" style={styles.helper}>
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    color: colors.text,
  },
  track: {
    height: 10,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: '#213041',
  },
  fill: {
    height: '100%',
    borderRadius: radius.sm,
  },
  helper: {
    color: colors.mutedText,
  },
});
