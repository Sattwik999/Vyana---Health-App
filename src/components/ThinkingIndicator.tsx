import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  withDelay,
  Easing,
  interpolate,
  interpolateColor,
} from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, spacing, radius } from '../constants/theme';

const SHIMMER_LINES = [
  { width: '85%' },
  { width: '70%' },
  { width: '55%' },
] as const;

function ShimmerLine({ width, delay }: { width: string; delay: number }) {
  const shimmer = useSharedValue(0);

  useEffect(() => {
    shimmer.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
  }, [shimmer, delay]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(shimmer.value, [0, 0.5, 1], [0.15, 0.4, 0.15]),
  }));

  return (
    <Animated.View style={[styles.shimmerLine, { width: width as any }, animatedStyle]} />
  );
}

function PulsingOrb() {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [pulse]);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pulse.value, [0, 1], [0.9, 1.15]) }],
    opacity: interpolate(pulse.value, [0, 1], [0.6, 1]),
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.value, [0, 1], [0.1, 0.35]),
    transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 1.6]) }],
  }));

  return (
    <View style={styles.orbContainer}>
      <Animated.View style={[styles.orbGlow, glowStyle]} />
      <Animated.View style={[styles.orb, orbStyle]}>
        <MaterialCommunityIcons name="star-four-points" size={14} color={colors.primary} />
      </Animated.View>
    </View>
  );
}

export function ThinkingIndicator() {
  const dotAnim = useSharedValue(0);

  useEffect(() => {
    dotAnim.value = withRepeat(
      withTiming(1, { duration: 2000, easing: Easing.linear }),
      -1,
      false,
    );
  }, [dotAnim]);

  return (
    <View style={styles.container}>
      <PulsingOrb />
      <View style={styles.content}>
        <Text style={styles.thinkingText}>Thinking</Text>
        <View style={styles.shimmerBlock}>
          {SHIMMER_LINES.map((line, i) => (
            <ShimmerLine key={i} width={line.width} delay={i * 200} />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  orbContainer: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orb: {
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6,182,212,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(6,182,212,0.3)',
  },
  orbGlow: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  content: {
    flex: 1,
    gap: spacing.sm,
  },
  thinkingText: {
    color: colors.primary,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
    letterSpacing: 0.3,
  },
  shimmerBlock: {
    gap: 8,
    paddingRight: spacing.xl,
  },
  shimmerLine: {
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
});
