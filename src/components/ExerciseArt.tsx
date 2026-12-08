import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';

import { colors, radius, spacing } from '../constants/theme';
import { getExercisePoses } from '../data/exerciseDetails';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type ThumbProps = {
  name: string;
  size: number;
  /** Tint for the background, and for the icon when there is no drawing. */
  color: string;
  /** Shown when the exercise has no drawing. */
  icon: IconName;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
};

/** Small square showing the exercise with the muscle contracted, or its muscle-group icon. */
export function ExerciseThumb({ name, size, color, icon, borderRadius = radius.sm, style }: ThumbProps) {
  const poses = getExercisePoses(name);
  return (
    <View
      style={[
        styles.thumb,
        { width: size, height: size, borderRadius, backgroundColor: `${color}1F` },
        style,
      ]}
    >
      {poses ? (
        <Image
          source={poses.contracted}
          style={{ width: size - 6, height: size - 6 }}
          resizeMode="contain"
        />
      ) : (
        <MaterialCommunityIcons name={icon} size={Math.round(size * 0.46)} color={color} />
      )}
    </View>
  );
}

/**
 * The two positions of the movement side by side, with the credit the drawings' license asks
 * for. Not labelled start/end: for some exercises (squats) the relaxed pose is the bottom.
 */
export function ExercisePoseImages({ name, style }: { name: string; style?: StyleProp<ViewStyle> }) {
  const poses = getExercisePoses(name);
  if (!poses) return null;
  return (
    <View style={style}>
      <View style={styles.poseRow}>
        <View style={styles.poseBox}>
          <Image
            source={poses.relaxed}
            style={styles.poseImage}
            resizeMode="contain"
            accessibilityLabel={`${name}, first position`}
          />
        </View>
        <MaterialCommunityIcons name="swap-horizontal" size={18} color={colors.mutedText} />
        <View style={styles.poseBox}>
          <Image
            source={poses.contracted}
            style={styles.poseImage}
            resizeMode="contain"
            accessibilityLabel={`${name}, second position`}
          />
        </View>
      </View>
      <Text style={styles.credit}>Drawings: Everkinetic, CC BY-SA 4.0</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  poseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  poseBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  poseImage: {
    width: '100%',
    height: 130,
  },
  credit: {
    marginTop: spacing.xs,
    fontSize: 10,
    color: colors.mutedText,
    textAlign: 'right',
  },
});
