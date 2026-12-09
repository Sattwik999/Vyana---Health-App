import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, type ComponentProps } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';

import { colors, radius, spacing } from '../constants/theme';
import { getExerciseFigure, getExercisePoses } from '../data/exerciseDetails';
import { figureShapes, unionBox } from '../utils/figureGeometry';
import { ExerciseFigure } from './ExerciseFigure';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type ThumbProps = {
  name: string;
  size: number;
  /** Tint for the background, and for the icon when there is no picture. */
  color: string;
  /** Shown when the exercise has neither a drawing nor a figure. */
  icon: IconName;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Small square showing the exercise in its working position: a drawing, else one of Vyana's
 * figure drawings, else the muscle-group icon.
 */
export function ExerciseThumb({ name, size, color, icon, borderRadius = radius.sm, style }: ThumbProps) {
  const poses = getExercisePoses(name);
  const figure = poses ? null : getExerciseFigure(name);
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
      ) : figure ? (
        <ExerciseFigure pose={figure.contracted} width={size - 8} height={size - 8} />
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
  if (!poses) return <ExerciseFigurePair name={name} style={style} />;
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
      <Text style={styles.credit}>Drawings: {poses.credit}</Text>
    </View>
  );
}

/** Vyana's figure drawings of the two positions, at the same scale. */
function ExerciseFigurePair({ name, style }: { name: string; style?: StyleProp<ViewStyle> }) {
  const figure = getExerciseFigure(name);
  const box = useMemo(
    () => (figure ? unionBox(figureShapes(figure.relaxed).box, figureShapes(figure.contracted).box) : null),
    [figure],
  );
  if (!figure || !box) return null;
  return (
    <View style={[styles.poseRow, style]}>
      <View style={styles.poseBox}>
        <ExerciseFigure pose={figure.relaxed} box={box} width="100%" height={130} accessibilityLabel={`${name}, first position`} />
      </View>
      <MaterialCommunityIcons name="swap-horizontal" size={18} color={colors.mutedText} />
      <View style={styles.poseBox}>
        <ExerciseFigure pose={figure.contracted} box={box} width="100%" height={130} accessibilityLabel={`${name}, second position`} />
      </View>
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
