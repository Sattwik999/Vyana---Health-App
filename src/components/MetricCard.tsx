import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import { BlurView } from 'expo-blur';

import { colors, radius, spacing } from '../constants/theme';

type MetricCardProps = {
  title: string;
  value: string;
  subtitle: string;
  accent?: string;
  footer?: string;
};

export function MetricCard({ title, value, subtitle, accent = colors.primary, footer }: MetricCardProps) {
  return (
    <Card style={styles.card} mode="contained">
      <BlurView intensity={14} tint="dark" style={styles.glass}>
        <Text variant="labelLarge" style={styles.title}>
          {title}
        </Text>
        <Text variant="headlineMedium" style={styles.value}>
          {value}
        </Text>
        <Text variant="bodySmall" style={styles.subtitle}>
          {subtitle}
        </Text>
        {footer ? (
          <View style={styles.footerWrap}>
            <Text variant="labelMedium" style={styles.footer}>
              {footer}
            </Text>
          </View>
        ) : null}
      </BlurView>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: 'rgba(12, 16, 22, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 3,
  },
  glass: {
    minHeight: 92,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  title: {
    color: colors.mutedText,
    fontSize: 10,
  },
  value: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 21,
  },
  subtitle: {
    color: colors.mutedText,
    fontSize: 10,
  },
  footerWrap: {
    alignSelf: 'flex-start',
    marginTop: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  footer: {
    color: colors.mutedText,
    fontSize: 9,
  },
});
