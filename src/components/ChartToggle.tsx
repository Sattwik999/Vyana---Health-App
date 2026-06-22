import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { colors, radius, spacing } from '../constants/theme';

type ChartToggleProps = {
  children: React.ReactNode;
};

export function ChartToggle({ children }: ChartToggleProps) {
  const [expanded, setExpanded] = useState(false);
  const height = useSharedValue(0);
  const [measuredHeight, setMeasuredHeight] = useState(300);

  const animatedStyle = useAnimatedStyle(() => ({
    height: height.value,
    overflow: 'hidden',
  }));

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    height.value = withSpring(next ? measuredHeight : 0, {
      damping: 18,
      stiffness: 120,
    });
  };

  return (
    <View>
      <Pressable style={styles.toggleButton} onPress={toggle}>
        <Text style={styles.toggleLabel}>Step History</Text>
        <MaterialCommunityIcons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={colors.mutedText}
        />
      </Pressable>
      <Animated.View style={animatedStyle}>
        <View onLayout={(e) => setMeasuredHeight(e.nativeEvent.layout.height)}>
          {children}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  toggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.card,
    borderRadius: radius.sm,
    marginVertical: spacing.sm,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
});
