import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Text } from 'react-native-paper';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { colors } from '../constants/theme';

export type ChartPoint = { label: string; value: number };

type Props = {
  points: ChartPoint[];
  height?: number;
  color?: string;
  /** How values read on the chart, e.g. "62.5 kg". */
  format?: (value: number) => string;
  accessibilityLabel?: string;
};

const PAD = { top: 22, bottom: 6, left: 6, right: 6 };

/** A small line chart: one line, dots, the latest value labelled, low and high marked. */
export function MiniLineChart({ points, height = 150, color = colors.primary, format = String, accessibilityLabel }: Props) {
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  const values = points.map((p) => p.value);
  const max = Math.max(...values);
  const min = Math.min(...values);
  // A flat line sits in the middle; otherwise leave a little room above and below.
  const span = max - min || Math.max(1, max * 0.1);
  const low = max === min ? min - span / 2 : min - span * 0.08;
  const high = max === min ? max + span / 2 : max + span * 0.08;

  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? innerW / 2 : (innerW * i) / (points.length - 1));
  const y = (v: number) => PAD.top + innerH - ((v - low) / (high - low)) * innerH;

  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  const lastX = x(points.length - 1);

  return (
    <View accessible accessibilityLabel={accessibilityLabel}>
      <View style={{ height }} onLayout={onLayout}>
        {width > 0 && points.length > 0 ? (
          <>
            <Svg width={width} height={height}>
              <Line x1={PAD.left} x2={width - PAD.right} y1={y(max)} y2={y(max)} stroke="rgba(255,255,255,0.08)" strokeDasharray="4 4" />
              {max !== min ? (
                <Line x1={PAD.left} x2={width - PAD.right} y1={y(min)} y2={y(min)} stroke="rgba(255,255,255,0.08)" strokeDasharray="4 4" />
              ) : null}
              {points.length > 1 ? <Path d={path} stroke={color} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
              {points.map((p, i) => (
                <Circle key={i} cx={x(i)} cy={y(p.value)} r={i === points.length - 1 ? 5 : 3} fill={i === points.length - 1 ? color : colors.background} stroke={color} strokeWidth={2} />
              ))}
            </Svg>
            <Text
              style={[
                styles.valueLabel,
                { top: Math.max(0, y(last.value) - 22), left: Math.min(Math.max(0, lastX - 40), width - 80), color },
              ]}
              numberOfLines={1}
            >
              {format(last.value)}
            </Text>
          </>
        ) : null}
      </View>
      {points.length > 0 ? (
        <View style={styles.axis}>
          <Text style={styles.axisText}>{points[0].label}</Text>
          {points.length > 1 ? <Text style={styles.axisText}>{last.label}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  valueLabel: {
    position: 'absolute',
    width: 80,
    textAlign: 'center',
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
  },
  axis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  axisText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 11,
  },
});
